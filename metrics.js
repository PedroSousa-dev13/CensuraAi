// LexGuard - Métricas e histórico local (módulo puro, partilhado e testável)
// Guarda APENAS metadados: data, host, contagem e grupo — nunca texto nem valores.
// Nenhuma chamada de rede: alimenta o dashboard e o export/import JSON.

(function (root) {
  'use strict';

  const HISTORY_KEY = 'lg:history';
  const HISTORY_LIMIT = 500;   // sessões recentes; ~30 dias de uso normal
  const HISTORY_DAYS = 30;
  const SPARKLINE_DAYS = 14;
  const DEDUPE_MS = 1500;      // Enter e clique no botão podem disparar o mesmo envio
  const DAY_MS = 86400000;
  const GROUPS = ['identification', 'financial', 'legal', 'corporate', 'health'];

  function dayKey(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /**
   * Constrói uma entrada de histórico a partir dos matches (só contagens).
   * @param {number} ts
   * @param {string} host
   * @param {Array<{ group: string }>} matches
   * @param {boolean} masked - false quando o envio aconteceu com a extensão desligada
   */
  function makeEntry(ts, host, matches, masked) {
    const groups = {};
    let count = 0;
    for (const m of matches || []) {
      const g = m && m.group;
      if (!GROUPS.includes(g)) continue; // só grupos configuráveis entram nas contagens
      count++;
      groups[g] = (groups[g] || 0) + 1;
    }
    return { ts, host, count, groups, masked: masked !== false };
  }

  function isValidEntry(e) {
    return !!e && typeof e === 'object'
      && Number.isFinite(e.ts) && typeof e.host === 'string'
      && Number.isInteger(e.count) && e.count >= 0
      && typeof e.masked === 'boolean'
      && e.groups && typeof e.groups === 'object' && !Array.isArray(e.groups)
      && Object.entries(e.groups).every(([k, v]) => GROUPS.includes(k) && Number.isInteger(v) && v >= 0);
  }

  /**
   * Junta uma entrada ao histórico (mais antigo primeiro): valida, poda por TTL,
   * deduplica eventos duplos do mesmo envio e limita o tamanho.
   */
  function appendEntry(history, entry, now) {
    now = now == null ? Date.now() : now;
    const base = (Array.isArray(history) ? history : []).filter(isValidEntry);
    const cutoff = now - HISTORY_DAYS * DAY_MS;
    const kept = base.filter((e) => e.ts >= cutoff);
    if (!isValidEntry(entry)) return kept.slice(-HISTORY_LIMIT);
    const last = kept[kept.length - 1];
    if (last && last.host === entry.host && now - last.ts < DEDUPE_MS) {
      // Mesmo envio disparado duas vezes (teclado + botão): funde sem duplicar.
      const merged = { ...last, count: Math.max(last.count, entry.count), masked: last.masked && entry.masked };
      const mergedGroups = { ...last.groups };
      for (const [g, n] of Object.entries(entry.groups)) mergedGroups[g] = (mergedGroups[g] || 0) + n;
      merged.groups = mergedGroups;
      kept[kept.length - 1] = merged;
      return kept.slice(-HISTORY_LIMIT);
    }
    kept.push(entry);
    return kept.slice(-HISTORY_LIMIT);
  }

  /**
   * Agrega o histórico em números para o dashboard.
   * Só expõe metadados: nunca itera sobre valores originais.
   */
  function aggregate(history, now) {
    now = now == null ? Date.now() : now;
    const cutoff = now - HISTORY_DAYS * DAY_MS;
    const recent = (Array.isArray(history) ? history : []).filter(isValidEntry).filter((e) => e.ts >= cutoff);
    const groups = {};
    const hosts = {};
    const days = [];
    const byDay = {};
    let sends = 0, items = 0, exposedItems = 0;
    for (const e of recent) {
      sends++;
      items += e.count;
      if (!e.masked) exposedItems += e.count;
      for (const [g, n] of Object.entries(e.groups)) groups[g] = (groups[g] || 0) + n;
      const d = dayKey(e.ts);
      byDay[d] = (byDay[d] || 0) + e.count;
      hosts[e.host] = (hosts[e.host] || 0) + e.count;
    }
    for (let i = SPARKLINE_DAYS - 1; i >= 0; i--) {
      const day = dayKey(now - i * DAY_MS);
      days.push({ day, items: byDay[day] || 0 });
    }
    return { days, sends, items, exposedItems, groups, hosts };
  }

  /**
   * Privacy score (0-100): percentagem de itens sensíveis que foi protegido.
   * null quando não há dados suficientes (nenhum item sensível registado).
   */
  function privacyScore(agg) {
    if (!agg || !agg.items) return agg && agg.sends ? 100 : null;
    return Math.max(0, 100 - Math.round((100 * agg.exposedItems) / agg.items));
  }

  /** Pacote de exportação: configuração + histórico. Nunca contém valores originais. */
  function buildBackup(state) {
    return {
      app: 'lexguard',
      version: 1,
      exportedAt: Date.now(),
      settings: state && state.settings ? state.settings : null,
      customRules: Array.isArray(state && state.customRules) ? state.customRules : [],
      history: (Array.isArray(state && state.history) ? state.history : []).filter(isValidEntry).slice(-HISTORY_LIMIT),
    };
  }

  /**
   * Valida um backup antes de aplicar (import).
   * @returns {{ ok: true, data: object } | { ok: false, error: string }}
   */
  function validateBackup(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'notObject' };
    if (value.app !== 'lexguard') return { ok: false, error: 'notBackup' };
    if (value.history !== undefined) {
      if (!Array.isArray(value.history) || value.history.length > HISTORY_LIMIT || !value.history.every(isValidEntry)) {
        return { ok: false, error: 'invalidHistory' };
      }
    }
    if (value.customRules !== undefined) {
      if (!Array.isArray(value.customRules) || !value.customRules.every(isValidRule)) {
        return { ok: false, error: 'invalidRules' };
      }
    }
    if (value.settings !== undefined && value.settings !== null) {
      if (typeof value.settings !== 'object' || Array.isArray(value.settings)) return { ok: false, error: 'invalidSettings' };
    }
    return {
      ok: true,
      data: {
        settings: value.settings || null,
        customRules: value.customRules || [],
        history: value.history || [],
      },
    };
  }

  function isValidRule(r) {
    return !!r && typeof r === 'object'
      && typeof r.id === 'string' && typeof r.name === 'string'
      && typeof r.regex === 'string' && r.regex.length > 0 && r.regex.length <= 200
      && typeof r.category === 'string' && typeof r.enabled === 'boolean'
      && (() => { try { new RegExp(r.regex); return true; } catch { return false; } })();
  }

  const LexGuardMetrics = {
    HISTORY_KEY, HISTORY_LIMIT, HISTORY_DAYS, SPARKLINE_DAYS, GROUPS,
    dayKey, makeEntry, isValidEntry, appendEntry, aggregate,
    privacyScore, buildBackup, validateBackup,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LexGuardMetrics;
  }

  if (typeof window !== 'undefined') {
    window.LexGuardMetrics = LexGuardMetrics;
  } else if (typeof global !== 'undefined') {
    global.LexGuardMetrics = LexGuardMetrics;
  } else if (typeof root !== 'undefined') {
    root.LexGuardMetrics = LexGuardMetrics;
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);