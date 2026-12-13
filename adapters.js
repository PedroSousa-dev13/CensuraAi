// LexGuard - Platform Adapters
// Seletores DOM por plataforma de AI — input e captura de resposta

(function (root) {
  'use strict';

  /**
   * Configuração de input por plataforma.
   * Usado pelo content script para detetar onde o utilizador escreve.
   */
  const PLATFORM_INPUT_CONFIG = {
    'chatgpt.com':           '#prompt-textarea, form textarea',
    'chat.openai.com':       '#prompt-textarea, form textarea',
    'gemini.google.com':     'rich-textarea .ql-editor, [contenteditable="true"]',
    'claude.ai':             '.ProseMirror[contenteditable="true"], [data-placeholder][contenteditable]',
    'copilot.microsoft.com': 'textarea[name="userInput"], cib-text-input textarea, textarea',
    'chat.mistral.ai':       'textarea',
    'www.perplexity.ai':     'textarea[placeholder]',
    'chat.deepseek.com':     'textarea',
  };

  /**
   * Seletores DOM para capturar a última resposta do AI.
   * Usado pelo popup para o fluxo "Receber & Revelar".
   * Cada entrada pode ter múltiplos seletores por ordem de preferência.
   */
  const PLATFORM_RESPONSE_CONFIG = {
    'chatgpt.com': [
      '[data-message-author-role="assistant"]:last-of-type .prose',
      '.agent-turn:last-of-type .prose',
      '[data-message-id]:last-child',
      '.prose:last-of-type'
    ],
    'chat.openai.com': [
      '[data-message-author-role="assistant"]:last-of-type .prose',
      '.agent-turn:last-of-type .prose',
      '[data-message-id]:last-child',
      '.prose:last-of-type'
    ],
    'gemini.google.com': [
      'model-response:last-of-type .response-container-content',
      'model-response:last-of-type .markdown',
      'model-response:last-of-type [class*="message"]',
      'model-response:last-of-type'
    ],
    'claude.ai': [
      '[data-testid="assistant-message"]:last-of-type .font-claude-message',
      '[data-testid="assistant-message"]:last-of-type',
      '.font-claude-message:last-of-type'
    ],
    'copilot.microsoft.com': [
      'cib-message-group[source="bot"]:last-of-type cib-message:last-of-type .ac-textBlock',
      'cib-message-group[source="bot"]:last-of-type cib-message:last-of-type',
      '.ac-textBlock:last-of-type'
    ],
    'chat.mistral.ai': [
      '.message--assistant:last-of-type .message__content',
      '.message--assistant:last-of-type',
      '.chat-message:last-of-type'
    ],
    'www.perplexity.ai': [
      '[data-testid="answer"]:last-of-type .prose',
      '.prose:last-of-type',
      '[data-testid="answer"]:last-of-type'
    ],
    'chat.deepseek.com': [
      '.ds-message-content:last-of-type',
      '[class*="message"]:last-of-type .ds-markdown',
      '[class*="message"]:last-of-type'
    ],
  };

  /**
   * Nomes legíveis por plataforma para exibição na UI.
   */
  const PLATFORM_DISPLAY_NAMES = {
    'chatgpt.com':           'ChatGPT',
    'chat.openai.com':       'ChatGPT',
    'gemini.google.com':     'Google Gemini',
    'claude.ai':             'Anthropic Claude',
    'copilot.microsoft.com': 'Microsoft Copilot',
    'chat.mistral.ai':       'Mistral AI',
    'www.perplexity.ai':     'Perplexity AI',
    'chat.deepseek.com':     'DeepSeek',
  };

  /**
   * Ícone emoji por plataforma (para usar na UI sem dependências externas).
   */
  const PLATFORM_ICONS = {
    'chatgpt.com':           '🤖',
    'chat.openai.com':       '🤖',
    'gemini.google.com':     '✨',
    'claude.ai':             '🔷',
    'copilot.microsoft.com': '💠',
    'chat.mistral.ai':       '🌪️',
    'www.perplexity.ai':     '🔍',
    'chat.deepseek.com':     '🐋',
  };

  /**
   * Devolve o nome de host normalizado da URL atual ou de uma URL dada.
   * @param {string} [url] - URL opcional; usa window.location.hostname se omitido.
   * @returns {string|null}
   */
  function getCurrentHostname(url) {
    try {
      const src = url || (typeof window !== 'undefined' ? window.location.href : '');
      return new URL(src).hostname;
    } catch {
      return null;
    }
  }

  /**
   * Verifica se um hostname (ou URL) é uma plataforma suportada.
   * @param {string} hostnameOrUrl
   * @returns {boolean}
   */
  function isSupportedPlatform(hostnameOrUrl) {
    const host = hostnameOrUrl.includes('://') ? getCurrentHostname(hostnameOrUrl) : hostnameOrUrl;
    return host in PLATFORM_INPUT_CONFIG;
  }

  /**
   * Devolve o seletor CSS do campo de input para uma plataforma.
   * @param {string} hostname
   * @returns {string|null}
   */
  function getInputSelector(hostname) {
    return PLATFORM_INPUT_CONFIG[hostname] || null;
  }

  /**
   * Devolve a lista de seletores CSS de resposta para uma plataforma.
   * @param {string} hostname
   * @returns {string[]|null}
   */
  function getResponseSelectors(hostname) {
    return PLATFORM_RESPONSE_CONFIG[hostname] || null;
  }

  /**
   * Devolve o nome legível da plataforma.
   * @param {string} hostname
   * @returns {string}
   */
  function getPlatformName(hostname) {
    return PLATFORM_DISPLAY_NAMES[hostname] || 'AI Platform';
  }

  /**
   * Devolve o ícone da plataforma.
   * @param {string} hostname
   * @returns {string}
   */
  function getPlatformIcon(hostname) {
    return PLATFORM_ICONS[hostname] || '🤖';
  }

  /**
   * Dado um elemento DOM, tenta encontrar o último texto de resposta
   * usando os seletores configurados para esse hostname.
   * @param {string} hostname
   * @returns {string|null}
   */
  function captureLastResponse(hostname) {
    const selectors = getResponseSelectors(hostname);
    if (!selectors) return null;

    for (const selector of selectors) {
      try {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
          const el = elements[elements.length - 1];
          let text = (el.textContent || el.innerText || '').trim();
          
          // Limpar cabeçalhos comuns das plataformas (ex: "Gemini disse", "ChatGPT said")
          const cleanRegex = /^(Gemini|ChatGPT|Claude|Copilot|Mistral|DeepSeek|Perplexity|Assistant|AI|Assistant|You|Tu|Você|O Gemini|O ChatGPT)\s+(disse|said|dice|escreveu|wrote|escribió|says|says):?\s*/i;
          text = text.replace(cleanRegex, '').trim();
          
          // Limpar nomes standalone no início (ex: "Gemini\n")
          const nameRegex = /^(Gemini|ChatGPT|Claude|Copilot|Mistral|DeepSeek|Perplexity)\b\s*/i;
          text = text.replace(nameRegex, '').trim();

          if (text && text.length > 10) return text;
        }
      } catch (e) {
        // Seletor inválido — continuar
      }
    }

    return null;
  }

  // Exportar todos os símbolos públicos
  const LexGuardAdapters = {
    PLATFORM_INPUT_CONFIG,
    PLATFORM_RESPONSE_CONFIG,
    PLATFORM_DISPLAY_NAMES,
    PLATFORM_ICONS,
    isSupportedPlatform,
    getInputSelector,
    getResponseSelectors,
    getPlatformName,
    getPlatformIcon,
    getCurrentHostname,
    captureLastResponse,
    // Lista de todos os hostnames suportados (útil para manifest e content script)
    SUPPORTED_HOSTS: Object.keys(PLATFORM_INPUT_CONFIG),
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LexGuardAdapters;
  }

  if (typeof window !== 'undefined') {
    window.LexGuardAdapters = LexGuardAdapters;
  } else if (typeof global !== 'undefined') {
    global.LexGuardAdapters = LexGuardAdapters;
  } else if (typeof root !== 'undefined') {
    root.LexGuardAdapters = LexGuardAdapters;
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);
