// LexGuard - Background Service Worker
// Responsavel pela gestao de storage e ciclo de vida dos dados

const STORAGE_KEYS = {
  RAW_PROMPT: 'rawPrompt',
  TRANSLATION_MAP: 'translationMap',
  SANITIZED_TEXT: 'sanitizedText',
  LAST_CAPTURE: 'lastCapture'
};

// TTL de 30 minutos para dados no storage
const DATA_TTL_MS = 30 * 60 * 1000;

// Verificar dados expirados ao iniciar
chrome.runtime.onInstalled.addListener(async () => {
  await cleanupStorage();
  ensureContextMenu();
  console.log('[LexGuard] Extensao instalada com sucesso.');
});

// ===== Menu de contexto e atalhos (Fase 3.5 / 3.6) =====
// O motor de sanitização vive na página (content script); o background só
// encaminha o pedido com a seleção do utilizador.
const MENU_ID = 'sanitize-selection';

function ensureContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Sanitizar seleção com LexGuard',
      contexts: ['selection'],
    });
  });
}

function sendSanitizeSelection(tabId) {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, { type: 'SANITIZE_SELECTION' }, () => {
    void chrome.runtime.lastError; // página sem content script (chrome://, etc.)
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && tab) sendSanitizeSelection(tab.id);
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'sanitize_selection') return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) sendSanitizeSelection(tabs[0].id);
  });
});

chrome.runtime.onStartup.addListener(async () => {
  await cleanupStorage();
});

/**
 * Le um valor do chrome.storage.local
 */
async function getStoredValue(key) {
  const result = await chrome.storage.local.get(key);
  return result[key];
}

/**
 * Escreve um valor no chrome.storage.local
 */
async function setStoredValue(key, value) {
  await chrome.storage.local.set({ [key]: value });
}

/**
 * Remove todos os dados do storage (cleanup completo)
 */
async function cleanupStorage() {
  const lastCapture = await getStoredValue(STORAGE_KEYS.LAST_CAPTURE);

  if (lastCapture) {
    const elapsed = Date.now() - new Date(lastCapture).getTime();
    if (elapsed > DATA_TTL_MS) {
      await clearAllStorage();
      console.log('[LexGuard] Dados expirados removidos do storage.');
    }
  }
}

/**
 * Limpa todos os dados do storage
 */
async function clearAllStorage() {
  const keys = Object.values(STORAGE_KEYS);
  await chrome.storage.local.remove(keys);
}

/**
 * Regista o timestamp da ultima captura
 */
async function updateLastCapture() {
  await setStoredValue(STORAGE_KEYS.LAST_CAPTURE, new Date().toISOString());
}

// Listener para mensagens do content script e popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CLEANUP') {
    clearAllStorage().then(() => {
      sendResponse({ success: true });
    });
    return true; // Mantem canal de resposta assincrono
  }

  if (message.type === 'GET_STORAGE') {
    getStoredValue(message.key).then(value => {
      sendResponse({ value });
    });
    return true;
  }

  if (message.type === 'SET_STORAGE') {
    setStoredValue(message.key, message.value).then(() => {
      updateLastCapture();
      sendResponse({ success: true });
    });
    return true;
  }
});
