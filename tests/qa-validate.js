// QA de validação da Fase 3 — corre dentro do Playwright (browser_run_code_unsafe).
// O servidor de teste (tests/fixture/server.js) injecta o stub chrome.* e os
// scripts da extensão; aqui exercitamos o agente na página e o popup.
async (page) => {
  const log = [];
  const ok = (name, cond, extra) => {
    log.push(`${cond ? 'PASS' : 'FAIL'} | ${name}${cond ? '' : ' | ' + String(extra || '')}`);
    if (!cond) throw new Error(`${name}: ${extra || ''}`);
  };

  // ---------- 1. Página de teste: agente dentro do site ----------
  await page.goto('http://localhost:8017/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.LexGuardSanitize && window.__qaStore);
  ok('content script ativo', await page.evaluate(() => !!window.LexGuardMetrics && !!window.LexGuardRestore));

  await page.click('#chat-input');
  await page.keyboard.type('O meu NIF é 123456789 e o meu email é joao.silva@email.com');
  ok('campo tem o texto cru', (await page.inputValue('#chat-input')).includes('123456789'));

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const afterSend = await page.inputValue('#chat-input');
  ok('envio sanitizou o campo', afterSend.includes('[DOCUMENTO_1]') && afterSend.includes('[EMAIL_1]'), afterSend);
  ok('campo sem o valor original', !afterSend.includes('123456789'), afterSend);

  const badge = await page.textContent('#lexguard-badge');
  ok('badge com contagem', badge && badge.includes('2'), badge);

  await page.waitForTimeout(300);
  const entry = await page.evaluate(() => {
    const h = window.__qaStore.get('lg:history');
    return Array.isArray(h) && h.length ? h[h.length - 1] : null;
  });
  ok('histórico registou o envio', !!entry);
  ok('entrada: contagem e grupos', entry.count === 2 && entry.groups.identification === 2, JSON.stringify(entry));
  ok('entrada: masked=true', entry.masked === true);
  ok('entrada: sem valores originais', !JSON.stringify(entry).includes('123456789') && !JSON.stringify(entry).includes('joao.silva'));

  // restauro na resposta (MutationObserver) + toggle
  await page.click('#send-btn');
  await page.waitForSelector('#assistant-msg');
  await page.waitForSelector('#lexguard-toggle', { state: 'visible' });
  await page.waitForSelector('#assistant-msg span[data-lg-restore]', { timeout: 3000 });
  const spanBefore = await page.textContent('#assistant-msg span[data-lg-restore]');
  ok('resposta mascarada com placeholder', spanBefore.includes('['), spanBefore);
  await page.click('#lexguard-toggle');
  await page.waitForTimeout(100);
  const spanAfter = await page.textContent('#assistant-msg span[data-lg-restore]');
  ok('toggle revela o original', spanAfter.includes('123456789'), spanAfter);
  await page.click('#lexguard-toggle');
  const spanHidden = await page.textContent('#assistant-msg span[data-lg-restore]');
  ok('toggle volta a ocultar', !spanHidden.includes('123456789'), spanHidden);

  // menu de contexto / atalho: sanitizar seleção
  // (texto cru: o motor não volta a mascarar placeholders — comportamento esperado)
  await page.evaluate(() => {
    const div = document.getElementById('assistant-msg');
    div.textContent = 'Contactos do João Silva: email joao.silva@email.com';
    const range = document.createRange();
    range.selectNodeContents(div);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  await page.evaluate(() => window.chrome.runtime.sendMessage({ type: 'SANITIZE_SELECTION' }, () => {}));
  await page.waitForFunction(() => window.__qaLastResponse !== undefined, null, { timeout: 3000 });
  const selResult = await page.evaluate(() => window.__qaLastResponse);
  ok('seleção sanitizada (resposta ok)', selResult && selResult.ok === true && selResult.count >= 1, JSON.stringify(selResult));
  const clip = await page.evaluate(() => window.__qaClipboard);
  ok('clipboard com placeholders', clip && clip.includes('[') && !clip.includes('joao.silva@email.com'), clip);
  ok('clipboard sem original', !clip.includes('joao.silva'), clip);

  // desativar por site (correção 1)
  await page.evaluate(() => window.chrome.storage.local.set({ disabledSites: ['localhost'] }));
  await page.waitForTimeout(400);
  ok('UI escondida com site desativado', await page.evaluate(() => {
    const ui = document.getElementById('lexguard-inpage-ui');
    return !!ui && ui.style.display === 'none';
  }));
  await page.click('#chat-input');
  await page.keyboard.type(' segundo envio com email novo@teste.com ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const afterDisable = await page.inputValue('#chat-input');
  ok('site desativado: campo intacto', afterDisable.includes('novo@teste.com'), afterDisable);
  const last2 = await page.evaluate(() => {
    const h = window.__qaStore.get('lg:history');
    return h && h.length ? h[h.length - 1] : null;
  });
  ok('site desativado: exposição registada (masked=false)', last2 && last2.masked === false && last2.count === 1, JSON.stringify(last2));

  await page.evaluate(() => window.chrome.storage.local.set({ disabledSites: [] }));
  await page.waitForTimeout(300);
  ok('UI volta com site reativado', await page.evaluate(() => {
    const ui = document.getElementById('lexguard-inpage-ui');
    return !!ui && ui.style.display !== 'none';
  }));

  // ---------- 2. Popup: dashboard ----------
  await page.goto('http://localhost:8017/popup-qa', { waitUntil: 'load' });
  await page.waitForTimeout(900);

  const scoreText = await page.textContent('#dashboard-score-num');
  const scoreNum = Number(scoreText);
  ok('dashboard: score calculado', Number.isFinite(scoreNum) && scoreNum > 0 && scoreNum <= 100, scoreText);
  const sends = await page.textContent('#stat-sends');
  ok('dashboard: envios semeados', sends === '26', sends);
  const items = await page.textContent('#stat-items');
  ok('dashboard: itens agregados', items === '52', items);
  const exposed = await page.textContent('#stat-exposed');
  ok('dashboard: expostos', exposed === '6', exposed);
  ok('dashboard: sparkline SVG', await page.evaluate(() => !!document.querySelector('#dashboard-spark svg polyline')));
  ok('dashboard: sparkline sem dados do utilizador', await page.evaluate(() => {
    const svg = document.getElementById('dashboard-spark').innerHTML;
    return !svg.includes('@') && !svg.includes('silva');
  }));
  const catRows = await page.evaluate(() => document.getElementById('dashboard-categories').children.length);
  ok('dashboard: barras de categoria', catRows >= 2, String(catRows));
  const platRows = await page.evaluate(() => document.getElementById('dashboard-platforms').children.length);
  ok('dashboard: barras de plataforma', platRows === 2, String(platRows));
  const recentRows = await page.evaluate(() => document.querySelectorAll('#dashboard-recent .data-map-item').length);
  ok('dashboard: sessões recentes', recentRows > 0 && recentRows <= 8, String(recentRows));
  const band = await page.textContent('#dashboard-score-band');
  ok('dashboard: banda do score', band && band.length > 0, band);

  // toggle de site no popup (secção dentro do separador Config)
  await page.click('button[data-tab="config"]');
  await page.waitForTimeout(200);
  const siteHost = await page.textContent('#current-site-host');
  ok('sites: host do separador detetado', siteHost === 'localhost', siteHost);
  await page.click('#btn-toggle-site');
  await page.waitForTimeout(300);
  ok('sites: desativar o site', await page.evaluate(() => window.__qaStore.get('disabledSites').includes('localhost')));
  await page.click('#btn-toggle-site');
  await page.waitForTimeout(300);
  ok('sites: reativar o site', await page.evaluate(() => (window.__qaStore.get('disabledSites') || []).length === 0));

  // export: captura o Blob produzido pelo handler real do botão
  // (o contexto do MCP não emite eventos de download; o plumbing do <a download>
  // é o mesmo do botão Download já existente no popup)
  await page.click('button[data-tab="dashboard"]');
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__qaBlob = null;
    const orig = URL.createObjectURL.bind(URL);
    window.URL.createObjectURL = (blob) => { window.__qaBlob = blob; return orig(blob); };
  });
  await page.click('#btn-export');
  await page.waitForFunction(() => window.__qaBlob !== null, null, { timeout: 3000 });
  const exported = await page.evaluate(async () => {
    const raw = await window.__qaBlob.text();
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch {}
    return {
      raw, app: parsed && parsed.app, historyLen: parsed && parsed.history.length,
      leak: raw.includes('joao') || raw.includes('123456789') || raw.includes('novo@teste.com'),
    };
  });
  ok('export: pacote do botão é JSON LexGuard', exported.app === 'lexguard' && exported.historyLen === 26, JSON.stringify(exported));
  ok('export: sem valores sensíveis no ficheiro', exported.leak === false, exported.raw.slice(0, 120));

  // import: pacote inválido rejeitado; pacote válido aplicado
  await page.setInputFiles('#import-file', 'C:/Users/pedri/Documents/GitHub/CensuraAi/.playwright-mcp/qa-bad.json');
  await page.waitForTimeout(500);
  ok('import: rejeita ficheiro inválido', await page.evaluate(() => window.__qaStore.get('lg:history').length === 26));

  await page.setInputFiles('#import-file', 'C:/Users/pedri/Documents/GitHub/CensuraAi/.playwright-mcp/qa-good.json');
  await page.waitForTimeout(700);
  ok('import: histórico aplicado', await page.evaluate(() => window.__qaStore.get('lg:history').length === 5));
  ok('import: definições aplicadas', await page.evaluate(() => window.__qaStore.get('settings').detectionThreshold === 'high'));
  ok('import: dashboard re-renderizado', (await page.textContent('#stat-sends')) === '5');

  return log.join('\n');
}