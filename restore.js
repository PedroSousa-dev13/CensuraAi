// LexGuard - Restauro e mapas de conversa (módulo puro, partilhado e testável)
// Usado por content.js (agente na página) e, indiretamente, pelo popup.
// Não guarda valores: só manipula placeholders e mapas já existentes.

(function (root) {
  'use strict';

  const PLACEHOLDER_TEST = /\[[A-ZÁÉÍÓÚÃÕÂÊÔÀ_]+_\d+\]/;

  // Espelha o TTL do background: mapas guardam PII e não devem persistir para sempre.
  const MAP_TTL_MS = 30 * 60 * 1000;

  /**
   * Verifica se o texto já foi sanitizado (qualquer idioma: pt/en/es).
   */
  function isSanitized(text) {
    return PLACEHOLDER_TEST.test(text);
  }

  function placeholderParts(ph) {
    const m = /^\[(.+)_(\d+)\]$/.exec(ph);
    return m ? { category: m[1], index: Number(m[2]) } : null;
  }

  /**
   * Renumera placeholders que colidem com os já usados na conversa: o motor conta
   * por chamada, por isso dois envios na mesma conversa podem gerar o mesmo
   * [CAT_1] com valores diferentes. Sem isto, o restauro devolveria o valor errado.
   */
  function avoidCollisions(text, map, conversationMap) {
    const used = {};
    for (const ph of Object.keys(conversationMap || {})) {
      const parts = placeholderParts(ph);
      if (!parts) continue;
      (used[parts.category] = used[parts.category] || new Set()).add(parts.index);
    }
    const outMap = {};
    let outText = text;
    for (const [ph, value] of Object.entries(map || {})) {
      if ((conversationMap || {})[ph] === value) { outMap[ph] = value; continue; }
      const parts = placeholderParts(ph);
      if (!parts) { outMap[ph] = value; continue; }
      const set = used[parts.category] || (used[parts.category] = new Set());
      let index = parts.index;
      while (set.has(index) && index < parts.index + 1000) index++;
      set.add(index);
      const newPh = `[${parts.category}_${index}]`;
      if (newPh !== ph) outText = outText.split(ph).join(newPh);
      outMap[newPh] = value;
    }
    return { text: outText, map: outMap };
  }

  /**
   * Separa mapas de conversa expirados dos válidos.
   * @param {object} all - conteúdo completo do storage (chaves lg:map:*)
   * @param {string} currentKey - chave da conversa ativa
   * @param {number} now
   * @returns {{ map: object|null, expired: string[] }}
   */
  function pruneConversationMaps(all, currentKey, now) {
    const expired = [];
    let map = null;
    for (const [key, entry] of Object.entries(all || {})) {
      if (!key.startsWith('lg:map:')) continue;
      if (!entry || !entry.updated || now - entry.updated > MAP_TTL_MS) expired.push(key);
      else if (key === currentKey) map = entry.map || {};
    }
    return { map, expired };
  }

  const LexGuardRestore = {
    PLACEHOLDER_TEST, MAP_TTL_MS,
    isSanitized, placeholderParts, avoidCollisions, pruneConversationMaps,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LexGuardRestore;
  }

  if (typeof window !== 'undefined') {
    window.LexGuardRestore = LexGuardRestore;
  } else if (typeof global !== 'undefined') {
    global.LexGuardRestore = LexGuardRestore;
  } else if (typeof root !== 'undefined') {
    root.LexGuardRestore = LexGuardRestore;
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);