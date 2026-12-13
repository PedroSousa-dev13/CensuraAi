// LexGuard - Popup Logic

(function () {
  'use strict';

  // ===== DOM Elements =====
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const rawTextInput = document.getElementById('raw-texto-input');
  const btnPasteManual = document.getElementById('btn-paste-manual');
  const btnCopyManual = document.getElementById('btn-copy-manual');
  const sanitizedTextarea = document.getElementById('sanitized-texto');
  const manualSanitizedOut = document.getElementById('manual-sanitized-out');
  const statusCountEl = document.getElementById('status-count');
  const btnCopiarEnviar = document.getElementById('btn-copiar-enviar');
  const btnCapturar = document.getElementById('btn-capturar');
  const traduzidoTextarea = document.getElementById('traduzido-texto');
  const btnCopiarReceber = document.getElementById('btn-copiar-receber');
  const toggleIdentification = document.getElementById('toggle-identification');
  const toggleFinancial = document.getElementById('toggle-financial');
  const toggleLegal = document.getElementById('toggle-legal');
  const toggleCorporate = document.getElementById('toggle-corporate');
  const toggleHealth = document.getElementById('toggle-health');
  const dataMapList = document.getElementById('data-map-list');
  const btnClearData = document.getElementById('btn-clear-data');
  const languageSelect = document.getElementById('language-select');
  const powerToggle = document.getElementById('power-toggle');
  const statusBadgeActive = document.getElementById('status-badge-active');
  const appContainer = document.getElementById('app-container');
  const tabContentArea = document.getElementById('tab-content-area');

  // ===== State =====
  let currentMap = {};
  let currentLang = 'pt';
  let extensionEnabled = true;

  // ===== Tab Navigation =====
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (!extensionEnabled && btn.dataset.tab !== 'config') return;
      tabBtns.forEach(b => b.classList.remove('tab-btn--active'));
      tabContents.forEach(c => c.classList.remove('tab-content--active'));
      btn.classList.add('tab-btn--active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('tab-content--active');
    });
  });

  // ===== Power Toggle =====
  function updatePowerUI() {
    const t = getTranslations(currentLang);

    if (extensionEnabled) {
      powerToggle.classList.remove('off');
      statusBadgeActive.classList.remove('inactive');
      statusBadgeActive.classList.add('active');
      const maskText = document.getElementById('masking-status-text');
      if (maskText) maskText.textContent = t.maskingOn || 'ACTIVE';
      tabContentArea.classList.remove('disabled');
      btnCopiarEnviar.disabled = !sanitizedTextarea.value;
    } else {
      powerToggle.classList.add('off');
      statusBadgeActive.classList.add('inactive');
      statusBadgeActive.classList.remove('active');
      const maskText = document.getElementById('masking-status-text');
      if (maskText) maskText.textContent = t.maskingOff || 'OFF';
      tabContentArea.classList.add('disabled');
      // Dim tabs except config and help
      tabBtns.forEach(btn => {
        if (btn.dataset.tab !== 'config' && btn.dataset.tab !== 'help') {
          btn.style.opacity = '0.35';
        } else {
          btn.style.opacity = '';
        }
      });
    }
  }

  powerToggle.addEventListener('click', () => {
    extensionEnabled = !extensionEnabled;
    chrome.storage.local.set({ extensionEnabled });
    updatePowerUI();
    // Re-run init to reflect current state
    initEnviar();
  });

  // ===== i18n =====
  function applyI18n() {
    const t = getTranslations(currentLang);

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (t[key] !== undefined) {
        el.textContent = t[key];
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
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
  }

  function setLanguage(lang) {
    currentLang = lang;
    chrome.storage.local.set({ uiLanguage: lang });
    applyI18n();
    updatePowerUI();
  }

  languageSelect.addEventListener('change', () => {
    setLanguage(languageSelect.value);
  });

  // ===== Sanitize Logic =====

  // ===== Pattern Groups =====
  // Each group maps to a toggle in settings.
  const PATTERN_GROUPS = {
    // --- Identification (PII) ---
    identification: [
      // Names (proper nouns after contextual keywords)
      { regex: /(?:[Mm]eu\s+nome\s+\u00e9|[Ss]ou\s+(?:a|[o]))\s+[A-Z\u00C1\u00C9\u00CD\u00D3\u00DA\u00C3\u00D5\u00C2\u00CA\u00D4\u00C0][a-zA-Z\u00C0-\u024F]+(?:\s+[a-zA-Z\u00C0-\u024F]+){1,2}/g, type: 'NAME_CONTEXT', group: 'identification' },
      { regex: /(?:Nome|Nacionalidade|Naturalidade|Solteir[oa]|Estado Civil)\s*[:\.]\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,3}/g, type: 'NAME_CONTEXT', group: 'identification' },
      { regex: /(?:Réu|Autor(?:a)?|Testemunha|Impetrante|Impetrado|Executante|Executado)\s*:\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,4}/g, type: 'LEGAL_PARTY', group: 'identification' },
      // International phones with + prefix
      { regex: /\+\d{1,3}[\s.-]\d{2,4}[\s.-]\d{3,5}(?:[\s.-]\d{2,4}){0,2}/g, type: 'PHONE_INTL', group: 'identification' },
      // Company names after entity context keyword
      { regex: /(?:empresa|companhia|sociedade|firma)\s+(?:a\s+|o\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+)*\s+(?:Ltda|S\.?A\.?|Inc|Corporation|LLC|Companhia|EIRELI)\b/g, type: 'COMPANY_CTX', group: 'corporate' },
      // Company names with explicit entity suffixes (keyword-based: Empresa X S.A.)
      { regex: /(?:Empresa|Companhia|Sociedade|Firma|Neg[oó]cio)\s+[:\.]?\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+)+\s*(?:Ltda|S\.?A\.?|L\.?tda\.?|Inc|Corp|Corporation|LLC|Co\.?|EIRELI|ME|EPP|Pte|Pty|Companhia|SARL|Sociedad|S\.\s*de\s+R\.?L)\b/g, type: 'COMPANY_CTX_KW', group: 'corporate' },
      // Full names after role keyword (PT + EN) — connectors: da, de, van, von, dos, Mc
      { regex: /(?:[Cc]liente|[Rr]epresentante|[Pp]aciente|[Dd]emandante|[Cc]laimant|[Bb]orrower|[Ee]xecutor)\s+(?:[Aa]\s+|[Oo]\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+(?:[Dd][oa]s?|[Dd]e|[Vv]an|[Vv]on|[Dd]os|[Mm]c[A-Z])?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+){1,2}/g, type: 'ROLE_NAME', group: 'identification' },
      // Names referenced again later (article + name + action verb)
      { regex: /\b(?:que\s+a|que\s+o|e\s+a\s|e\s+o\s)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,3}\s+(?:tamb[ée]m\s+|j[áa]\s+)?(?:mencionou|afirmou|declarou|disse|pediu|tentou|reclamou|informou|requereu|solicitou)/gi, type: 'NAME_ACTION', group: 'identification' },
      // English name patterns with colon/period context
      { regex: /(?:Name|Full\s+name|Applicant|Patient|Claimant|Client|Representative)\s*[:\.]\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,3}/g, type: 'NAME_EN', group: 'identification' },
      // Names after signature context
      { regex: /(?:Assinado|[Aa]ssinatura|[Cc]umprimentos|Atenciosamente)\s*:\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,5}/g, type: 'SIGNATURE', group: 'identification' },
      // Emails
      { regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, type: 'EMAIL', group: 'identification' },
      // Phones (BR international) — require parens OR country code prefix
      { regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{2}\)[\s-]?\d{4,5}[\s-]?\d{4}\b/g, type: 'PHONE', group: 'identification' },

      // === Documents ===
      // Brazil CPF
      { regex: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, type: 'CPF_BR', group: 'identification' },
      // Brazilian ID cards (RG)
      { regex: /(?:RG|Identidade)\s*[:\.]?\s*\d{2,3}\.\d{3}\.\d{3}-?\d{1}/g, type: 'RG_BR', group: 'identification' },
      // Driver's License (CNH BR)
      { regex: /(?:CNH|Habilitação)\s*[:\.]?\s*\d{11}/g, type: 'CNH_BR', group: 'identification' },
      // Passport patterns
      { regex: /(?:Passaporte|Passport)\s*[:\.]?\s*[A-Z]{1,2}\d{5,8}/g, type: 'PASSPORT', group: 'identification' },
      // Standalone passport codes (letter + digits without keyword)
      { regex: /\b[ABCDEFGHIJKLMNOPRSTUVWXY]{2,3}\d{5,9}\b/g, type: 'PASSPORT_STAND', group: 'identification' },
      // Voter ID (Título BR) — only when preceded by context keyword
      { regex: /(?:T[ií]tulo\s+Eleitoral|T[\u00ED\u00E9]tulo)\s*[:\.]?\s*\d{4}\s\d{4}\s\d{4}/gi, type: 'TITULO_BR', group: 'identification' },

      // Portugal NIF
      { regex: /(?:NIF|Contribuinte)\s*[:\.]?\s*\d{9}\b/g, type: 'NIF_PT', group: 'identification' },
      // Portugal CC
      { regex: /(?:CC|Cartão\s+de\s+Cidadão)\s*[º°.]?\s*[:\.]?\s*\d{4}\s*\d{4}\s*\d{4}\s*[A-Z]\d{2}/g, type: 'CC_PT_NEW', group: 'identification' },

      // Spain DNI/NIE
      { regex: /\b[0-9XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]\b/gi, type: 'DNI_NIE_ES', group: 'identification' },

      // France SS
      { regex: /\b\d\s?\d{2}[.\s-]?\d{2}[.\s-]?\d{2}[.\s-]?\d{3}[.\s-]?\d{3}\b/g, type: 'SS_FR', group: 'identification' },

      // Italy Codice Fiscale
      { regex: /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/gi, type: 'CODICE_FISCALE_IT', group: 'identification' },

      // USA SSN
      { regex: /\b\d{3}-\d{2}-\d{4}\b/g, type: 'SSN_US', group: 'identification' },

      // UK NINO
      { regex: /\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{6}\s?[A-D]\b/gi, type: 'NINO_UK', group: 'identification' },

      // Dates
      { regex: /\b(0[1-9]|[12]\d|3[01])[\/\.-](0[1-9]|1[0-2])[\/\.-](19|20)\d{2}\b/g, type: 'DATE', group: 'identification' },

      // === Location ===
      // Addresses
      { regex: /(?:Rua|Avenida|Av\s?\.|Travessa|Largo|Praça|Estrada|Rodovia|Bairro|Calle|Avinguda|Avda\.|Strasse|Via|Piazza|Rue|Boulevard|Allée|Place|Voie|Street|Avenue|Road|Blvd)\s+[^,\n]{3,50}/gi, type: 'ADDRESS', group: 'identification' },
      // CEP (BR postal code)
      { regex: /\b\d{5}-?\d{3}\b/g, type: 'CEP', group: 'identification' },
      // GPS coordinates
      { regex: /-?\d{1,3}\.\d{4,6}[,°]\s*-?\d{1,3}\.\d{4,6}/g, type: 'GPS', group: 'identification' },
    ],

    // --- Financial ---
    financial: [
      // IBAN (before credit card — IBAN contains 16-digit-like sequences)
      { regex: /\b[A-Z]{2}\d{2}([.\s-]?\d{4}){3,6}([.\s-]?\d{1,4})?\b/g, type: 'IBAN', group: 'financial' },
      // Credit Card numbers
      { regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, type: 'CREDIT_CARD', group: 'financial' },
      // CVV context
      { regex: /(?:CVV|CVC|Código(?:\s+de)?\s+[Ss]egurança)\s*[:\.]?\s*\d{3,4}/g, type: 'CVV', group: 'financial' },
      // SWIFT/BIC
      { regex: /(?:SWIFT|BIC|Código\s+BIC)\s*[:\.]?\s*\b[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?\b/g, type: 'SWIFT', group: 'financial' },
      // Bank account context
      { regex: /(?:Ag[êe]ncia|Conta\s+(?:Corrente)?|Banco)\s*[:\.]?\s*[\d./-]{4,15}/g, type: 'BANK_ACCOUNT', group: 'financial' },
      // Money amounts
      { regex: /(?:R\$|€|£|USD)\s*[\d.,]+/g, type: 'MONEY', group: 'financial' },
      // USD and other dollar currencies standalone
      { regex: /(?:\$|AUD|CAD|NZD|SGD)\s*[\d,]+\.?\d*/g, type: 'MONEY_USD', group: 'financial' },

      // Companies
      // Brazil CNPJ
      { regex: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, type: 'CNPJ_FMT', group: 'financial' },
      { regex: /(?:CNPJ)\s*[:\.]?\s*\d{14}/g, type: 'CNPJ_CTX', group: 'financial' },
      // Portugal NIF (corporate)
      { regex: /(?:NIF\s+(?:empresa|sociedade|firma))\s*[:\.]?\s*\d{9}/gi, type: 'NIF_CORP', group: 'financial' },
    ],

    // --- Legal ---
    legal: [
      // CNJ process number (BR standard: NNNNNNN-DD.AAAA.J.TR.OOOO)
      { regex: /\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/g, type: 'PROCESSO_CNJ', group: 'legal' },
      // Alternative CNJ format
      { regex: /(?:Processo|Proc)\s*[nº°.o.]?\s*\d{7}-\d{2}[\d./]*/g, type: 'PROCESSO_REF', group: 'legal' },
      // Court names (BR)
      { regex: /(?:\d{1,2}(?:ª)?\s*(?:Vara|Juizado|Trt|Tst|Stj|Stf|Tribunal|Comarca|Foro))/gi, type: 'COURT_NAME', group: 'legal' },
    ],

    // --- Corporate ---
    corporate: [
      // API keys
      { regex: /\bsk-[a-zA-Z0-9-]{20,}\b/g, type: 'API_KEY_OPENAI', group: 'corporate' },
      { regex: /\bghp_[a-zA-Z0-9]{36,}\b/g, type: 'API_KEY_GITHUB', group: 'corporate' },
      { regex: /\bAIza[a-zA-Z0-9_-]{20,}\b/g, type: 'API_KEY_GOOGLE', group: 'corporate' },
      { regex: /(?:API\s*Key|Token|Secret|Bearer)\s*[:=]\s*[\w-]{16,}/gi, type: 'CREDENTIAL', group: 'corporate' },
      { regex: /(?:Senha|Password|Chave)\s*[:=]\s*\S{4,}/gi, type: 'PASSWORD', group: 'corporate' },
      // Project codenames
      { regex: /(?:Projeto|Project|Codinome|Codename|Intern[oó])\s*[:\.]\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+)?/g, type: 'PROJECT_NAME', group: 'corporate' },
      // Standalone ALL-CAPS project names (e.g. PROJECT X, OPERAÇÃO ALPHA)
      { regex: /\b(?:PROJECT|PROJETO|OPERA[TÇ])\s+[A-Z][A-Z0-9]*[A-Z0-9\-]+\b/g, type: 'PROJECT_STAND', group: 'corporate' },
    ],

    // --- Health ---
    health: [
      // CID/CIE codes — must have context prefix
      { regex: /(?:CID|CIE)[\s-]?10[\s:.]*[A-Z]\d{2}(?:\.\d+)?/gi, type: 'CID_CODE', group: 'health' },
      // Diagnóstico code context
      { regex: /(?:Diagn[oó]stico|Doen[cç]a)\s*[:\.]\s*[A-Z]\d{2}(?:\.\d+)?/gi, type: 'CID_CTX', group: 'health' },
      // Medications
      { regex: /(?:Medicamento|Dipirona|Omeprazol|Losartan|Metformina|Amoxicilina|Azitromicina|Ibuprofeno|Paracetamol|Loratadina|Prednisona)\b/gi, type: 'MEDICATION', group: 'health' },
      // Medical exams
      { regex: /(?:Hemograma|Ressonância|Tomografia|Eletrocardiograma|Ecocardiograma|Raio\s+X|Ultrassonografia|Endoscopia)\b/gi, type: 'EXAM', group: 'health' },
    ],
  };

  // Flattened list for sequential processing
  const ALL_PATTERNS = Object.values(PATTERN_GROUPS).flat();

  // Default active categories
  function getActiveGroups() {
    return {
      identification: toggleIdentification.checked,
      financial: toggleFinancial.checked,
      legal: toggleLegal.checked,
      corporate: toggleCorporate.checked,
      health: toggleHealth.checked,
    };
  }

  function sanitize(text) {
    const map = {};
    let counter = 0;
    const cleanText = text;
    const groups = getActiveGroups();
    const prefix = getTranslations(currentLang).placeholderPrefix;

    const matches = [];
    for (const { regex, type, group } of ALL_PATTERNS) {
      if (!groups[group]) continue;
      try {
        const flags = regex.flags.includes('g') ? regex.flags : regex.flags + 'g';
        const re = new RegExp(regex.source, flags);
        let m;
        while ((m = re.exec(cleanText)) !== null) {
          matches.push({
            index: m.index,
            end: m.index + m[0].length,
            match: m[0],
            type,
          });
        }
      } catch (e) {
        console.warn('[LexGuard] Regex error for', type, e);
      }
    }

    matches.sort((a, b) => a.index - b.index || b.match.length - a.match.length);

    const filtered = [];
    let lastEnd = -1;
    for (const m of matches) {
      if (m.index >= lastEnd) {
        filtered.push(m);
        lastEnd = m.end;
      }
    }

    let result = '';
    let prevEnd = 0;
    for (const m of filtered) {
      counter++;
      const placeholder = `[${prefix}_${counter}]`;
      map[placeholder] = m.match;
      result += cleanText.slice(prevEnd, m.index) + placeholder;
      prevEnd = m.end;
    }
    result += cleanText.slice(prevEnd);

    return { text: result, map, count: counter };
  }

  function isValidCPF(cpf) {
    if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += parseInt(cpf[i], 10) * (10 - i);
    let rest = (sum * 10) % 11;
    if (rest === 10) rest = 0;
    if (rest !== parseInt(cpf[9], 10)) return false;
    sum = 0;
    for (let i = 0; i < 10; i++) sum += parseInt(cpf[i], 10) * (11 - i);
    rest = (sum * 10) % 11;
    if (rest === 10) rest = 0;
    return rest === parseInt(cpf[10], 10);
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
    btnPasteManual.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) return;
        rawTextInput.value = text;
        processManualSanitize(text);
      } catch (err) {
        console.error('Failed to read clipboard:', err);
      }
    });
  }

  rawTextInput && rawTextInput.addEventListener('change', () => {
    const text = rawTextInput.value.trim();
    if (text) processManualSanitize(text);
  });

  function processManualSanitize(text) {
    if (!extensionEnabled || !text) return;
    const sanitizeResult = sanitize(text);
    manualMap = sanitizeResult.map;
    if (manualSanitizedOut) manualSanitizedOut.value = sanitizeResult.text;
    if (btnCopyManual) btnCopyManual.disabled = sanitizeResult.count === 0;

    if (sanitizeResult.count > 0) {
      currentMap = sanitizeResult.map;
      renderDataMap(sanitizeResult.map);
      chrome.storage.local.set({ translationMap: sanitizeResult.map });
    }
  }

  // ===== Init =====
  function initEnviar() {
    chrome.storage.local.get(['rawPrompt', 'translationMap'], (result) => {
      const rawText = result.rawPrompt;
      const existingMap = result.translationMap;

      if (existingMap && Object.keys(existingMap).length > 0) {
        currentMap = existingMap;
      }

      if (!rawText) {
        const t = getTranslations(currentLang);
        if (!currentMap || Object.keys(currentMap).length === 0) {
          sanitizedTextarea.value = '';
          sanitizedTextarea.placeholder = t.noRawText;
          btnCopiarEnviar.disabled = true;
          statusCountEl.textContent = '0';
        }
        return;
      }

      // If extension is disabled, show raw text without sanitization
      const sanitizeResult = extensionEnabled ? sanitize(rawText) : { text: rawText, map: {}, count: 0 };
      sanitizedTextarea.value = sanitizeResult.text;
      statusCountEl.textContent = String(sanitizeResult.count);

      if (sanitizeResult.count > 0) {
        currentMap = sanitizeResult.map;
        renderDataMap(sanitizeResult.map);
        chrome.storage.local.set(
          { translationMap: sanitizeResult.map, sanitizedText: sanitizeResult.text },
          () => {
            btnCopiarEnviar.disabled = !extensionEnabled;
          }
        );
      } else {
        currentMap = {};
        btnCopiarEnviar.disabled = !extensionEnabled;
        renderDataMap({});
      }
    });
  }

  // ===== Copy Sanitized =====
  btnCopiarEnviar.addEventListener('click', async () => {
    const text = sanitizedTextarea.value;
    if (!text) return;
    try {
      const textToCopy = currentMap && Object.keys(currentMap).length > 0
        ? `${getInstruction()}\n\n${text}`
        : text;
      await navigator.clipboard.writeText(textToCopy);
      const t = getTranslations(currentLang);
      const original = btnCopiarEnviar.textContent;
      btnCopiarEnviar.dataset.original = original;
      btnCopiarEnviar.textContent = t.copiedText;
      setTimeout(() => { btnCopiarEnviar.textContent = btnCopiarEnviar.dataset.original; }, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  });

  // ===== Copy Manual =====
  if (btnCopyManual) {
    btnCopyManual.addEventListener('click', async () => {
      const text = manualSanitizedOut.value;
      if (!text) return;
      try {
        const textToCopy = manualMap && Object.keys(manualMap).length > 0
          ? `${getInstruction()}\n\n${text}`
          : text;
        await navigator.clipboard.writeText(textToCopy);
        const t = getTranslations(currentLang);
        const original = btnCopyManual.textContent;
        btnCopyManual.dataset.original = original;
        btnCopyManual.textContent = t.copiedText;
        setTimeout(() => { btnCopyManual.textContent = btnCopyManual.dataset.original; }, 2000);
      } catch (err) {
        console.error('Failed to copy:', err);
      }
    });
  }

  // ===== Capture Response =====
  async function captureChatGPTResponse() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (!tabs[0]) {
          reject('Nenhuma tab ativa encontrada.');
          return;
        }
        const tabUrl = tabs[0].url;
        if (!tabUrl || !(tabUrl.includes('chatgpt.com') || tabUrl.includes('chat.openai.com'))) {
          reject('Navegue ate o ChatGPT antes de capturar a resposta.');
          return;
        }
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            func: () => {
              const el = document.querySelector('.prose .overflow-hidden:last-child');
              if (el && el.textContent && el.textContent.trim().length > 10) {
                return { text: el.textContent.trim() };
              }
              const msgs = document.querySelectorAll('[data-message-id]');
              if (msgs.length > 0) {
                const last = msgs[msgs.length - 1];
                const t = (last.textContent || last.innerText || '').trim();
                if (t) return { text: t };
              }
              const main = document.querySelector('main');
              if (main) {
                const text = (main.textContent || main.innerText || '').trim();
                if (text) return { text };
              }
              return { error: 'Nao foi possivel encontrar respostas no ChatGPT.' };
            }
          });
          const result = results[0].result;
          if (result.error) reject(result.error);
          else resolve(result.text);
        } catch (err) {
          reject('Erro ao capturar resposta: ' + err.message);
        }
      });
    });
  }

  // ===== Capture and Translate =====
  btnCapturar.addEventListener('click', async () => {
    if (!extensionEnabled) {
      const t = getTranslations(currentLang);
      traduzidoTextarea.value = t.notActiveError;
      return;
    }
    btnCapturar.disabled = true;
    const t = getTranslations(currentLang);
    const originalCapturar = btnCapturar.textContent;
    btnCapturar.textContent = t.btnCapturing;

    try {
      const responseText = await captureChatGPTResponse();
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
      traduzidoTextarea.value = 'Error: ' + err;
      console.error('[LexGuard Popup] Erro ao capturar:', err);
    } finally {
      btnCapturar.disabled = false;
      btnCapturar.textContent = originalCapturar;
    }
  });

  // ===== Copy Restored =====
  btnCopiarReceber.addEventListener('click', async () => {
    const text = traduzidoTextarea.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const t = getTranslations(currentLang);
      const original = btnCopiarReceber.textContent;
      btnCopiarReceber.dataset.original = original;
      btnCopiarReceber.textContent = t.copiedText;
      setTimeout(() => { btnCopiarReceber.textContent = btnCopiarReceber.dataset.original; }, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  });

  // ===== Settings Toggles =====
  function saveSettings() {
    chrome.storage.local.set({
      settings: {
        identification: toggleIdentification.checked,
        financial: toggleFinancial.checked,
        legal: toggleLegal.checked,
        corporate: toggleCorporate.checked,
        health: toggleHealth.checked
      }
    });
  }

  [toggleIdentification, toggleFinancial, toggleLegal, toggleCorporate, toggleHealth].forEach(toggle => {
    if (toggle) {
      toggle.addEventListener('change', saveSettings);
    }
  });

  // ===== Clear Data =====
  btnClearData.addEventListener('click', () => {
    currentMap = {};
    chrome.storage.local.clear(() => {
      sanitizedTextarea.value = '';
      traduzidoTextarea.value = '';
      statusCountEl.textContent = '0';
      renderDataMap({});
      btnCopiarEnviar.disabled = true;
      btnCopiarReceber.disabled = true;
    });
  });

  // ===== Render Data Map =====
  function renderDataMap(map) {
    const t = getTranslations(currentLang);
    dataMapList.textContent = '';
    if (!map || Object.keys(map).length === 0) {
      const p = document.createElement('p');
      p.className = 'data-map-empty';
      p.textContent = t.mapEmpty;
      dataMapList.appendChild(p);
      return;
    }
    for (const [key, value] of Object.entries(map)) {
      const item = document.createElement('div');
      item.className = 'data-map-item';
      const k = document.createElement('span');
      k.className = 'data-map-key';
      k.textContent = key;
      const v = document.createElement('span');
      v.className = 'data-map-value';
      v.textContent = value;
      item.appendChild(k);
      item.appendChild(v);
      dataMapList.appendChild(item);
    }
  }

  // ===== Load Settings =====
  function loadSettings() {
    chrome.storage.local.get(['settings', 'uiLanguage', 'extensionEnabled'], (result) => {
      if (result.settings) {
        if (result.settings.identification !== undefined && toggleIdentification) toggleIdentification.checked = result.settings.identification;
        if (result.settings.financial !== undefined && toggleFinancial) toggleFinancial.checked = result.settings.financial;
        if (result.settings.legal !== undefined && toggleLegal) toggleLegal.checked = result.settings.legal;
        if (result.settings.corporate !== undefined && toggleCorporate) toggleCorporate.checked = result.settings.corporate;
        if (result.settings.health !== undefined && toggleHealth) toggleHealth.checked = result.settings.health;
      }
      if (result.uiLanguage) currentLang = result.uiLanguage;
      if (result.extensionEnabled !== undefined) extensionEnabled = result.extensionEnabled;
      applyI18n();
      updatePowerUI();
      initEnviar();
    });
  }

  // ===== Init =====
  loadSettings();
})();
