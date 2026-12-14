const test = require('node:test');
const assert = require('node:assert/strict');
const adapters = require('../adapters.js');

test('SUPPORTED_HOSTS cobre os oitos hosts documentados', () => {
  assert.equal(adapters.SUPPORTED_HOSTS.length, 8);
  for (const host of adapters.SUPPORTED_HOSTS) {
    assert.equal(typeof adapters.getInputSelector(host), 'string', host);
    assert.ok(Array.isArray(adapters.getResponseSelectors(host)), host);
    assert.ok(adapters.getPlatformName(host), host);
  }
});

test('getCurrentHostname normaliza URLs e devolve null em input inválido', () => {
  assert.equal(adapters.getCurrentHostname('https://chatgpt.com/c/abc'), 'chatgpt.com');
  assert.equal(adapters.getCurrentHostname('http://claude.ai:8080/x'), 'claude.ai');
  assert.equal(adapters.getCurrentHostname('não-é-url'), null);
});

test('isSupportedPlatform aceita hostname ou URL completa', () => {
  assert.equal(adapters.isSupportedPlatform('chatgpt.com'), true);
  assert.equal(adapters.isSupportedPlatform('https://gemini.google.com/app'), true);
  assert.equal(adapters.isSupportedPlatform('example.com'), false);
  assert.equal(adapters.isSupportedPlatform('https://example.com/x'), false);
});

test('getters devolvem null/fallback fora das plataformas', () => {
  assert.equal(adapters.getInputSelector('example.com'), null);
  assert.equal(adapters.getResponseSelectors('example.com'), null);
  assert.equal(adapters.getPlatformName('example.com'), 'AI Platform');
  assert.equal(adapters.getPlatformIcon('example.com'), '🤖');
});

test('captureLastResponse devolve null sem elementos na página', () => {
  // Node não tem document: injeta um stub mínimo.
  global.document = { querySelectorAll: () => [] };
  try {
    assert.equal(adapters.captureLastResponse('chatgpt.com'), null);
  } finally {
    delete global.document;
  }
});

test('captureLastResponse limpa cabeçalhos de nome da plataforma', () => {
  const elements = [{ textContent: '\n  ChatGPT disse:  uma resposta suficientemente longa para passar do mínimo de dez caracteres.\n' }];
  global.document = { querySelectorAll: () => elements };
  try {
    const text = adapters.captureLastResponse('chatgpt.com');
    assert.ok(!text.startsWith('ChatGPT'), text);
    assert.ok(text.length > 10);
  } finally {
    delete global.document;
  }
});

test('seletores de input nunca são vazios', () => {
  for (const host of adapters.SUPPORTED_HOSTS) {
    for (const sel of adapters.getInputSelector(host).split(',').map((s) => s.trim())) {
      assert.ok(sel.length > 0, `${host}: "${sel}"`);
    }
  }
});