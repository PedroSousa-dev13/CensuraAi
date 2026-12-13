// Uma fonte de código, dois artefactos: dist/chrome e dist/firefox.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

const FILES = [
  'background.js', 'content.js', 'adapters.js', 'sanitize.js',
  'i18n.js', 'popup.html', 'popup.js', 'styles.css',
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
const ICON_MAP = { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' };

function baseManifest() {
  return {
    manifest_version: 3,
    name: 'LexGuard - Protecao de Privacidade',
    version: '2.0.0',
    description: 'Detecta e protege dados sensíveis antes de enviar para ChatGPT, Gemini, Claude, Copilot, Mistral, Perplexity e DeepSeek.',
    permissions: ['storage', 'activeTab', 'scripting', 'clipboardRead', 'clipboardWrite'],
    host_permissions: UNIVERSAL_HOSTS,
    content_scripts: [{ matches: UNIVERSAL_MATCHES, js: ['adapters.js', 'sanitize.js', 'i18n.js', 'content.js'], world: 'ISOLATED' }],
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
    content_scripts: [{ matches: UNIVERSAL_MATCHES, js: ['adapters.js', 'sanitize.js', 'i18n.js', 'content.js'] }],
    browser_specific_settings: {
      gecko: {
        id: 'lexguard@extension',
        strict_min_version: '143.0',
        data_collection_permissions: { required: false, consentRequests: [] },
      },
    },
  },
};

for (const [browser, manifest] of Object.entries(manifests)) {
  const target = path.join(DIST, browser);
  fs.mkdirSync(path.join(target, 'icons'), { recursive: true });
  for (const file of FILES) fs.copyFileSync(path.join(ROOT, file), path.join(target, file));
  for (const icon of ICONS) fs.copyFileSync(path.join(ROOT, 'icons', icon), path.join(target, 'icons', icon));
  fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${browser}: ${FILES.length + ICONS.length + 1} ficheiros em dist/${browser}`);
}
