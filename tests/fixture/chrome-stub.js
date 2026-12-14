// Stub de chrome.* para QA fora da extensão (validção Playwright).
// Substitui só o que content.js/popup.js usam: storage.local (+onChanged),
// runtime.onMessage/sendMessage, tabs.query. Estado em memória, exposto em
// window.__qaStore para as asserções. Nada sai da página.
(() => {
  const store = new Map();
  const storageListeners = new Set();
  const msgListeners = [];
  window.__qaStore = store;
  window.__qaLastResponse = undefined;
  window.__qaClipboard = '';

  const area = () => ({
    get(keys, cb) {
      const out = {};
      if (keys === null) { for (const [k, v] of store) out[k] = v; }
      else for (const k of [].concat(keys)) out[k] = store.get(k);
      const res = out;
      if (cb) setTimeout(() => cb(res), 0);
      return Promise.resolve(res);
    },
    set(obj, cb) {
      for (const [k, v] of Object.entries(obj)) store.set(k, v);
      const changes = {};
      for (const k of Object.keys(obj)) changes[k] = { newValue: obj[k] };
      storageListeners.forEach((l) => setTimeout(() => l(changes), 0));
      if (cb) setTimeout(cb, 0);
      return Promise.resolve();
    },
    remove(keys, cb) { for (const k of [].concat(keys)) store.delete(k); if (cb) cb(); return Promise.resolve(); },
    clear(cb) { store.clear(); if (cb) cb(); return Promise.resolve(); },
  });

  window.chrome = {
    storage: { local: area(), onChanged: { addListener: (l) => storageListeners.add(l) } },
    runtime: {
      lastError: null,
      onMessage: { addListener: (l) => msgListeners.push(l) },
      sendMessage: (msg, cb) => {
        const l = msgListeners[0];
        if (!l) { if (cb) cb({ ok: false, error: 'no-listener' }); return; }
        const sendResponse = (r) => { window.__qaLastResponse = r; if (cb) cb(r); };
        return l(msg, { id: 'qa-tab' }, sendResponse);
      },
    },
    tabs: { query: (q, cb) => setTimeout(() => cb([{ id: 1, url: 'http://localhost:8017/' }]), 0) },
    contextMenus: { create() {}, removeAll() {}, onClicked: { addListener() {} } },
    commands: { onCommand: { addListener() {} } },
  };

  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (t) => { window.__qaClipboard = t; },
      readText: async () => window.__qaClipboard || '',
    },
  });
})();