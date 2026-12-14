const test = require('node:test');
const assert = require('node:assert/strict');
const Metrics = require('../metrics.js');

const { makeEntry, appendEntry, aggregate, privacyScore, buildBackup, validateBackup } = Metrics;

const NOW = new Date('2026-12-13T12:00:00').getTime();
const DAY = 86400000;

test('makeEntry só guarda contagens por grupo — nunca o valor original', () => {
  const secret = 'João Silva 912345678';
  const entry = makeEntry(NOW, 'chatgpt.com', [
    { group: 'identification', original: 'João Silva' },
    { group: 'financial', original: '4111111111111111' },
    { group: 'health', original: 'diabetes' },
    { group: 'desconhecido', original: 'ignorado' },
  ], true);
  assert.deepEqual(entry.groups, { identification: 1, financial: 1, health: 1 });
  assert.equal(entry.count, 3);
  assert.equal(entry.masked, true);
  assert.equal(JSON.stringify(entry).includes('João'), false);
  assert.equal(JSON.stringify(entry).includes('secret'), false);
});

test('appendEntry poda expirados, limita o tamanho e deduplica o mesmo envio', () => {
  const old = { ts: NOW - 40 * DAY, host: 'chatgpt.com', count: 3, groups: { identification: 3 }, masked: true };
  const kept = [old, makeEntry(NOW - 1000, 'chatgpt.com', [{ group: 'legal' }], true)];
  const dup = makeEntry(NOW, 'chatgpt.com', [{ group: 'legal' }], true);
  const out = appendEntry(kept, dup, NOW);
  assert.equal(out.length, 1); // expirado podado e duplicado fundido
  assert.equal(out[0].groups.legal, 2);
  // entradas em hosts diferentes dentro da janela de dedupe não são fundidas
  const other = makeEntry(NOW, 'claude.ai', [{ group: 'health' }], true);
  assert.equal(appendEntry(out, other, NOW).length, 2);
  // limite de 500 entradas
  const many = Array.from({ length: 550 }, (_, i) => makeEntry(NOW - i * 1000, 'x.com', [], true));
  assert.equal(appendEntry(many, makeEntry(NOW, 'x.com', [], true), NOW).length, 500);
});

test('appendEntry rejeita entradas inválidas sem destruir o histórico', () => {
  const history = [makeEntry(NOW - 1000, 'chatgpt.com', [{ group: 'legal' }], true)];
  const out = appendEntry(history, { ts: 'x', host: 42 }, NOW);
  assert.equal(out.length, 1);
  assert.deepEqual(appendEntry([], { lixo: true }, NOW), []);
  assert.equal(appendEntry('não-é-array', makeEntry(NOW, 'x.com', [], true), NOW).length, 1);
});

test('aggregate resume contagens, grupos, plataformas e série diária', () => {
  const history = [
    makeEntry(NOW - 1 * DAY, 'chatgpt.com', [{ group: 'identification' }, { group: 'identification' }], true),
    makeEntry(NOW - 2 * DAY, 'chatgpt.com', [{ group: 'financial' }], false), // enviado desprotegido
    makeEntry(NOW - 20 * DAY, 'gemini.google.com', [{ group: 'health' }], true),
  ];
  const agg = aggregate(history, NOW);
  assert.equal(agg.sends, 3);
  assert.equal(agg.items, 4);
  assert.equal(agg.exposedItems, 1);
  assert.deepEqual(agg.groups, { identification: 2, financial: 1, health: 1 });
  assert.deepEqual(agg.hosts, { 'chatgpt.com': 3, 'gemini.google.com': 1 });
  assert.equal(agg.days.length, 14);
  assert.equal(agg.days.at(-1).day, Metrics.dayKey(NOW));
  assert.equal(agg.days.at(-1).items, 0);
  assert.equal(agg.days.at(-2).items, 2);
});

test('privacyScore: 100 sem exposição, desce com itens desprotegidos, null sem dados', () => {
  assert.equal(privacyScore(aggregate([], NOW)), null);
  assert.equal(privacyScore(aggregate([makeEntry(NOW, 'x.com', [], true)], NOW)), 100);
  const limpo = aggregate([makeEntry(NOW, 'x.com', [{ group: 'legal' }], true)], NOW);
  assert.equal(privacyScore(limpo), 100);
  const misto = aggregate([
    makeEntry(NOW, 'x.com', [{ group: 'legal' }, { group: 'legal' }], true),
    makeEntry(NOW, 'x.com', [{ group: 'legal' }, { group: 'legal' }], false),
  ], NOW);
  assert.equal(privacyScore(misto), 50);
});

test('backup: build produz pacote sem valores e validateBackup aceita o que produziu', () => {
  const backup = buildBackup({
    settings: { identification: true, financial: false, detectionThreshold: 'low' },
    customRules: [{ id: '1', name: 'r', regex: '\\d+', category: 'ID', enabled: true }],
    history: [makeEntry(NOW, 'chatgpt.com', [{ group: 'legal' }], true), { lixo: true }],
  });
  assert.equal(backup.app, 'lexguard');
  assert.equal(backup.history.length, 1);
  const check = validateBackup(backup);
  assert.equal(check.ok, true, JSON.stringify(check));
  assert.deepEqual(check.data.history, backup.history);
});

test('validateBackup rejeita esquemas inválidos', () => {
  const base = buildBackup({ settings: {}, customRules: [], history: [] });
  const cases = [
    [null, 'notObject'],
    [[1, 2], 'notObject'],
    [{ ...base, app: 'outro' }, 'notBackup'],
    [{ ...base, history: [{ ts: 'x' }] }, 'invalidHistory'],
    [{ ...base, history: 'nope' }, 'invalidHistory'],
    [{ ...base, customRules: [{ id: 1 }] }, 'invalidRules'],
    [{ ...base, customRules: [{ id: '1', name: 'r', regex: '[', category: 'ID', enabled: true }] }, 'invalidRules'],
    [{ ...base, customRules: [{ id: '1', name: 'r', regex: 'a'.repeat(201), category: 'ID', enabled: true }] }, 'invalidRules'],
    [{ ...base, settings: 'x' }, 'invalidSettings'],
  ];
  for (const [value, error] of cases) {
    const r = validateBackup(value);
    assert.equal(r.ok, false, JSON.stringify(value));
    assert.equal(r.error, error, JSON.stringify(value));
  }
  // histórico fora do limite também é rejeitado (buildBackup limita a 500;
  // pacotes maiores só surgem de ficheiros manipulados)
  const grande = { ...base, history: Array.from({ length: 501 }, (_, i) => makeEntry(NOW - i * 1000, 'x', [], true)) };
  assert.equal(validateBackup(grande).ok, false);
});