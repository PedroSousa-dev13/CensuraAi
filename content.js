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

  /**
   * Verifica se o texto já foi sanitizado (qualquer idioma: pt/en/es).
   */
  function isSanitized(text) {
    return /\[[A-ZÁÉÍÓÚÃÕÂÊÔÀ_]+_\d+\]/.test(text);
  }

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

  // ===== Interceção e sanitização antes do envio (Fase 2.2 / 2.3) =====

  // Um ouvinte em capture phase corre antes dos handlers do site; detetar o botão
  // de envio por closest() sobrevive a re-renders da SPA.
  const SEND_BUTTON_SELECTOR = '[data-testid*="send" i], [aria-label*="send" i], [aria-label*="enviar" i], button[type="submit"]';

  // Opções vindas das Definições (mesma fonte do popup); groups null = todos os grupos.
  let sanitizeOptions = { groups: null, threshold: 'low', customRules: [], lang: null, enabled: true };

  function loadSanitizeOptions() {
    chrome.storage.local.get(['settings', 'customRules', 'extensionEnabled', 'uiLanguage'], (r) => {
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
    });
  }

  // Mantém as opções em sincronia se as Definições mudarem com a página aberta.
  chrome.storage.onChanged.addListener(() => loadSanitizeOptions());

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
   */
  function storeMap(map) {
    const key = `lg:map:${hostname}:${location.pathname || '/'}`;
    chrome.storage.local.get([key], (res) => {
      chrome.storage.local.set({ [key]: { ...(res[key] || {}), ...map } });
    });
  }

  /**
   * Sanitiza o campo antes do envio. Devolve o resultado ou null (nada a proteger).
   */
  function sanitizeBeforeSend(input) {
    const text = extractText(input).trim();
    if (!text || isSanitized(text)) return null;
    const result = LexGuardSanitize.sanitize(text, sanitizeOptions.groups, sanitizeOptions.lang, {
      threshold: sanitizeOptions.threshold,
      customRules: sanitizeOptions.customRules,
    });
    if (!result.count) return null;
    writeField(input, result.text);
    storeMap(result.map);
    return result;
  }

  function onBeforeSend() {
    if (!sanitizeOptions.enabled) return;
    const input = findInput();
    if (!input) return;
    const result = sanitizeBeforeSend(input);
    if (result) {
      const categories = [...new Set(result.matches.map(m => m.category))].join(', ');
      console.log(`[LexGuard] ${result.count} dado(s) protegido(s) antes do envio — categorias: ${categories}`);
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

  loadSanitizeOptions();

  // Tentar imediatamente
  checkInput();

  // Poll a cada 1 segundo
  setInterval(checkInput, 1000);
})();
