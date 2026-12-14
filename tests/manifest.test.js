const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

// O build é a fonte de verdade dos manifests: corre antes de comparar.
execFileSync(process.execPath, [path.join(ROOT, 'build.js')], { stdio: 'pipe' });

const rootManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const chrome = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/chrome/manifest.json'), 'utf8'));
const firefox = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/firefox/manifest.json'), 'utf8'));

test('manifest da raiz é a variante Chrome gerada pelo build (sem divergência)', () => {
  assert.deepEqual(rootManifest, chrome);
});

test('contrato comum dos manifests: permissões, comandos e ordem dos scripts', () => {
  for (const manifest of [chrome, firefox]) {
    assert.equal(manifest.manifest_version, 3);
    assert.ok(manifest.permissions.includes('storage'));
    assert.ok(manifest.permissions.includes('contextMenus'), 'menu de contexto');
    assert.ok(manifest.commands.sanitize_selection, 'comando sanitizar seleção');
    assert.ok(manifest.commands._execute_action, 'comando abrir popup');
    assert.deepEqual(
      manifest.content_scripts[0].js,
      ['adapters.js', 'sanitize.js', 'i18n.js', 'restore.js', 'metrics.js', 'content.js'],
    );
    assert.deepEqual(manifest.content_scripts[0].matches, ['<all_urls>']);
    assert.deepEqual(manifest.host_permissions, ['*://*/*', 'file:///*']);
    // todos os ficheiros referenciados existem no artefacto
    for (const file of manifest.content_scripts[0].js) {
      const dir = manifest === chrome ? 'dist/chrome' : 'dist/firefox';
      assert.ok(fs.existsSync(path.join(ROOT, dir, file)), file);
    }
  }
});

test('Chrome usa service_worker; Firefox usa background.scripts e mundo ISOLATED por omissão', () => {
  assert.deepEqual(chrome.background, { service_worker: 'background.js' });
  assert.ok(!('world' in chrome.content_scripts[0]) === false, 'Chrome declara world ISOLATED');
  assert.deepEqual(firefox.background, { scripts: ['background.js'] });
  assert.ok(!('world' in firefox.content_scripts[0]), 'Firefox omite world');
  assert.equal(firefox.browser_specific_settings.gecko.data_collection_permissions.required, false);
});

test('scripts de UI compilam (popup/content/background sem sintaxe inválida)', () => {
  for (const file of ['popup.js', 'content.js', 'background.js', 'sanitize.js', 'i18n.js', 'adapters.js']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.doesNotThrow(() => new vm.Script(src, { filename: file }), file);
  }
});