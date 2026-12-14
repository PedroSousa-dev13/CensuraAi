// LexGuard - Popup Logic

(function () {
  "use strict";

  // ===== DOM Elements =====
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");
  const rawTextInput = document.getElementById("raw-texto-input");
  const btnPasteManual = document.getElementById("btn-paste-manual");
  const btnCopyManual = document.getElementById("btn-copy-manual");
  const sanitizedTextarea = document.getElementById("sanitized-texto");
  const manualSanitizedOut = document.getElementById("manual-sanitized-out");
  const statusCountEl = document.getElementById("status-count");
  const btnCopiarEnviar = document.getElementById("btn-copiar-enviar");
  const btnCapturar = document.getElementById("btn-capturar");
  const traduzidoTextarea = document.getElementById("traduzido-texto");
  const btnCopiarReceber = document.getElementById("btn-copiar-receber");
  const toggleIdentification = document.getElementById("toggle-identification");
  const toggleFinancial = document.getElementById("toggle-financial");
  const toggleLegal = document.getElementById("toggle-legal");
  const toggleCorporate = document.getElementById("toggle-corporate");
  const toggleHealth = document.getElementById("toggle-health");
  const toggleInstructions = document.getElementById("toggle-instructions");
  const dataMapList = document.getElementById("data-map-list");
  const btnClearData = document.getElementById("btn-clear-data");
  const languageSelect = document.getElementById("language-select");
  const powerToggle = document.getElementById("power-toggle");
  const statusBadgeActive = document.getElementById("status-badge-active");
  const appContainer = document.getElementById("app-container");
  const tabContentArea = document.getElementById("tab-content-area");
  const detectionThresholdSelect = document.getElementById("detection-threshold");
  const customRuleNameInput = document.getElementById("custom-rule-name");
  const customRuleRegexInput = document.getElementById("custom-rule-regex");
  const customRuleCategorySelect = document.getElementById("custom-rule-category");
  const btnAddCustomRule = document.getElementById("btn-add-custom-rule");
  const customRulesList = document.getElementById("custom-rules-list");
  const customRuleTestInput = document.getElementById("custom-rule-test");
  const customRuleTestResult = document.getElementById("custom-rule-test-result");

  // ===== State =====
  let currentMap = {};
  let currentLang = "pt";
  let extensionEnabled = true;
  let includeInstructions = true;
  let detectionThreshold = "low";
  let customRules = [];
  let disabledSites = [];
  let currentHost = null;

  // ===== Dashboard (Fase 3) =====
  const scoreNumEl = document.getElementById("dashboard-score-num");
  const scoreBandEl = document.getElementById("dashboard-score-band");
  const scoreRingEl = document.getElementById("dashboard-score-ring");
  const statSendsEl = document.getElementById("stat-sends");
  const statItemsEl = document.getElementById("stat-items");
  const statExposedEl = document.getElementById("stat-exposed");
  const sparkEl = document.getElementById("dashboard-spark");
  const categoriesEl = document.getElementById("dashboard-categories");
  const platformsEl = document.getElementById("dashboard-platforms");
  const recentEl = document.getElementById("dashboard-recent");
  const btnExport = document.getElementById("btn-export");
  const btnImport = document.getElementById("btn-import");
  const importFileInput = document.getElementById("import-file");

  // Etiquetas das categorias (grupos configuráveis) reutilizadas das Definições.
  const GROUP_LABELS = {
    identification: "identificationLabel",
    financial: "financialLabel",
    legal: "legalLabel",
    corporate: "corporateLabel",
    health: "healthLabel",
  };

  function renderSparkline(days) {
    if (!sparkEl) return;
    const w = 320;
    const h = 48;
    const max = Math.max(1, ...days.map((d) => d.items));
    const pts = days.map((d, i) => {
      const x = days.length > 1 ? (i / (days.length - 1)) * w : w / 2;
      const y = h - 3 - (d.items / max) * (h - 8);
      return [x.toFixed(1), y.toFixed(1)];
    });
    const line = pts.map((p) => p.join(",")).join(" ");
    const area = `${pts[0][0]},${h} ${line} ${pts[pts.length - 1][0]},${h}`;
    // Só números entram no SVG: nenhum dado do utilizador é serializado aqui.
    sparkEl.innerHTML =
      `<svg viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true">` +
      `<polygon points="${area}" fill="rgba(16,185,129,0.12)" />` +
      `<polyline points="${line}" fill="none" stroke="var(--accent-success)" stroke-width="2" stroke-linejoin="round" /></svg>`;
  }

  function renderBars(el, entries, formatter) {
    if (!el) return;
    el.replaceChildren();
    if (!entries.length) return;
    const max = Math.max(...entries.map((e) => e.count));
    for (const entry of entries) {
      const row = document.createElement("div");
      row.className = "dash-bar-row";
      const label = document.createElement("span");
      label.textContent = formatter(entry.key);
      const track = document.createElement("div");
      track.className = "dash-bar-track";
      const fill = document.createElement("div");
      fill.className = "dash-bar-fill";
      fill.style.width = `${Math.round((entry.count / max) * 100)}%`;
      track.appendChild(fill);
      const count = document.createElement("span");
      count.className = "dash-bar-count";
      count.textContent = String(entry.count);
      row.append(label, track, count);
      el.appendChild(row);
    }
  }

  function renderDashboard() {
    chrome.storage.local.get([LexGuardMetrics.HISTORY_KEY], (result) => {
      const history = result[LexGuardMetrics.HISTORY_KEY] || [];
      const agg = LexGuardMetrics.aggregate(history);
      const t = getTranslations(currentLang);
      const getPlatformName = (host) => (window.LexGuardAdapters ? window.LexGuardAdapters.getPlatformName(host) : "");
      const score = LexGuardMetrics.privacyScore(agg);

      if (scoreNumEl) scoreNumEl.textContent = score == null ? "—" : String(score);
      if (scoreRingEl) scoreRingEl.style.setProperty("--score", String(score == null ? 0 : score));
      if (scoreBandEl) {
        const band = score == null ? t.dashboardScoreNone
          : score >= 90 ? t.dashboardScoreGood
          : score >= 70 ? t.dashboardScoreFair
          : score >= 40 ? t.dashboardScoreWeak
          : t.dashboardScoreBad;
        scoreBandEl.textContent = band;
        scoreBandEl.className = "score-band";
        if (score != null) scoreBandEl.classList.add(score >= 90 ? "score-band--good" : score >= 70 ? "score-band--fair" : "score-band--bad");
      }
      if (statSendsEl) statSendsEl.textContent = String(agg.sends);
      if (statItemsEl) statItemsEl.textContent = String(agg.items);
      if (statExposedEl) statExposedEl.textContent = String(agg.exposedItems);

      renderSparkline(agg.days);

      renderBars(categoriesEl, Object.entries(agg.groups).map(([key, count]) => ({ key, count })), (key) => {
        const label = t[GROUP_LABELS[key]];
        return label || key;
      });

      renderBars(platformsEl, Object.entries(agg.hosts).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count), (key) => {
        const name = getPlatformName(key);
        return name && name !== "AI Platform" ? name : key;
      });

      if (recentEl) {
        recentEl.replaceChildren();
        const recent = history.filter((e) => e && Number.isFinite(e.ts)).slice(-8).reverse();
        if (!recent.length) {
          const p = document.createElement("p");
          p.className = "data-map-empty";
          p.textContent = t.dashboardEmpty;
          recentEl.appendChild(p);
        } else {
          for (const entry of recent) {
            const item = document.createElement("div");
            item.className = "data-map-item";
            const when = document.createElement("span");
            when.className = "data-map-key";
            when.textContent = new Date(entry.ts).toLocaleString(currentLang);
            const what = document.createElement("span");
            what.className = "data-map-value";
            what.textContent = `${getPlatformName(entry.host) || entry.host} · ${entry.count} ${entry.masked ? t.dashboardProtected : t.dashboardExposedRow}`;
            item.append(when, what);
            recentEl.appendChild(item);
          }
        }
      }
    });
  }

  // O histórico muda enquanto o popup está aberto (envios na página ativa).
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[LexGuardMetrics.HISTORY_KEY] || changes.disabledSites) renderDashboard();
  });

  // ===== Export / Import (3.4) =====
  if (btnExport) {
    btnExport.addEventListener("click", () => {
      chrome.storage.local.get(["settings", "customRules", LexGuardMetrics.HISTORY_KEY], (result) => {
        const backup = LexGuardMetrics.buildBackup({
          settings: result.settings,
          customRules: result.customRules,
          history: result[LexGuardMetrics.HISTORY_KEY],
        });
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "lexguard-backup.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(getTranslations(currentLang).exportDone);
      });
    });
  }

  const IMPORT_ERROR_KEYS = {
    notObject: "importInvalidFile", notBackup: "importNotBackup",
    invalidHistory: "importInvalidHistory", invalidRules: "importInvalidRules",
    invalidSettings: "importInvalidSettings",
  };

  if (btnImport) btnImport.addEventListener("click", () => importFileInput && importFileInput.click());

  if (importFileInput) {
    importFileInput.addEventListener("change", () => {
      const file = importFileInput.files && importFileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        let parsed;
        try {
          parsed = JSON.parse(String(reader.result));
        } catch {
          showToast(getTranslations(currentLang).importInvalidFile);
          return;
        }
        const check = LexGuardMetrics.validateBackup(parsed);
        if (!check.ok) {
          showToast(getTranslations(currentLang)[IMPORT_ERROR_KEYS[check.error]] || getTranslations(currentLang).importInvalidFile);
          return;
        }
        const data = check.data;
        const toSet = { customRules: data.customRules, [LexGuardMetrics.HISTORY_KEY]: data.history };
        if (data.settings) toSet.settings = data.settings;
        chrome.storage.local.set(toSet, () => {
          loadSettings();
          renderDashboard();
          showToast(getTranslations(currentLang).importDone);
        });
      };
      reader.readAsText(file);
      importFileInput.value = "";
    });
  }

  // ===== Sites desativados (modo universal) =====
  const currentSiteHostEl = document.getElementById("current-site-host");
  const currentSiteStateEl = document.getElementById("current-site-state");
  const btnToggleSite = document.getElementById("btn-toggle-site");
  const disabledSitesList = document.getElementById("disabled-sites-list");

  function renderSites() {
    const t = getTranslations(currentLang);
    const disabled = disabledSites.includes(currentHost);
    if (currentSiteHostEl) currentSiteHostEl.textContent = currentHost || "—";
    if (currentSiteStateEl) {
      currentSiteStateEl.textContent = currentHost
        ? (disabled ? t.siteStateDisabled : t.siteStateActive)
        : "";
    }
    if (btnToggleSite) {
      btnToggleSite.textContent = disabled ? t.btnEnableSite : t.btnDisableSite;
      btnToggleSite.disabled = !currentHost;
    }
    if (!disabledSitesList) return;
    disabledSitesList.replaceChildren();
    if (!disabledSites.length) {
      const p = document.createElement("p");
      p.className = "data-map-empty";
      p.textContent = t.sitesEmpty;
      disabledSitesList.appendChild(p);
      return;
    }
    for (const host of disabledSites) {
      const item = document.createElement("div");
      item.className = "data-map-item";
      const name = document.createElement("span");
      name.className = "data-map-key";
      name.textContent = host;
      const remove = document.createElement("button");
      remove.className = "btn btn--danger rule-remove";
      remove.textContent = "×";
      remove.title = t.btnRemoveSite;
      remove.addEventListener("click", () => {
        disabledSites = disabledSites.filter((h) => h !== host);
        chrome.storage.local.set({ disabledSites }, () => { renderSites(); renderDashboard(); });
      });
      item.append(name, remove);
      disabledSitesList.appendChild(item);
    }
  }

  function detectCurrentSite() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      try {
        currentHost = tabs[0] && tabs[0].url ? new URL(tabs[0].url).hostname : null;
      } catch {
        currentHost = null;
      }
      renderSites();
    });
  }

  if (btnToggleSite) {
    btnToggleSite.addEventListener("click", () => {
      if (!currentHost) return;
      disabledSites = disabledSites.includes(currentHost)
        ? disabledSites.filter((h) => h !== currentHost)
        : [...disabledSites, currentHost];
      chrome.storage.local.set({ disabledSites }, () => { renderSites(); renderDashboard(); });
    });
  }

  // ===== Tab Navigation =====
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!extensionEnabled && !["config", "help", "map", "dashboard"].includes(btn.dataset.tab)) return;
      tabBtns.forEach((b) => b.classList.remove("tab-btn--active"));
      tabContents.forEach((c) => c.classList.remove("tab-content--active"));
      btn.classList.add("tab-btn--active");
      document
        .getElementById("tab-" + btn.dataset.tab)
        .classList.add("tab-content--active");
    });
  });

  // ===== Power Toggle =====
  function updatePowerUI() {
    const t = getTranslations(currentLang);

    if (extensionEnabled) {
      powerToggle.classList.remove("off");
      statusBadgeActive.classList.remove("inactive");
      statusBadgeActive.classList.add("active");
      const maskText = document.getElementById("masking-status-text");
      if (maskText) maskText.textContent = t.maskingOn || "ACTIVE";
      tabContentArea.classList.remove("disabled");
      btnCopiarEnviar.disabled = !sanitizedTextarea.value;
    } else {
      powerToggle.classList.add("off");
      statusBadgeActive.classList.add("inactive");
      statusBadgeActive.classList.remove("active");
      const maskText = document.getElementById("masking-status-text");
      if (maskText) maskText.textContent = t.maskingOff || "OFF";
      tabContentArea.classList.add("disabled");
      // Dim tabs except config, help and dashboard
      tabBtns.forEach((btn) => {
        if (!["config", "help", "map", "dashboard"].includes(btn.dataset.tab)) {
          btn.style.opacity = "0.35";
        } else {
          btn.style.opacity = "";
        }
      });
    }
  }

  powerToggle.addEventListener("click", () => {
    extensionEnabled = !extensionEnabled;
    chrome.storage.local.set({ extensionEnabled });
    updatePowerUI();
    // Re-run init to reflect current state
    initEnviar();
  });

  // ===== i18n =====
  function applyI18n() {
    const t = getTranslations(currentLang);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (t[key] !== undefined) {
        el.textContent = t[key];
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (t[key]) {
        el.placeholder = t[key];
      }
    });

    if (languageSelect) {
      for (const opt of languageSelect.options) {
        if (t.languageOptions[opt.value]) {
          opt.textContent = t.languageOptions[opt.value];
        }
      }
      languageSelect.value = currentLang;
    }

    renderCustomRules();
  }

  function setLanguage(lang) {
    currentLang = lang;
    chrome.storage.local.set({ uiLanguage: lang });
    applyI18n();
    updatePowerUI();
  }

  languageSelect.addEventListener("change", () => {
    setLanguage(languageSelect.value);
  });

  // ===== Sanitize Logic =====


  // ===== Utils =====
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    
    const toast = document.createElement("div");
    toast.className = "toast";
    
    // Icon
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "var(--accent-success)");
    svg.setAttribute("stroke-width", "3");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    
    const polyline = document.createElementNS(svgNS, "polyline");
    polyline.setAttribute("points", "20 6 9 17 4 12");
    svg.appendChild(polyline);
    
    const span = document.createElement("span");
    span.textContent = message;
    
    toast.appendChild(svg);
    toast.appendChild(span);
    
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2500);
  }

  // Default active categories
  function isSanitized(text) {
    return /\[[A-ZÁÉÍÓÚÃÕÂÊÔÀ_]+_\d+\]/.test(text);
  }
  function getActiveGroups() {
    return {
      identification: toggleIdentification.checked,
      financial: toggleFinancial.checked,
      legal: toggleLegal.checked,
      corporate: toggleCorporate.checked,
      health: toggleHealth.checked,
    };
  }

  function getActiveConfig() {
    return {
      includeInstructions: toggleInstructions ? toggleInstructions.checked : true
    };
  }

  function getSanitizeOptions() {
    return { threshold: detectionThreshold, customRules };
  }

  function getInstruction() {
    const t = getTranslations(currentLang);
    return t.instruction;
  }

  function restoreText(text, map) {
    if (!map) return text;
    let restored = text;
    for (const [key, value] of Object.entries(map)) {
      if (restored.includes(key)) {
        restored = restored.replaceAll(key, value);
      }
    }
    return restored;
  }

  // ===== Manual Paste / Sanitize =====
  let manualMap = {};

  if (btnPasteManual) {
    btnPasteManual.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) return;
        rawTextInput.value = text;
        processManualSanitize(text);
      } catch (err) {
        console.error("Failed to read clipboard:", err);
      }
    });
  }

  rawTextInput &&
    rawTextInput.addEventListener("input", debounce(() => {
      const text = rawTextInput.value.trim();
      processManualSanitize(text);
    }, 400));

  function processManualSanitize(text) {
    const wrapper = document.getElementById("manual-sanitized-wrapper");
    if (wrapper) wrapper.classList.add("scanning");

    setTimeout(() => {
      if (!extensionEnabled || !text) {
        if (manualSanitizedOut) manualSanitizedOut.value = "";
        if (btnCopyManual) btnCopyManual.disabled = true;
        renderDataMap({});
        if (wrapper) wrapper.classList.remove("scanning");
        return;
      }
      const sanitizeResult = LexGuardSanitize.sanitize(text, getActiveGroups(), currentLang, getSanitizeOptions());
      manualMap = sanitizeResult.map;
      if (manualSanitizedOut) manualSanitizedOut.value = sanitizeResult.text;
      if (btnCopyManual) btnCopyManual.disabled = sanitizeResult.count === 0;

      if (sanitizeResult.count > 0) {
        currentMap = sanitizeResult.map;
        renderDataMap(sanitizeResult.map);
        chrome.storage.local.set({ translationMap: sanitizeResult.map });
      }
      if (wrapper) wrapper.classList.remove("scanning");
    }, 500);
  }

  // ===== Init =====
  function initEnviar() {
    chrome.storage.local.get(["rawPrompt", "translationMap"], (result) => {
      const rawText = result.rawPrompt;
      const existingMap = result.translationMap;

      if (existingMap && Object.keys(existingMap).length > 0) {
        currentMap = existingMap;
      }

      if (!rawText) {
        const t = getTranslations(currentLang);
        if (!currentMap || Object.keys(currentMap).length === 0) {
          sanitizedTextarea.value = "";
          sanitizedTextarea.placeholder = t.noRawText;
          btnCopiarEnviar.disabled = true;
          statusCountEl.textContent = "0";
        }
        return;
      }

      // If extension is disabled, show raw text without sanitization
      const sanitizeResult = extensionEnabled
        ? LexGuardSanitize.sanitize(rawText, getActiveGroups(), currentLang, getSanitizeOptions())
        : { text: rawText, map: {}, count: 0 };
      sanitizedTextarea.value = sanitizeResult.text;
      statusCountEl.textContent = String(sanitizeResult.count);

      if (sanitizeResult.count > 0) {
        currentMap = sanitizeResult.map;
        renderDataMap(sanitizeResult.map);
        chrome.storage.local.set(
          {
            translationMap: sanitizeResult.map,
            sanitizedText: sanitizeResult.text,
          },
          () => {
            btnCopiarEnviar.disabled = !extensionEnabled;
          },
        );
      } else {
        // If count is 0, don't immediately clear currentMap if it already has data
        // Only clear if the rawText itself is effectively empty
        if (!rawText.trim()) {
          currentMap = {};
          renderDataMap({});
          chrome.storage.local.set({ translationMap: {} });
        } else if (existingMap && Object.keys(existingMap).length > 0) {
          // Keep existing map if we find nothing new in a non-empty text (likely already sanitized)
          currentMap = existingMap;
          renderDataMap(existingMap);
        } else {
          // O prompt pode ter sido protegido pelo agente dentro da página (Fase 2):
          // nesse caso o mapa vive em lg:map:<hostname>:<pathname> e o popup tem de
          // o usar para o restauro em "Revelar Resposta".
          loadActiveConversationMap();
        }
        btnCopiarEnviar.disabled = !extensionEnabled;
      }
    });
  }

  /**
   * Reconciliação popup ↔ agente na página: lê o mapa da conversa ativa
   * (lg:map:<hostname>:<pathname>) quando o popup não tem mapa próprio.
   */
  function loadActiveConversationMap() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      let key = null;
      try {
        const url = new URL(tabs[0].url);
        key = `lg:map:${url.hostname}:${url.pathname || "/"}`;
      } catch {
        return; // página sem URL (chrome://, etc.)
      }
      chrome.storage.local.get([key], (res) => {
        const entry = res[key];
        if (entry && entry.map && Object.keys(entry.map).length > 0) {
          currentMap = entry.map;
          renderDataMap(currentMap);
          chrome.storage.local.set({ translationMap: currentMap });
          btnCopiarEnviar.disabled = !extensionEnabled;
        }
      });
    });
  }

  // ===== Copy Sanitized (Auto Tab) =====
  btnCopiarEnviar.addEventListener("click", async () => {
    const text = sanitizedTextarea.value;
    if (!text) return;
    try {
      const hasData = currentMap && Object.keys(currentMap).length > 0;
      const config = getActiveConfig();
      const textToCopy = (hasData && config.includeInstructions) ? `${getInstruction()}\n\n${text}` : text;
      
      await navigator.clipboard.writeText(textToCopy);
      const t = getTranslations(currentLang);
      showToast(t.copiedText);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  });

  // ===== Copy Manual =====
  if (btnCopyManual) {
    btnCopyManual.addEventListener("click", async () => {
      const text = manualSanitizedOut.value;
      if (!text) return;
      try {
        const hasData = manualMap && Object.keys(manualMap).length > 0;
        const config = getActiveConfig();
        const textToCopy = (hasData && config.includeInstructions) ? `${getInstruction()}\n\n${text}` : text;
        
        await navigator.clipboard.writeText(textToCopy);
        const t = getTranslations(currentLang);
        showToast(t.copiedText);
      } catch (err) {
        console.error("Failed to copy:", err);
      }
    });
  }

  // ===== Capture Response (Multi-Model) =====
  async function captureAIResponse() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (!tabs[0]) {
          reject('Nenhuma tab ativa encontrada.');
          return;
        }

        const tabUrl = tabs[0].url;
        if (!tabUrl) {
          reject('Não foi possível obter o URL da tab ativa.');
          return;
        }

        // Verificar se é uma plataforma suportada
        const adapters = window.LexGuardAdapters;
        let hostname = null;
        try { hostname = new URL(tabUrl).hostname; } catch {}

        if (!hostname || !adapters || !adapters.isSupportedPlatform(hostname)) {
          const supported = adapters ? adapters.SUPPORTED_HOSTS.join(', ') : 'N/A';
          reject(`Plataforma não suportada. Abra uma das seguintes: ${supported}`);
          return;
        }

        const platformName = adapters.getPlatformName(hostname);

        try {
          // Garantir que o adapters.js está presente na página antes de executar a captura
          await chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['adapters.js']
          });

          const results = await chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            func: (host) => {
              const adp = window.LexGuardAdapters;
              if (!adp) return { error: 'LexGuardAdapters não disponível na página.' };

              const text = adp.captureLastResponse(host);
              if (text) return { text };
              return { error: 'Não foi possível encontrar a resposta da IA na página.' };
            },
            args: [hostname],
          });

          const result = results[0]?.result;
          if (!result) {
            reject(`Não foi possível capturar resposta do ${platformName}.`);
          } else if (result.error) {
            reject(result.error);
          } else {
            resolve(result.text);
          }
        } catch (err) {
          reject(`Erro ao capturar resposta do ${platformName}: ` + err.message);
        }
      });
    });
  }

  // ===== Capture and Translate =====
  btnCapturar.addEventListener("click", async () => {
    if (!extensionEnabled) {
      const t = getTranslations(currentLang);
      traduzidoTextarea.value = t.notActiveError;
      return;
    }
    btnCapturar.disabled = true;
    const t = getTranslations(currentLang);
    const originalCapturar = btnCapturar.textContent;
    
    const span = document.createElement("span");
    span.textContent = t.btnCapturing;
    btnCapturar.replaceChildren(span);

    try {
      const responseText = await captureAIResponse();
      const map = currentMap;

      if (!map || Object.keys(map).length === 0) {
        traduzidoTextarea.value = t.noDataError;
        btnCapturar.textContent = originalCapturar;
        btnCapturar.disabled = false;
        return;
      }

      const restoredText = restoreText(responseText, map);
      traduzidoTextarea.value = restoredText;
      btnCopiarReceber.disabled = !restoredText;
    } catch (err) {
      traduzidoTextarea.value = "Error: " + err;
      console.error("[LexGuard Popup] Erro ao capturar:", err);
    } finally {
      btnCapturar.disabled = false;
      btnCapturar.textContent = originalCapturar;
    }
  });

  // ===== Copy Restored =====
  btnCopiarReceber.addEventListener("click", async () => {
    const text = traduzidoTextarea.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const t = getTranslations(currentLang);
      const original = btnCopiarReceber.innerHTML;
      btnCopiarReceber.dataset.original = original;
      btnCopiarReceber.textContent = t.copiedText;
      setTimeout(() => {
        btnCopiarReceber.textContent = btnCopiarReceber.dataset.original;
      }, 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  });

  // ===== Settings =====
  function saveSettings() {
    chrome.storage.local.set({
      settings: {
        identification: toggleIdentification.checked,
        financial: toggleFinancial.checked,
        legal: toggleLegal.checked,
        corporate: toggleCorporate.checked,
        health: toggleHealth.checked,
        detectionThreshold,
      },
    });
  }

  function onSettingChange() {
    if (detectionThresholdSelect) detectionThreshold = detectionThresholdSelect.value;
    saveSettings();
    const includeInstructionsVal = toggleInstructions ? toggleInstructions.checked : true;
    chrome.storage.local.set({ includeInstructions: includeInstructionsVal }, () => {
      initEnviar();
      if (rawTextInput && rawTextInput.value) processManualSanitize(rawTextInput.value);
    });
  }

  const settingInputs = [
    toggleIdentification, toggleFinancial, toggleLegal,
    toggleCorporate, toggleHealth, toggleInstructions, detectionThresholdSelect,
  ];
  settingInputs.forEach((el) => {
    if (el) el.addEventListener("change", onSettingChange);
  });

  // ===== Custom Rules UI =====
  const RULE_ERROR_KEYS = { empty: "ruleEmpty", tooLong: "ruleTooLong", invalid: "ruleInvalid" };

  function persistCustomRules() {
    renderCustomRules();
    chrome.storage.local.set({ customRules }, () => {
      initEnviar();
      if (rawTextInput && rawTextInput.value) processManualSanitize(rawTextInput.value);
    });
  }

  function renderCustomRules() {
    if (!customRulesList) return;
    const t = getTranslations(currentLang);
    customRulesList.replaceChildren();
    if (!customRules.length) {
      const empty = document.createElement("p");
      empty.className = "data-map-empty";
      empty.textContent = t.customRulesEmpty;
      customRulesList.appendChild(empty);
      return;
    }
    customRules.forEach((rule) => {
      const item = document.createElement("div");
      item.className = "data-map-item";
      const name = document.createElement("span");
      name.className = "data-map-key";
      name.textContent = rule.name;
      const regex = document.createElement("span");
      regex.className = "data-map-value";
      regex.textContent = rule.regex;
      const remove = document.createElement("button");
      remove.className = "btn btn--danger rule-remove";
      remove.textContent = "×";
      remove.title = t.btnRemoveRule;
      remove.addEventListener("click", () => {
        customRules = customRules.filter((r) => r.id !== rule.id);
        persistCustomRules();
      });
      item.append(name, regex, remove);
      customRulesList.appendChild(item);
    });
  }

  function runRuleTest() {
    if (!customRuleTestResult) return;
    const t = getTranslations(currentLang);
    const regex = customRuleRegexInput ? customRuleRegexInput.value : "";
    const error = LexGuardSanitize.validateCustomRule(regex);
    if (error) {
      customRuleTestResult.textContent = t[RULE_ERROR_KEYS[error]] || t.ruleInvalid;
      return;
    }
    const text = customRuleTestInput ? customRuleTestInput.value : "";
    const result = LexGuardSanitize.sanitize(text, null, null, {
      threshold: "low",
      customRules: [{ id: "test", name: "", regex, category: "DATA", enabled: true }],
    });
    customRuleTestResult.textContent = result.text;
  }

  if (btnAddCustomRule) {
    btnAddCustomRule.addEventListener("click", () => {
      const t = getTranslations(currentLang);
      const regex = customRuleRegexInput ? customRuleRegexInput.value : "";
      const error = LexGuardSanitize.validateCustomRule(regex);
      if (error) {
        showToast(t[RULE_ERROR_KEYS[error]] || t.ruleInvalid);
        return;
      }
      customRules.push({
        id: String(Date.now()),
        name: (customRuleNameInput && customRuleNameInput.value.trim()) || regex,
        regex,
        category: (customRuleCategorySelect && customRuleCategorySelect.value) || "DATA",
        enabled: true,
      });
      if (customRuleNameInput) customRuleNameInput.value = "";
      if (customRuleRegexInput) customRuleRegexInput.value = "";
      persistCustomRules();
    });
  }

  [customRuleTestInput, customRuleRegexInput].forEach((el) => {
    if (el) el.addEventListener("input", debounce(runRuleTest, 200));
  });

  // ===== Clear Data =====
  btnClearData.addEventListener("click", () => {
    currentMap = {};
    chrome.storage.local.clear(() => {
      sanitizedTextarea.value = "";
      traduzidoTextarea.value = "";
      statusCountEl.textContent = "0";
      renderDataMap({});
      btnCopiarEnviar.disabled = true;
      btnCopiarReceber.disabled = true;
    });
  });

  // ===== Render Data Map =====
  function renderDataMap(map) {
    const t = getTranslations(currentLang);
    if (!dataMapList) return;
    
    dataMapList.replaceChildren(); // Clear existing content
    
    if (!map || Object.keys(map).length === 0) {
      const p = document.createElement("p");
      p.className = "data-map-empty";
      p.textContent = t.mapEmpty;
      dataMapList.appendChild(p);
      return;
    }

    for (const [key, value] of Object.entries(map)) {
      const item = document.createElement("div");
      item.className = "data-map-item";
      
      const keySpan = document.createElement("span");
      keySpan.className = "data-map-key";
      keySpan.textContent = key;
      
      const valSpan = document.createElement("span");
      valSpan.className = "data-map-value";
      valSpan.textContent = value;
      
      item.appendChild(keySpan);
      item.appendChild(valSpan);
      dataMapList.appendChild(item);
    }
  }

  // ===== Load Settings =====
  function loadSettings() {
    chrome.storage.local.get(
      ["settings", "uiLanguage", "extensionEnabled", "includeInstructions", "customRules", "disabledSites"],
      (result) => {
        if (Array.isArray(result.disabledSites)) disabledSites = result.disabledSites.filter((s) => typeof s === "string");
        if (result.settings) {
          if (toggleIdentification) toggleIdentification.checked = !!result.settings.identification;
          if (toggleFinancial) toggleFinancial.checked = !!result.settings.financial;
          if (toggleLegal) toggleLegal.checked = !!result.settings.legal;
          if (toggleCorporate) toggleCorporate.checked = !!result.settings.corporate;
          if (toggleHealth) toggleHealth.checked = !!result.settings.health;
          detectionThreshold = ["low", "medium", "high"].includes(result.settings.detectionThreshold)
            ? result.settings.detectionThreshold
            : "low";
          if (detectionThresholdSelect) detectionThresholdSelect.value = detectionThreshold;
        }

        if (result.includeInstructions !== undefined && toggleInstructions) {
          toggleInstructions.checked = result.includeInstructions;
        }
        if (Array.isArray(result.customRules)) customRules = result.customRules;
        if (result.uiLanguage) currentLang = result.uiLanguage;
        if (result.extensionEnabled !== undefined) extensionEnabled = result.extensionEnabled;

        applyI18n();
        updatePowerUI();
        renderSites();
        detectCurrentSite();
        renderDashboard();
        initEnviar();
      },
    );
  }

  // ===== Upload Logic =====
  const fileInput = document.getElementById("file-input");
  const dropZone = document.getElementById("drop-zone");
  const uploadSanitizedOut = document.getElementById("upload-sanitized-out");
  const uploadLegendContainer = document.getElementById("legend-container");
  const btnCopyUpload = document.getElementById("btn-copy-upload");
  const btnDownloadUpload = document.getElementById("btn-download-upload");

  let uploadMap = {}; // Para guardar o mapa do ficheiro carregado

  if (dropZone) {
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
    });
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      const file = e.dataTransfer.files[0];
      if (file) handleFileUpload(file);
    });
    dropZone.addEventListener("click", () => {
      if (fileInput) fileInput.click();
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) handleFileUpload(file);
    });
  }

  function handleFileUpload(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!["txt", "json", "csv"].includes(ext)) {
      alert("Formato não suportado. Utilize .txt, .json ou .csv");
      return;
    }
    const reader = new FileReader();
    reader.onload = async function (e) {
      const content = e.target.result;
      const sanitizeResult = LexGuardSanitize.sanitize(content, getActiveGroups(), currentLang, getSanitizeOptions());
      
      const groupLabels = {
        identification: "Identificação",
        financial: "Financeira",
        legal: "Legal",
        corporate: "Corporate",
        health: "Saúde",
      };
      
      const legendEntries = [];
      for (const [placeholder, original] of Object.entries(sanitizeResult.map)) {
        let category = "Outro";
        for (const pattern of LexGuardSanitize.ALL_PATTERNS) {
          if (pattern.regex && pattern.regex.test(original)) {
            category = groupLabels[pattern.group] || "Outro";
            break;
          }
        }
        legendEntries.push(`${placeholder}: ${category}`);
      }
      
      if (uploadLegendContainer) {
        uploadLegendContainer.replaceChildren(); // Clear existing
        legendEntries.forEach(entry => {
          const parts = entry.split(":");
          const item = document.createElement("div");
          item.className = "legend-item";
          
          const keySpan = document.createElement("span");
          keySpan.className = "legend-key";
          keySpan.textContent = parts[0];
          
          const valSpan = document.createElement("span");
          valSpan.className = "legend-value";
          valSpan.textContent = parts[1].trim();
          
          item.appendChild(keySpan);
          item.append(document.createTextNode(": "));
          item.appendChild(valSpan);
          uploadLegendContainer.appendChild(item);
        });
      }
      
      if (uploadSanitizedOut) uploadSanitizedOut.value = sanitizeResult.text;
      uploadMap = sanitizeResult.map; // Guardar para o botão de cópia
      currentMap = sanitizeResult.map; // Atualizar global para o tab Map

      if (btnCopyUpload) btnCopyUpload.disabled = sanitizeResult.count === 0;
      if (btnDownloadUpload) btnDownloadUpload.disabled = sanitizeResult.count === 0;
      
      renderDataMap(sanitizeResult.map);
    };
    reader.readAsText(file);
  }

  if (btnCopyUpload) {
    btnCopyUpload.addEventListener("click", async () => {
      const text = uploadSanitizedOut.value;
      if (!text) return;
      try {
        const hasData = uploadMap && Object.keys(uploadMap).length > 0;
        const config = getActiveConfig();
        const textToCopy = (hasData && config.includeInstructions) ? `${getInstruction()}\n\n${text}` : text;
        
        await navigator.clipboard.writeText(textToCopy);
        const t = getTranslations(currentLang);
        showToast(t.copiedText);
      } catch (err) {
        console.error("Failed to copy:", err);
      }
    });
  }

  if (btnDownloadUpload) {
    btnDownloadUpload.addEventListener("click", () => {
      const text = uploadSanitizedOut.value;
      if (!text) return;
      
      const hasData = uploadMap && Object.keys(uploadMap).length > 0;
      const config = getActiveConfig();
      const fileContent = (hasData && config.includeInstructions) ? `${getInstruction()}\n\n${text}` : text;
      
      const blob = new Blob([fileContent], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sanitized.txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  // ===== Init =====
  loadSettings();
})();
