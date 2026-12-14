// Servidor de QA: serve a página de teste com os scripts da extensão injetados
// (simulando o content script sem instalar a extensão no Chrome 148) e o popup
// com o stub de chrome.* antes dos seus scripts.
// Uso: node tests/fixture/server.js  → http://localhost:8017/
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES = __dirname;
const PORT = 8017;
const EXT = ['adapters.js', 'sanitize.js', 'i18n.js', 'restore.js', 'metrics.js', 'content.js'];
// O popup precisa também dos seus ficheiros de UI (não correm como content script).
const POPUP_FILES = ['popup.js', 'styles.css'];
const SERVE = [...EXT, ...POPUP_FILES];
const STUB = fs.readFileSync(path.join(FIXTURES, 'chrome-stub.js'), 'utf8');

const INJECT = (html, scripts) => html.replace(
  '</body>',
  scripts.map((s) => `<script src="${s}"></script>`).join('\n') + '\n</body>',
);

// História semeadora para o dashboard (só metadados; conta 10% de expostos).
const SEED = `<script>
  (() => {
    const now = Date.now();
    const DAY = 86400000;
    const history = [];
    for (let i = 0; i < 26; i++) {
      const groups = i % 3 === 0 ? { identification: 2 } : i % 3 === 1 ? { financial: 1 } : { health: 1, identification: 1 };
      history.push({
        ts: now - (i * DAY) / 2, host: i % 2 ? 'chatgpt.com' : 'claude.ai',
        count: 2, groups, masked: i % 10 !== 0,
      });
    }
    window.__qaStore.set('lg:history', history);
    window.__qaStore.set('settings', { identification: true, financial: true, legal: true, corporate: false, health: false, detectionThreshold: 'low' });
    window.__qaStore.set('customRules', []);
    window.__qaStore.set('uiLanguage', 'pt');
  })();
</script>`;

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/') {
      const html = fs.readFileSync(path.join(FIXTURES, 'ai-chat.html'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(INJECT(html, ['/chrome-stub.js', ...EXT.map((f) => '/ext/' + f)]));
      return;
    }
    if (url === '/popup-qa') {
      let html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
      // caminhos absolutos para os ficheiros do popup
      html = html.replace(/src="(i18n|sanitize|adapters|metrics|popup)\.js"/g, 'src="/ext/$1.js"');
      html = html.replace(/href="styles.css"/g, 'href="/ext/styles.css"');
      // stub + seed antes de tudo (loadSettings do popup corre no fim do body)
      html = html.replace('</head>', '<script src="/chrome-stub.js"></script>' + SEED + '</head>');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (url === '/chrome-stub.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(STUB);
      return;
    }
    if (url.startsWith('/ext/')) {
      const file = url.slice(5);
      if (!SERVE.includes(file)) { res.writeHead(403); res.end('negado'); return; }
      const type = file.endsWith('.css') ? 'text/css' : 'text/javascript';
      res.writeHead(200, { 'Content-Type': type });
      res.end(fs.readFileSync(path.join(ROOT, file), 'utf8'));
      return;
    }
    res.writeHead(404);
    res.end('nope');
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, () => console.log(`servidor QA em http://localhost:${PORT}/ (popup: /popup-qa)`));