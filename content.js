// LexGuard - Content Script (Multi-Model AI Observer)
// Usa LexGuardAdapters para detetar o campo de input correto por plataforma

(function () {
  'use strict';

  // LexGuardAdapters é injetado antes deste script (ver manifest.json)
  const adapters = window.LexGuardAdapters;
  if (!adapters) {
    console.warn('[LexGuard] adapters.js não encontrado — content script inativo.');
    return;
  }

  const hostname = adapters.getCurrentHostname();
  if (!hostname || !adapters.isSupportedPlatform(hostname)) {
    console.warn('[LexGuard] Plataforma não suportada:', hostname);
    return;
  }

  const platformName = adapters.getPlatformName(hostname);
  const inputSelector = adapters.getInputSelector(hostname);

  console.log(`[LexGuard] Plataforma detetada: ${platformName} (${hostname})`);
  console.log(`[LexGuard] Seletor de input: ${inputSelector}`);

  const STORAGE_KEY = 'rawPrompt';
  let lastText = '';
  let checked = false;

  /**
   * Verifica se o texto já foi sanitizado (qualquer idioma: pt/en/es).
   */
  function isSanitized(text) {
    return /\[[A-ZÁÉÍÓÚÃÕÂÊÔÀ_]+_\d+\]/.test(text);
  }

  /**
   * Encontra o campo de input do utilizador usando o seletor da plataforma ativa.
   * Suporta elementos contenteditable e textarea normais.
   */
  function findInput() {
    // Tentar cada seletor separado por vírgula
    const selectors = inputSelector.split(',').map(s => s.trim());
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (el) return el;
      } catch (e) {
        // Seletor inválido — continuar
      }
    }
    return null;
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
    const input = findInput();
    if (!input) return;

    if (!checked) {
      checked = true;
      console.log(`[LexGuard] Input encontrado em ${platformName}:`, input.tagName, input.className);
    }

    const text = extractText(input).trim();
    if (text && text !== lastText) {
      // Ignorar texto já sanitizado com placeholders
      if (isSanitized(text)) {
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

  // Tentar imediatamente
  checkInput();

  // Poll a cada 1 segundo
  setInterval(checkInput, 1000);
})();
