// Uma fonte de código, dois artefactos: dist/chrome e dist/firefox.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

const FILES = [
  'background.js', 'content.js', 'adapters.js', 'sanitize.js',
  'i18n.js', 'restore.js', 'metrics.js', 'popup.html', 'popup.js', 'styles.css',
];
const ICONS = ['icon16.png', 'icon48.png', 'icon128.png'];
const HOSTS = [
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
  'https://gemini.google.com/*',
  'https://claude.ai/*',
  'https://copilot.microsoft.com/*',
  'https://chat.mistral.ai/*',
  'https://www.perplexity.ai/*',
  'https://chat.deepseek.com/*',
];
// Modo universal (Fase 2): content script e host permissions em todos os sites http/https
// e file://; os 8 HOSTS continuam a ser os alvos com seletores dedicados em adapters.js.
const UNIVERSAL_MATCHES = ['<all_urls>'];
const UNIVERSAL_HOSTS = ['*://*/*', 'file:///*'];
// Ordem importa: content.js depende de todos os anteriores.
const CONTENT_JS = ['adapters.js', 'sanitize.js', 'i18n.js', 'restore.js', 'metrics.js', 'content.js'];
// Comandos do menu de contexto/atalhos (Fase 3.5/3.6).
const COMMANDS = {
  sanitize_selection: {
    suggested_key: { default: 'Alt+Shift+S' },
    description: 'Sanitizar seleção para a área de transferência',
  },
  _execute_action: {
    suggested_key: { default: 'Alt+Shift+L' },
  },
};
const ICON_MAP = { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' };

function baseManifest() {
  return {
    manifest_version: 3,
    name: 'LexGuard - Protecao de Privacidade',
    version: '3.0.0',
    description: 'Detecta e protege dados sensíveis antes de enviar para ChatGPT, Gemini, Claude, Copilot, Mistral, Perplexity e DeepSeek.',
    permissions: ['storage', 'activeTab', 'scripting', 'clipboardRead', 'clipboardWrite', 'contextMenus'],
    host_permissions: UNIVERSAL_HOSTS,
    content_scripts: [{ matches: UNIVERSAL_MATCHES, js: CONTENT_JS, world: 'ISOLATED' }],
    commands: COMMANDS,
    action: { default_popup: 'popup.html', default_icon: ICON_MAP },
    icons: ICON_MAP,
  };
}

const manifests = {
  chrome: { ...baseManifest(), background: { service_worker: 'background.js' } },
  firefox: {
    ...baseManifest(),
    background: { scripts: ['background.js'] },
    // Firefox não suporta "world" em content_scripts; ISOLATED é o valor por omissão.
    content_scripts: [{ matches: UNIVERSAL_MATCHES, js: CONTENT_JS }],
    browser_specific_settings: {
      gecko: {
        id: 'lexguard@extension',
        strict_min_version: '143.0',
        data_collection_permissions: { required: false, consentRequests: [] },
      },
    },
  },
};

// A raiz mantém um manifest.json carregável em Chrome e gerado pelo build:
// uma só fonte de verdade evita divergir de dist/chrome (corrigido na Fase 3).
for (const [browser, manifest] of Object.entries(manifests)) {
  const target = path.join(DIST, browser);
  fs.mkdirSync(path.join(target, 'icons'), { recursive: true });
  for (const file of FILES) fs.copyFileSync(path.join(ROOT, file), path.join(target, file));
  for (const icon of ICONS) fs.copyFileSync(path.join(ROOT, 'icons', icon), path.join(target, 'icons', icon));
  fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${browser}: ${FILES.length + ICONS.length + 1} ficheiros em dist/${browser}`);
}

fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(manifests.chrome, null, 2) + '\n');
console.log('raiz: manifest.json sincronizado com dist/chrome');
