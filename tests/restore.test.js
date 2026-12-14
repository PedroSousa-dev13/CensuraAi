const test = require('node:test');
const assert = require('node:assert/strict');
const Restore = require('../restore.js');

const { isSanitized, placeholderParts, avoidCollisions, pruneConversationMaps, MAP_TTL_MS } = Restore;

test('isSanitized deteta placeholders nos três idiomas', () => {
  for (const text of ['[NOME_1]', '[NAME_1]', '[NOMBRE_1]', 'o código [DOCUMENTO_2] já foi removido']) {
    assert.equal(isSanitized(text), true, text);
  }
  for (const text of ['', 'João Silva', '[nome_1]', '[NOME_1', 'sem placeholders']) {
    assert.equal(isSanitized(text), false, text);
  }
});

test('placeholderParts separa categoria e índice; devolve null para o resto', () => {
  assert.deepEqual(placeholderParts('[NOME_12]'), { category: 'NOME', index: 12 });
  assert.equal(placeholderParts('NOME_1'), null);
  assert.equal(placeholderParts('[NOME]'), null);
});

test('avoidCollisions renumera colisões com a conversa e funde o mapa', () => {
  const conversationMap = { '[NOME_1]': 'Ana' };
  const { text, map } = avoidCollisions('Olá [NOME_1] e [EMAIL_1]', {
    '[NOME_1]': 'Bruno',
    '[EMAIL_1]': 'b@x.com',
  }, conversationMap);
  // Bruno não é Ana: o placeholder da conversa fica, o do novo envio renumera
  assert.equal(text, 'Olá [NOME_2] e [EMAIL_1]');
  assert.deepEqual(map, { '[NOME_2]': 'Bruno', '[EMAIL_1]': 'b@x.com' });
});

test('avoidCollisions renumera para um índice livre quando a categoria colide', () => {
  const conversationMap = { '[NOME_1]': 'Ana', '[NOME_2]': 'Beto' };
  const { text } = avoidCollisions('[NOME_1]', { '[NOME_1]': 'Carlos' }, conversationMap);
  assert.equal(text, '[NOME_3]');
});

test('avoidCollisions é idempotente sobre valor já conhecido', () => {
  const conversationMap = { '[NOME_1]': 'Ana' };
  const out = avoidCollisions('[NOME_1]', { '[NOME_1]': 'Ana' }, conversationMap);
  assert.equal(out.text, '[NOME_1]');
});

test('pruneConversationMaps separa expirados e devolve o mapa ativo', () => {
  const now = Date.now();
  const fresh = now - MAP_TTL_MS + 60 * 1000;
  const stale = now - MAP_TTL_MS - 1000;
  const all = {
    'settings': { x: 1 },
    'lg:map:chatgpt.com:/c/a': { updated: fresh, map: { '[NOME_1]': 'Ana' } },
    'lg:map:claude.ai:/x': { updated: stale, map: { '[NOME_1]': 'Beto' } },
    'lg:map:chatgpt.com:/sem-ts': { map: { '[NOME_1]': 'Carla' } },
  };
  const { map, expired } = pruneConversationMaps(all, 'lg:map:chatgpt.com:/c/a', now);
  assert.deepEqual(map, { '[NOME_1]': 'Ana' });
  assert.deepEqual(expired.sort(), ['lg:map:chatgpt.com:/sem-ts', 'lg:map:claude.ai:/x']);
});

test('pruneConversationMaps sem conversa ativa devolve map null', () => {
  const { map, expired } = pruneConversationMaps({}, 'lg:map:chatgpt.com:/c/a', Date.now());
  assert.equal(map, null);
  assert.deepEqual(expired, []);
});