// QA 2 — regressão dos separadores antigos do popup depois da Fase 3.
// Corre no MESMO servidor de fixture (stub chrome.* já injectado em /popup-qa).
async (page) => {
  const log = [];
  const ok = (name, cond, extra) => {
    log.push(`${cond ? 'PASS' : 'FAIL'} | ${name}${cond ? '' : ' | ' + String(extra || '')}`);
    if (!cond) throw new Error(`${name}: ${extra || ''}`);
  };

  await page.goto('http://localhost:8017/popup-qa', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__qaStore && window.LexGuardSanitize);
  await page.waitForTimeout(600);

  // 1. Todos os separadores abrem sem exceção
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.tab-btn')].map((b) => b.dataset.tab));
  for (const tab of tabs) {
    await page.click(`button[data-tab="${tab}"]`);
    await page.waitForTimeout(80);
    ok(`separador ${tab} abre`, await page.evaluate((t) => document.getElementById('tab-' + t).classList.contains('tab-content--active'), tab));
  }

  // 2. Fluxo manual: colar texto → sanitizado aparece
  await page.click('button[data-tab="manual"]');
  await page.fill('#raw-texto-input', 'O NIF do Sr. António Ferreira é 123456789 e escreveu de antonio.ferreira@mail.pt');
  await page.waitForTimeout(1600); // debounce 400 + scanning 500 + margem
  const manualOut = await page.inputValue('#manual-sanitized-out');
  ok('manual: sanitiza', manualOut.includes('[') && !manualOut.includes('123456789'), manualOut);
  ok('manual: mapa visível', await page.evaluate(() => document.querySelectorAll('#data-map-list .data-map-item').length > 0));

  // 3. Botão power desliga/liga (persistido)
  await page.click('#power-toggle');
  await page.waitForTimeout(200);
  ok('power: desliga', await page.evaluate(() => window.__qaStore.get('extensionEnabled') === false));
  await page.click('#power-toggle');
  await page.waitForTimeout(200);
  ok('power: volta a ligar', await page.evaluate(() => window.__qaStore.get('extensionEnabled') === true));

  // 4. Definições: limiar e grupos persistem
  await page.click('button[data-tab="config"]');
  await page.selectOption('#detection-threshold', 'high');
  await page.waitForTimeout(200);
  ok('definições: limiar gravado', await page.evaluate(() => window.__qaStore.get('settings').detectionThreshold === 'high'));
  await page.selectOption('#detection-threshold', 'low');

  // 5. Regra personalizada: adicionar persiste e aparece na lista
  await page.fill('#custom-rule-name', 'Código interno');
  await page.fill('#custom-rule-regex', 'INT-\\d{4}');
  await page.click('#btn-add-custom-rule');
  await page.waitForTimeout(300);
  ok('regras: adicionada', await page.evaluate(() => (window.__qaStore.get('customRules') || []).some((r) => r.regex === 'INT-\\d{4}')));
  const ruleRow = await page.evaluate(() => document.querySelectorAll('#custom-rules-list .data-map-item').length);
  ok('regras: lista renderizada', ruleRow === 1, String(ruleRow));
  // teste ao vivo usa o regex no campo (o produto limpa-o ao adicionar regra)
  await page.fill('#custom-rule-regex', 'INT-\\d{4}');
  await page.fill('#custom-rule-test', 'projeto INT-2043 aqui');
  await page.waitForTimeout(500);
  ok('regras: teste ao vivo', (await page.textContent('#custom-rule-test-result')).includes('[ID_1]') || (await page.textContent('#custom-rule-test-result')).includes('['), await page.textContent('#custom-rule-test-result'));

  // 6. Upload: ficheiro .txt sanitizado
  await page.click('button[data-tab="upload"]');
  await page.setInputFiles('#file-input', 'C:/Users/pedri/Documents/GitHub/CensuraAi/.playwright-mcp/qa-upload.txt');
  await page.waitForTimeout(700);
  const uploadOut = await page.inputValue('#upload-sanitized-out');
  ok('upload: sanitiza ficheiro', uploadOut.includes('[') && !uploadOut.includes('mariana.souza'), uploadOut.slice(0, 120));
  ok('upload: legenda', await page.evaluate(() => document.querySelectorAll('#legend-container .legend-item').length > 0));

  // 7. Separador Revelar: captura simulada via scripting.executeScript (stub)
  await page.click('button[data-tab="dashboard"]');
  await page.waitForTimeout(200);
  ok('dashboard continua funcional', (await page.textContent('#stat-sends')) !== '');

  // 8. Limpar dados da sessão
  await page.click('button[data-tab="map"]');
  await page.click('#btn-clear-data');
  await page.waitForTimeout(300);
  ok('limpar: storage esvaziado', await page.evaluate(() => window.__qaStore.size === 0));
  ok('limpar: mapa vazio', await page.evaluate(() => document.querySelector('#data-map-list .data-map-empty') !== null));

  return log.join('\n');
}