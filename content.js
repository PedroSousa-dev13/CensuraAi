// LexGuard - Content Script (Multi-Model AI Observer)
// Usa LexGuardAdapters para detetar o campo de input correto por plataforma

(function () {
  'use strict';

  // LexGuardAdapters é injetado antes deste script (ver manifest.json)
  const adapters = window.LexGuardAdapters;
  const sanitize = window.LexGuardSanitize;
  const restore = window.LexGuardRestore;
  const metrics = window.LexGuardMetrics;
  if (!adapters || !sanitize || !restore || !metrics) {
    console.warn('[LexGuard] módulos base não encontrados — content script inativo.');
    return;
  }

  const hostname = adapters.getCurrentHostname();
  if (!hostname) {
    console.warn('[LexGuard] Hostname indisponível — content script inativo.');
    return;
  }

  const isKnownPlatform = adapters.isSupportedPlatform(hostname);
  const platformName = adapters.getPlatformName(hostname);
  const inputSelector = adapters.getInputSelector(hostname);

  console.log(`[LexGuard] Plataforma detetada: ${platformName} (${hostname})`);
  if (isKnownPlatform) {
    console.log(`[LexGuard] Seletor de input: ${inputSelector}`);
  } else {
    console.warn('[LexGuard] Plataforma não suportada — fallback universal de input.');
  }

  const STORAGE_KEY = 'rawPrompt';
  let lastText = '';
  let checked = false;

  // Fallback universal: usado quando o seletor do adapter falha (SPA lenta, seletor obsoleto)
  // ou a plataforma não está nas 8 suportadas.
  const UNIVERSAL_INPUT_SELECTOR = '[contenteditable="true"], textarea, input[type="text"]';
  // Abaixo desta área (px²) o candidato é campo de pesquisa/banner, não caixa de chat.
  const MIN_INPUT_AREA = 20000;

  function isVisible(el) {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function areaOf(el) {
    const rect = el.getBoundingClientRect();
    return rect.width * rect.height;
  }

  /**
   * Encontra o campo de input do utilizador: primeiro o seletor da plataforma ativa,
   * depois um fallback universal filtrado por visibilidade, área e placeholder.
   * Suporta elementos contenteditable e textarea normais.
   */
  function findInput() {
    // 1. Tentar cada seletor do adapter, separado por vírgula
    if (inputSelector) {
      for (const sel of inputSelector.split(',').map(s => s.trim())) {
        try {
          const el = document.querySelector(sel);
          if (el) return el;
        } catch (e) {
          // Seletor inválido — continuar
        }
      }
    }
    // 2. Fallback universal: placeholder ganha (sinal de campo de escrita), depois a maior área
    const candidates = Array.from(document.querySelectorAll(UNIVERSAL_INPUT_SELECTOR))
      .filter(el => isVisible(el) && areaOf(el) >= MIN_INPUT_AREA)
      .sort((a, b) => {
        const pa = a.getAttribute('placeholder') ? 1 : 0;
        const pb = b.getAttribute('placeholder') ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return areaOf(b) - areaOf(a);
      });
    return candidates[0] || null;
  }

  /**
   * Extrai texto de um elemento (textarea ou contenteditable).
   */
  function extractText(el) {
    if (!el) return '';
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      return el.value || '';
    }
    // contenteditable ou rich text editor
    return el.textContent || el.innerText || '';
  }

  function checkInput() {
    // SPA muda o pathname sem reload: troca a conversa ativa e o seu mapa.
    // shortcut: spans já restaurados de outra conversa só voltam a placeholders com reload.
    if (location.pathname !== currentPath) {
      currentPath = location.pathname;
      conversationMap = {};
      restoreRegistry.clear();
      restoreVisible = false;
      const tg = document.getElementById('lexguard-toggle');
      if (tg) { tg.style.display = 'none'; setToggleLabel(tg, false); }
      loadConversationMap();
    }
    const input = findInput();
    if (!input) return;

    if (!checked) {
      checked = true;
      console.log(`[LexGuard] Input encontrado em ${platformName}:`, input.tagName, input.className);
    }

    const text = extractText(input).trim();
    if (text && text !== lastText) {
      // Ignorar texto já sanitizado com placeholders
      if (restore.isSanitized(text)) {
        console.log('[LexGuard] Ignorando texto já sanitizado.');
        return;
      }
      lastText = text;
      chrome.storage.local.set({
        [STORAGE_KEY]: text,
        activePlatform: hostname,
      });
      console.log(`[LexGuard] Texto guardado (${platformName}):`, text.substring(0, 60) + '...');
    }
  }

  // ===== Interceção e sanitização antes do envio (Fase 2.2 / 2.3) =====

  // Um ouvinte em capture phase corre antes dos handlers do site; detetar o botão
  // de envio por closest() sobrevive a re-renders da SPA.
  const SEND_BUTTON_SELECTOR = '[data-testid*="send" i], [aria-label*="send" i], [aria-label*="enviar" i], button[type="submit"]';

  // Opções vindas das Definições (mesma fonte do popup); groups null = todos os grupos.
  let sanitizeOptions = { groups: null, threshold: 'low', customRules: [], lang: null, enabled: true, disabledSites: [] };

  /**
   * O agente só atua com a extensão ligada e fora da lista de sites desativados
   * (o content script corre em <all_urls>: sem esta lista não há forma de o
   * desligar num site específico).
   */
  function isActive() {
    return sanitizeOptions.enabled && !sanitizeOptions.disabledSites.includes(hostname);
  }

  function sanitizeArgs() {
    return { threshold: sanitizeOptions.threshold, customRules: sanitizeOptions.customRules };
  }

  function loadSanitizeOptions() {
    chrome.storage.local.get(['settings', 'customRules', 'extensionEnabled', 'uiLanguage', 'disabledSites'], (r) => {
      if (r.settings) {
        sanitizeOptions.groups = {
          identification: r.settings.identification !== false,
          financial: r.settings.financial !== false,
          legal: r.settings.legal !== false,
          corporate: r.settings.corporate !== false,
          health: r.settings.health !== false,
        };
        sanitizeOptions.threshold = ['low', 'medium', 'high'].includes(r.settings.detectionThreshold)
          ? r.settings.detectionThreshold
          : 'low';
      }
      if (Array.isArray(r.customRules)) sanitizeOptions.customRules = r.customRules;
      if (typeof r.extensionEnabled === 'boolean') sanitizeOptions.enabled = r.extensionEnabled;
      if (r.uiLanguage) sanitizeOptions.lang = r.uiLanguage;
      if (Array.isArray(r.disabledSites)) {
        sanitizeOptions.disabledSites = r.disabledSites.filter((s) => typeof s === 'string');
      }
    });
  }

  // Mantém as opções em sincronia se as Definições mudarem com a página aberta.
  chrome.storage.onChanged.addListener((changes) => {
    loadSanitizeOptions();
    if (changes.extensionEnabled || changes.disabledSites) {
      // Lê o valor novo do próprio change: loadSanitizeOptions é assíncrono.
      const enabled = changes.extensionEnabled ? !!changes.extensionEnabled.newValue : sanitizeOptions.enabled;
      const disabled = changes.disabledSites ? (changes.disabledSites.newValue || []) : sanitizeOptions.disabledSites;
      const active = enabled && !disabled.includes(hostname);
      const ui = document.getElementById(UI_ID);
      if (ui) ui.style.display = active ? '' : 'none';
      if (active) scheduleScan();
    }
    for (const key of Object.keys(changes)) {
      if (key.startsWith('lg:map:')) {
        conversationMap = (changes[key].newValue && changes[key].newValue.map) || {};
        scheduleScan();
      }
    }
  });

  /**
   * Escreve o texto sanitizado no campo sincronizando o estado da página:
   * textarea/input → valor + evento input; contenteditable → insertText
   * (o comando nativo já dispara o evento input, por isso não o duplicamos).
   */
  function writeField(el, text) {
    el.focus();
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('insertText', false, text);
  }

  /**
   * Guarda o mapa placeholder→valor por conversa (chave = hostname + pathname),
   * fundindo com envios anteriores da mesma conversa — necessário ao restauro (2.6).
   * O timestamp renova o TTL a cada envio; mapas expirados são podados no load.
   */
  function storeMap(map) {
    const key = currentMapKey();
    chrome.storage.local.get([key], (res) => {
      const prev = (res[key] && res[key].map) || {};
      chrome.storage.local.set({ [key]: { updated: Date.now(), map: { ...prev, ...map } } });
    });
  }

  /**
   * Sanitiza o campo antes do envio. Devolve o resultado ou null (nada a proteger).
   */
  function sanitizeBeforeSend(input) {
    const text = extractText(input).trim();
    // Sem guarda isSanitized aqui: o motor passa placeholders sem os alterar (comportamento
    // testado), e assim texto novo escrito depois de um envio já mascarado também é protegido.
    if (!text) return null;
    const result = sanitize.sanitize(text, sanitizeOptions.groups, sanitizeOptions.lang, sanitizeArgs());
    if (!result.count) return null;
    const adjusted = restore.avoidCollisions(result.text, result.map, conversationMap);
    writeField(input, adjusted.text);
    storeMap(adjusted.map);
    Object.assign(conversationMap, adjusted.map);
    return { ...result, text: adjusted.text, map: adjusted.map };
  }

  /**
   * Regista metadados do envio no histórico local — nunca texto nem valores.
   */
  function recordSession(matches, masked) {
    const entry = metrics.makeEntry(Date.now(), hostname, matches, masked);
    chrome.storage.local.get([metrics.HISTORY_KEY], (res) => {
      const history = metrics.appendEntry(res[metrics.HISTORY_KEY], entry);
      chrome.storage.local.set({ [metrics.HISTORY_KEY]: history });
    });
  }

  function onBeforeSend() {
    const input = findInput();
    if (!input) return;
    const text = extractText(input).trim();
    if (!text) return;
    if (!isActive()) {
      // Desligado (global ou neste site): quantifica a exposição sem tocar no campo.
      const seen = sanitize.sanitize(text, sanitizeOptions.groups, sanitizeOptions.lang, sanitizeArgs());
      recordSession(seen.matches, false);
      return;
    }
    const result = sanitizeBeforeSend(input);
    if (result) {
      protectedCount += result.count;
      const categories = [...new Set(result.matches.map(m => m.category))].join(', ');
      showProtected(protectedCount, categories);
      recordSession(result.matches, true);
      console.log(`[LexGuard] ${result.count} dado(s) protegido(s) antes do envio — categorias: ${categories}`);
    } else {
      recordSession([], true);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    onBeforeSend();
  }, { capture: true });

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.closest(SEND_BUTTON_SELECTOR)) return;
    onBeforeSend();
  }, { capture: true });

  // Fallback de paste (2.8): se o site reverter a escrita no campo antes do envio,
  // o texto colado já entra sanitizado no caret.
  document.addEventListener('paste', (e) => {
    if (!isActive()) return;
    const input = findInput();
    if (!input) return;
    const target = e.target;
    if (!(target instanceof Element) || !(input === target || input.contains(target))) return;
    const text = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!text) return;
    const result = sanitize.sanitize(text, sanitizeOptions.groups, sanitizeOptions.lang, sanitizeArgs());
    if (!result.count) return;
    e.preventDefault();
    const adjusted = restore.avoidCollisions(result.text, result.map, conversationMap);
    insertAtCaret(adjusted.text);
    storeMap(adjusted.map);
    Object.assign(conversationMap, adjusted.map);
    recordSession(result.matches, true);
    protectedCount += result.count;
    showProtected(protectedCount, [...new Set(result.matches.map(m => m.category))].join(', '));
  });

  // Menu de contexto/atalho "Sanitizar seleção" (3.5/3.6): sanitiza o texto
  // selecionado na página e copia-o para a área de transferência.
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== 'SANITIZE_SELECTION') return;
    if (!isActive()) { sendResponse({ ok: false, error: 'disabled' }); return; }
    const selected = String(window.getSelection() || '');
    if (!selected.trim()) { sendResponse({ ok: false, error: 'empty' }); return; }
    const result = sanitize.sanitize(selected, sanitizeOptions.groups, sanitizeOptions.lang, sanitizeArgs());
    if (!result.count) { sendResponse({ ok: true, count: 0 }); return; }
    const adjusted = restore.avoidCollisions(result.text, result.map, conversationMap);
    navigator.clipboard.writeText(adjusted.text)
      .then(() => {
        storeMap(adjusted.map);
        Object.assign(conversationMap, adjusted.map);
        recordSession(result.matches, true);
        protectedCount += result.count;
        showProtected(protectedCount, [...new Set(result.matches.map(m => m.category))].join(', '));
        sendResponse({ ok: true, count: result.count });
      })
      .catch(() => sendResponse({ ok: false, error: 'clipboard' }));
    return true; // resposta assíncrona (cópia para a clipboard)
  });

  /**
   * Insere texto no caret (paste): textarea/input por seleção explícita;
   * contenteditable pelo comando nativo (insere ou substitui a seleção atual).
   */
  function insertAtCaret(text) {
    const input = findInput();
    if (input && (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT')) {
      const start = input.selectionStart == null ? input.value.length : input.selectionStart;
      const end = input.selectionEnd == null ? start : input.selectionEnd;
      input.value = input.value.slice(0, start) + text + input.value.slice(end);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    document.execCommand('insertText', false, text);
  }

  // ===== UI na página (2.4) e restauro da resposta (2.6 / 2.7) =====

  const UI_ID = 'lexguard-inpage-ui';
  // Chip "papel" (Fase 5 R4): legível em páginas claras e escuras.
  const PANEL_STYLE = 'background:#fbf8f0;color:#201d17;border:1px solid #cfc6ae;border-radius:6px;padding:6px 10px;box-shadow:0 1px 2px rgba(32,29,23,.12);font:12px/1.4 system-ui,sans-serif;';
  const EYE_ON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
  const INPAGE_CSS_ID = 'lexguard-inpage-style';
  let restoreVisible = false; // começa sempre oculto (armadilha: nunca revelar sem ação do utilizador)
  let protectedCount = 0;
  let conversationMap = {};
  let currentPath = location.pathname;
  const restoreRegistry = new Map(); // span -> { placeholder, original }; originais só em memória

  function ensureInpageStyle() {
    if (document.getElementById(INPAGE_CSS_ID)) return;
    const style = document.createElement('style');
    style.id = INPAGE_CSS_ID;
    style.textContent =
      '@keyframes lg-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){[id^="lexguard-"]{animation:none!important;transition:none!important}}';
    (document.head || document.documentElement).appendChild(style);
  }

  function setToggleLabel(toggle, visible) {
    toggle.innerHTML = `${visible ? EYE_OFF : EYE_ON}<span>${t(visible ? 'inPageHide' : 'inPageReveal')}</span>`;
  }

  function t(key, vars) {
    const dict = (typeof getTranslations === 'function') ? getTranslations(sanitizeOptions.lang || 'pt') : {};
    let s = dict[key] || key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
    return s;
  }

  function ensureUI() {
    let ui = document.getElementById(UI_ID);
    if (ui) return ui;
    ensureInpageStyle();
    ui = document.createElement('div');
    ui.id = UI_ID;
    ui.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;align-items:flex-end;gap:8px;';
    const badge = document.createElement('div');
    badge.id = 'lexguard-badge';
    badge.style.cssText = `display:none;${PANEL_STYLE}`;
    const toggle = document.createElement('button');
    toggle.id = 'lexguard-toggle';
    toggle.type = 'button';
    toggle.style.cssText = `display:none;${PANEL_STYLE}cursor:pointer;font-family:inherit;`;
    setToggleLabel(toggle, false);
    toggle.addEventListener('click', () => {
      restoreVisible = !restoreVisible;
      for (const [span, rec] of restoreRegistry) {
        span.textContent = restoreVisible ? rec.original : rec.placeholder;
      }
      setToggleLabel(toggle, restoreVisible);
    });
    ui.append(badge, toggle);
    (document.documentElement || document.body).appendChild(ui);
    return ui;
  }

  function showProtected(count, categories) {
    const ui = ensureUI();
    const badge = ui.querySelector('#lexguard-badge');
    badge.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#1e5b47;margin-right:7px;vertical-align:1px"></span><span>${t('inPageBadge', { n: count })}</span>`;
    badge.title = categories;
    badge.style.display = 'block';
    const toast = document.createElement('div');
    toast.style.cssText = `${PANEL_STYLE}animation:lg-in 140ms ease-out;`;
    toast.textContent = t('inPageToast', { n: count });
    ui.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  function currentMapKey() {
    return `lg:map:${hostname}:${location.pathname || '/'}`;
  }

  function loadConversationMap() {
    chrome.storage.local.get(null, (all) => {
      const { map, expired } = restore.pruneConversationMaps(all, currentMapKey(), Date.now());
      conversationMap = map || {};
      if (expired.length) chrome.storage.local.remove(expired);
      scheduleScan();
    });
  }

  /**
   * Substitui placeholders conhecidos por spans (mascarados) nos nós de texto da
   * resposta, preservando markdown/elementos; o original vive só no registry.
   */
  function wrapPlaceholders() {
    if (!isActive() || !Object.keys(conversationMap).length) return;
    const input = findInput();
    const ui = document.getElementById(UI_ID);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!restore.PLACEHOLDER_TEST.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (input && input.contains(node)) return NodeFilter.FILTER_REJECT;
        if (ui && ui.contains(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.nodeValue;
      const frag = document.createDocumentFragment();
      const re = new RegExp(restore.PLACEHOLDER_TEST.source, 'g');
      let last = 0, m;
      while ((m = re.exec(text)) !== null) {
        const ph = m[0];
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const original = conversationMap[ph];
        if (original) {
          const span = document.createElement('span');
          span.dataset.lgRestore = 'masked';
          span.textContent = restoreVisible ? original : ph;
          frag.appendChild(span);
          restoreRegistry.set(span, { placeholder: ph, original });
        } else {
          frag.appendChild(document.createTextNode(ph));
        }
        last = m.index + ph.length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }
    const toggle = document.getElementById('lexguard-toggle');
    if (toggle && restoreRegistry.size) toggle.style.display = 'block';
  }

  let scanQueued = false;
  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(() => { scanQueued = false; wrapPlaceholders(); }, 300);
  }

  // Observa novas respostas; ignora mutações da própria UI.
  new MutationObserver((records) => {
    const ui = document.getElementById(UI_ID);
    for (const r of records) {
      if (ui && (r.target === ui || ui.contains(r.target))) continue;
      scheduleScan();
      return;
    }
  }).observe(document.body, { childList: true, subtree: true });

  loadSanitizeOptions();
  loadConversationMap();

  // Tentar imediatamente
  checkInput();

  // Poll a cada 1 segundo
  setInterval(checkInput, 1000);
})();
