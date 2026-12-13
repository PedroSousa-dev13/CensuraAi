const test = require('node:test');
const assert = require('node:assert/strict');
const LexGuardSanitize = require('../sanitize.js');

const { sanitize } = LexGuardSanitize;

// Contrato antigo: { text, map, count } continua intacto.
function expectOne(text, category, original) {
  const result = sanitize(text);
  assert.equal(result.count, 1, `esperava 1 match em: ${text}`);
  const [placeholder] = Object.keys(result.map);
  assert.match(placeholder, new RegExp(`^\\[${category}_1\\]$`));
  assert.equal(result.map[placeholder], original);
  assert.equal(result.text.replace(placeholder, original), text);
}

test('deteta email, telemóvel, NIF, CPF, IBAN e cartão', () => {
  expectOne('joao.silva@email.com', 'EMAIL', 'joao.silva@email.com');
  expectOne('+351 912 345 678', 'TELEFONE', '+351 912 345 678');
  expectOne('NIF: 123456789', 'DOCUMENTO', 'NIF: 123456789');
  expectOne('529.982.247-25', 'DOCUMENTO', '529.982.247-25');
  expectOne('PT50 0002 0123 1234 5678 9015 4', 'CONTA', 'PT50 0002 0123 1234 5678 9015 4');
  expectOne('4111 1111 1111 1111', 'CONTA', '4111 1111 1111 1111');
});

test('localiza categorias em frases pt/en/es', () => {
  assert.equal(sanitize('Meu nome é João Silva', null, 'pt').text, '[NOME_1]');
  assert.equal(sanitize('My name is John Smith', null, 'en').text, '[NAME_1]');
  assert.equal(sanitize('Me llamo Juan Garcia', null, 'es').text, '[NOMBRE_1]');
  assert.equal(sanitize('NIF: 123456789', null, 'en').text, '[ID_1]');
});

test('não volta a sanitizar valores já sanitizados', () => {
  for (const text of ['[EMAIL_1]', 'o código [DOCUMENTO_1] já foi removido']) {
    const result = sanitize(text);
    assert.equal(result.count, 0);
    assert.equal(result.text, text);
  }
});

test('texto neutro não gera falsos positivos', () => {
  for (const text of ['o relatorio foi aprovado pela equipa ontem', 'A versao 2.0.0 foi lancada']) {
    const result = sanitize(text);
    assert.equal(result.count, 0, `falso positivo em: ${text}`);
  }
});

test('nomes e cidades com contexto são detetados', () => {
  assert.equal(sanitize('Moro em Lisboa').text, '[LOCAL_1]');
  assert.equal(sanitize('Meu nome é João Silva').text, '[NOME_1]');
  // Lisboa standalone ainda é mascarada hoje; a Fase 1 acrescentará confiança/limiar.
  assert.equal(sanitize('Lisboa é uma cidade europeia').count, 1);
});

test('entradas vazias e contrato de saída', () => {
  assert.deepEqual(sanitize(null), { text: '', map: {}, count: 0 });
  const result = sanitize('NIF: 123456789');
  assert.deepEqual(Object.keys(result).sort(), ['count', 'map', 'text']);
});
