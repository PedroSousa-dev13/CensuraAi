// LexGuard - Sanitize Logic (shared between popup.js and tests)

(function (root) {
  'use strict';

  // ===== Pattern Groups =====
  const PATTERN_GROUPS = {
    // --- Identification (PII) ---
    identification: [
      // Names (proper nouns after contextual keywords)
      { regex: /(?:Nome|Nacionalidade|Naturalidade|Solteir[oa]|Estado Civil)\s*[:\.]\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,3}/g, type: 'NAME_CONTEXT', group: 'identification' },
      // Legal parties (Réu, Autor, Testemunha)
      { regex: /(?:Réu|Autor|Testemunha|Impetrante|Impetrado|Executante|Executado)\s*:\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,4}/g, type: 'LEGAL_PARTY', group: 'identification' },
      // Emails
      { regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, type: 'EMAIL', group: 'identification' },
      // Phones (BR international)
      { regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{2}\)?\s?\d{4,5}[\s-]?\d{4}\b/g, type: 'PHONE', group: 'identification' },

      // === Documents ===
      // Brazil CPF
      { regex: /\d{3}\.\d{3}\.\d{3}-\d{2}/g, type: 'CPF_BR', group: 'identification' },
      // Brazilian ID cards (RG)
      { regex: /(?:RG|Identidade)\s*[:\.]?\s*\d{2,3}\.\d{3}\.\d{3}-?\d{1}/g, type: 'RG_BR', group: 'identification' },
      // Driver's License (CNH BR)
      { regex: /(?:CNH|Habilita[çc][ãa]o)\s*[:\.]?\s*\d{11}/g, type: 'CNH_BR', group: 'identification' },
      // Passport — only with context keyword
      { regex: /(?:Passaporte|Passport)\s*[:\.]?\s*[A-Z]{1,2}\d{5,8}/g, type: 'PASSPORT', group: 'identification' },
      // Voter ID (Título BR)
      { regex: /(?:T[ií]tulo\s+Eleitoral|T[\u00ED\u00E9]tulo)\s*[:\.]?\s*\d{4}\s\d{4}\s\d{4}/gi, type: 'TITULO_BR', group: 'identification' },

      // Portugal NIF
      { regex: /(?:NIF|Contribuinte)\s*[:\.]?\s*\d{9}\b/g, type: 'NIF_PT', group: 'identification' },
      // Portugal CC
      { regex: /(?:CC|Cart[aã]o\s+de\s+Cidad[aã]o)\s*[º°.]?\s*[:\.]?\s*\d{4}\s*\d{4}\s*\d{4}\s*[A-Z]\d{2}/g, type: 'CC_PT_NEW', group: 'identification' },

      // Spain DNI/NIE
      { regex: /\b[0-9XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]\b/gi, type: 'DNI_NIE_ES', group: 'identification' },

      // France SS
      { regex: /\b\d\s?\d{2}[.\s-]?\d{2}[.\s-]?\d{2}[.\s-]?\d{3}[.\s-]?\d{3}\b/g, type: 'SS_FR', group: 'identification' },

      // Italy Codice Fiscale
      { regex: /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/gi, type: 'CODICE_FISCALE_IT', group: 'identification' },

      // USA SSN
      { regex: /\b\d{3}-\d{2}-\d{4}\b/g, type: 'SSN_US', group: 'identification' },
      // USA SSN spaced
      { regex: /\b\d{3}\s\d{2}\s\d{4}\b/g, type: 'SSN_US_SPACED', group: 'identification' },

      // UK NINO
      { regex: /\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{6}\s?[A-D]\b/gi, type: 'NINO_UK', group: 'identification' },

      // Dates
      { regex: /\b(0[1-9]|[12]\d|3[01])[\/\.-](0[1-9]|1[0-2])[\/\.-](19|20)\d{2}\b/g, type: 'DATE', group: 'identification' },

      // === Location ===
      // Addresses with street-type words + content until end/space
      { regex: /(?:Rua|Avenida|Av\s?\.|Travessa|Largo|Pra[cç]a|Estrada|Rodovia|Bairro|Calle|Avinguda|Avda\.|Strasse|Via|Piazza|Rue|Boulevard|All[ée]e|Place|Voie|Street|Avenue|Road|Blvd)\s+[^\s,\n]{2,40}/gi, type: 'ADDRESS', group: 'identification' },
      // CEP (BR postal code)
      { regex: /\b\d{5}-?\d{3}\b/g, type: 'CEP', group: 'identification' },
      // GPS coordinates
      { regex: /-?\d{1,3}\.\d{4,6}[,°]\s*-?\d{1,3}\.\d{4,6}/g, type: 'GPS', group: 'identification' },
    ],

    // --- Financial ---
    financial: [
      // Credit Card numbers (4x4 with separators)
      { regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, type: 'CREDIT_CARD', group: 'financial' },
      // CVV context
      { regex: /(?:CVV|CVC|C[oó]digo\s+(?:de\s+)?[Ss]eguran[çc]a)\s*[:\.]?\s*\d{3,4}/gi, type: 'CVV', group: 'financial' },
      // IBAN
      { regex: /\b[A-Z]{2}\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,2}\b/g, type: 'IBAN', group: 'financial' },
      // SWIFT/BIC
      { regex: /(?:SWIFT|BIC)\s*[:\.]?\s*[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?\b/g, type: 'SWIFT', group: 'financial' },
      // Bank account context
      { regex: /(?:Ag[êe]ncia|Conta\s+(?:Corrente)?|Banco)\s*[:\.]?\s*[\d./-]{4,15}/g, type: 'BANK_ACCOUNT', group: 'financial' },
      // Money amounts
      { regex: /(?:R\$|€|£|USD)\s*[\d.,]+/g, type: 'MONEY', group: 'financial' },

      // Companies
      // Brazil CNPJ
      { regex: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, type: 'CNPJ_FMT', group: 'financial' },
      { regex: /CNPJ\s*[:\.]?\s*\d{14}/g, type: 'CNPJ_CTX', group: 'financial' },
      // Portugal NIF (corporate — only when tagged)
      { regex: /NIF\s+(?:empresa|sociedade|firma)\s*[:\.]?\s*\d{9}/gi, type: 'NIF_CORP', group: 'financial' },
    ],

    // --- Legal ---
    legal: [
      // CNJ process number
      { regex: /\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/g, type: 'PROCESSO_CNJ', group: 'legal' },
      // Alternative CNJ format
      { regex: /(?:Processo|Proc)\s*[nº°.o.]?\s*\d{7}-\d{2}[\d./]*/gi, type: 'PROCESSO_REF', group: 'legal' },
      // Court names (BR)
      { regex: /\d{1,2}(?:ª)\s*Vara/gi, type: 'COURT_VARA', group: 'legal' },
      { regex: /(?:2ª?|1ª)\s*(?:Vara|Juizado|Tribunal|Comarca|Foro)/gi, type: 'COURT_ALT', group: 'legal' },
    ],
  };

  // Flattened list
  const ALL_PATTERNS = Object.values(PATTERN_GROUPS).flat();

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

  const PLACEHOLDER_MAP = {
    pt: 'DADO',
    en: 'DATA',
    es: 'DATO',
  };

  function sanitize(text, groups = null, lang = 'pt') {
    if (!groups) {
      groups = { identification: true, financial: true, legal: true };
    }
    if (text == null || text === '') return { text: text || '', map: {}, count: 0 };
    const map = {};
    let counter = 0;
    const cleanText = String(text);
    const prefix = PLACEHOLDER_MAP[lang] || 'DADO';

    // Single-pass: collect all matches first, then build string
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
            group,
          });
        }
      } catch (e) {
        // skip invalid regex
      }
    }

    // Sort by index, longest match first
    matches.sort((a, b) => a.index - b.index || b.match.length - a.match.length);

    // Remove overlapping matches
    const filtered = [];
    let lastEnd = -1;
    for (const m of matches) {
      if (m.index >= lastEnd) {
        filtered.push(m);
        lastEnd = m.end;
      }
    }

    // Build final string
    let result = '';
    let prevEnd = 0;
    for (const m of filtered) {
      // CPF validation
      if (m.type === 'CPF_BR' || m.type === 'CPF_FMT') {
        const digitsOnly = m.match.replace(/\D/g, '');
        if (!isValidCPF(digitsOnly)) {
          result += cleanText.slice(prevEnd, m.index) + m.match;
          prevEnd = m.end;
          continue;
        }
      }
      counter++;
      const placeholder = `[${prefix}_${counter}]`;
      map[placeholder] = m.match;
      result += cleanText.slice(prevEnd, m.index) + placeholder;
      prevEnd = m.end;
    }
    result += cleanText.slice(prevEnd);

    return { text: result, map, count: counter };
  }

  function getPlaceholderPrefix(lang) {
    return PLACEHOLDER_MAP[lang] || 'DADO';
  }

  // Export for Node.js tests
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { sanitize, PATTERN_GROUPS, ALL_PATTERNS, isValidCPF, getPlaceholderPrefix, PLACEHOLDER_MAP };
  }

  // For browser: attach to window
  if (typeof root !== 'undefined') {
    root.LexGuardSanitize = { sanitize, PATTERN_GROUPS, ALL_PATTERNS, isValidCPF, getPlaceholderPrefix, PLACEHOLDER_MAP };
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);
