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
  assert.deepEqual(sanitize(null), { text: '', map: {}, count: 0, matches: [] });
  const result = sanitize('NIF: 123456789');
  assert.deepEqual(Object.keys(result).sort(), ['count', 'map', 'matches', 'text']);
  assert.deepEqual(Object.keys(result.matches[0]).sort(), [
    'category', 'confidence', 'group', 'index', 'original', 'placeholder', 'type',
  ]);
});

test('confiança por contexto, standalone e checksum', () => {
  assert.equal(sanitize('Meu nome é João Silva').matches[0].confidence, 'high');
  assert.equal(sanitize('joao@x.com').matches[0].confidence, 'medium');
  assert.equal(sanitize('Lisboa é uma cidade europeia').matches[0].confidence, 'medium');
  assert.equal(sanitize('529.982.247-25').matches[0].confidence, 'high');
  assert.equal(sanitize('111.111.111-11').matches[0].confidence, 'low');
});

test('validações de CNPJ, NIF, IBAN e DNI/NIE', () => {
  const cases = [
    ['11.444.777/0001-61', 'high'],
    ['11.444.777/0001-62', 'low'],
    ['NIF: 123456782', 'high'],
    ['NIF: 123456789', 'low'],
    ['PT50 0002 0123 1234 5678 9015 4', 'high'],
    ['PT50 0002 0123 1234 5678 9015 5', 'low'],
    ['12345678Z', 'high'],
    ['12345678A', 'low'],
  ];
  for (const [text, confidence] of cases) {
    const result = sanitize(text);
    assert.equal(result.count, 1, text);
    assert.equal(result.matches[0].confidence, confidence, text);
  }
});

test('limiar ignora matches abaixo do nível configurado', () => {
  const text = 'Meu nome é João Silva, email joao@x.com';
  assert.equal(sanitize(text, null, 'pt', { threshold: 'low' }).count, 2);
  const filtered = sanitize(text, null, 'pt', { threshold: 'high' });
  assert.equal(filtered.count, 1);
  assert.equal(filtered.matches[0].type, 'NAME_CONTEXT');
  // o email ficou abaixo do limiar: permanece no texto, sem placeholder
  assert.ok(filtered.text.includes('joao@x.com'));
});

test('regras personalizadas são validadas e aplicadas', () => {
  const rule = { id: '1', name: 'Interno', regex: 'ABC-\\d+', category: 'ID', enabled: true };
  const result = sanitize('ABC-123', null, 'pt', { customRules: [rule] });
  assert.equal(result.text, '[DOCUMENTO_1]');
  assert.equal(result.matches[0].type, 'CUSTOM');
  assert.equal(result.matches[0].category, 'ID');
  assert.equal(sanitize('ABC-123', null, 'pt', { customRules: [{ ...rule, enabled: false }] }).count, 0);
  assert.equal(sanitize('ABC-123', null, 'pt', { customRules: [{ ...rule, regex: '[' }] }).count, 0);
  assert.equal(sanitize('ABC-123', null, 'pt', { customRules: [{ ...rule, regex: 'a'.repeat(201) }] }).count, 0);
  assert.equal(LexGuardSanitize.validateCustomRule('['), 'invalid');
  assert.equal(LexGuardSanitize.validateCustomRule('a'.repeat(201)), 'tooLong');
  assert.equal(LexGuardSanitize.validateCustomRule('\\d+'), null);
});

test('deteção de idioma e lang explícito', () => {
  assert.equal(LexGuardSanitize.detectLanguage('My name is John Smith and I am here'), 'en');
  assert.equal(LexGuardSanitize.detectLanguage('Meu nome é João Silva, não estou aqui'), 'pt');
  assert.equal(LexGuardSanitize.detectLanguage('Me llamo Juan, por favor'), 'es');
  assert.equal(LexGuardSanitize.detectLanguage('12345'), 'pt');
  assert.equal(sanitize('My name is John Smith', null, 'pt').text, '[NOME_1]');
  assert.equal(sanitize('My name is John Smith').text, '[NAME_1]');
});
