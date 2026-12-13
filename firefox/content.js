// LexGuard - Content Script (Observador do ChatGPT)

(function () {
  'use strict';

  console.log('[LexGuard] Content script carregado - teste');

  const STORAGE_KEY = 'rawPrompt';
  let lastText = '';
  let checked = false;

  function findInput() {
    // #prompt-textarea e o contenteditable usado pelo ChatGPT
    const el = document.getElementById('prompt-textarea');
    if (el) return el;
    // Fallback: textarea dentro de form
    return document.querySelector('form textarea');
  }

  function extractText(el) {
    if (el.tagName === 'TEXTAREA') return el.value;
    return el.textContent || el.innerText || '';
  }

  function isSanitized(text) {
    return /\[DADO_\d+\]/.test(text);
  }

  function checkInput() {
    const input = findInput();
    if (!input) return;

    if (!checked) {
      checked = true;
      console.log('[LexGuard] Input element encontrado, a preparar listener');
    }

    const text = extractText(input).trim();
    if (text && text !== lastText) {
      // Ignora texto ja sanitizado com placeholders
      if (isSanitized(text)) {
        console.log('[LexGuard] Ignorando texto ja sanitizado.');
        return;
      }
      lastText = text;
      chrome.storage.local.set({ [STORAGE_KEY]: text });
      console.log('[LexGuard] Texto guardado:', text.substring(0, 60) + '...');
    }
  }

  // Tentar imediatamente
  checkInput();

  // Poll a cada 1 segundo
  setInterval(checkInput, 1000);
})();
