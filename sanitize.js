// LexGuard - Sanitize Logic (shared between popup.js and tests)

(function (root) {
  'use strict';

  // ===== Pattern Groups =====
  const PATTERN_GROUPS = {
    // --- Identification (PII) ---
    identification: [
      // Names (proper nouns after contextual keywords)
      // Names — natural phrasing: "Meu nome é João Silva", "Nome: João Silva", "Sou a Maria", "I'm John"
      { regex: /(?:[Cc]hamo-me|[Mm]e\s+chamo|I['']m|[Mm]y\s+name\s+is|[Cc]all\s+me|[Mm]i\s+nombre\s+es|[Mm]e\s+llamo|[Ss]oy)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,4}/g, type: 'NAME_INTRO', group: 'identification' },
      { regex: /(?:[Mm]eu\s+nome\s+\u00e9|[Ss]ou\s+(?:a|[o]))\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,4}/g, type: 'NAME_CONTEXT', group: 'identification' },
      { regex: /(?:Nome|Nacionalidade|Naturalidade|Solteir[oa]|Estado Civil)\s*[:\.]\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,3}/g, type: 'NAME_CONTEXT', group: 'identification' },
      // Nomes com título — Dr., Eng., Prof., Sr., Sra., etc.
      { regex: /(?:Dr[a.]?|Eng[a.]?|Prof[a.]?|Sr[a.]?|Mr[s.]?|Ms\.?|Mestre|Doutor[a]?)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+(?:d[aoe]s?\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ]?[a-zA-ZÀ-ú]+){0,4}/gi, type: 'NAME_TITLE', group: 'identification' },
      // Nome completo standalone (>=2 palavras, agressivo, min 3 letras por palavra)
      { regex: /\b[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-záéíóúãõâêôà]{2,}\s+(?:(?:d[aoe]s?\s+|e\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-záéíóúãõâêôà]{2,}\s*){1,4}/g, type: 'NAME_FULL', group: 'identification' },
      // Legal parties (Réu, Autor, Testemunha)
      { regex: /(?:Réu|Autor(?:a)?|Testemunha|Impetrante|Impetrado|Executante|Executado)\s*:\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,4}/g, type: 'LEGAL_PARTY', group: 'identification' },
      // Regiões por código de país (PT, BR, ES, UK, US, FR, DE, CH, etc.)
      { regex: /\+(?:351|55|34|44|1|33|49|41)\s*\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}/g, type: 'PHONE_INTL_ZONE', group: 'identification' },
      // US Phone Numbers: (XXX) XXX-XXXX or XXX-XXX-XXXX
      { regex: /(?:\(\d{3}\)\s*|\d{3}[-.\s])\d{3}[-.\s]\d{4}\b/g, type: 'PHONE_US', group: 'identification' },
      // International phones with generic + prefix
      { regex: /\+\d{1,3}[\s.-]\d{2,4}[\s.-]\d{3,5}(?:[\s.-]\d{2,4}){0,2}/g, type: 'PHONE_INTL', group: 'identification' },
      // Phone numbers with context keyword (PT/EN/ES/BR)
      { regex: /(?:tele?m[oó]vel|telmovel|tlm|telefone|tel\.?|contacto|contato|celu?lar|mobile|phone|n[uú]mero\s+(?:de\s+)?(?:tele?m[oó]vel|telmovel|telefone|tel\.?|contacto|contato|celular|phone))\s*[:.]?\s*\d[\d\s.-]{6,14}\d/gi, type: 'PHONE_CTX', group: 'identification' },
      // Portugal mobile phones (9 digits starting with 9) — standalone
      { regex: /\b9[1-36]\d{7}\b/g, type: 'PHONE_PT_MOBILE', group: 'identification' },
      // Portugal landline phones (9 digits starting with 2)
      { regex: /\b2[1-9]\d{7}\b/g, type: 'PHONE_PT_LAND', group: 'identification' },
      // Portugal phone formatted: XXX XXX XXX or XXX-XXX-XXX
      { regex: /\b(?:9[1-36]\d|2[1-9]\d)\s?\d{3}\s?\d{3}\b/g, type: 'PHONE_PT_FMT', group: 'identification' },
      // Company names after entity context keyword
      { regex: /(?:empresa|companhia|sociedade|firma)\s+(?:a\s+|o\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+)*\s+(?:Ltda|S\.?A\.?|Inc|Corporation|LLC|Companhia|EIRELI)\b/g, type: 'COMPANY_CTX', group: 'corporate' },
      // Stand-alone company names with explicit entity suffixes (case-sensitive first word)
      { regex: /\b[A-Z][a-zA-Z0-9]+(?:\s+[a-zA-Z0-9]+)*\s+(?:Ltda|LTDA|S\.?A\.?|Inc|Corp|Corporation|LLC|[Cc]ompanhia|EIRELI|ME|EPP|SARL|Sociedad|S\.\s*de\s+R\.?L)\b/g, type: 'COMPANY', group: 'corporate' },
      // Full names after role keyword (PT + EN)
      // Name must have capitalized words with optional PT/EN connectors (da, de, van, etc.)
      { regex: /(?:[Cc]liente|[Rr]epresentante|[Pp]aciente|[Dd]emandante|[Cc]laimant|[Bb]orrower|[Ee]xecutor)\s+(?:[Aa]\s+|[Oo]\s+)?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+(?:[Dd][oa]s?|[Dd]e|[Vv]an|[Vv]on|[Dd]os|[Mm]c[A-Z])?[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+){1,2}/g, type: 'ROLE_NAME', group: 'identification' },
      // Names referenced again later (article + name + action verb)
      { regex: /\b(?:que\s+a|que\s+o|e\s+a\s|e\s+o\s)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,3}\s+(?:tamb[ée]m\s+|j[áa]\s+)?(?:mencionou|afirmou|declarou|disse|pediu|tentou|reclamou|informou|requereu|solicitou)/gi, type: 'NAME_ACTION', group: 'identification' },
      // Names after signature context
      { regex: /(?:Assinado|[Aa]ssinatura|[Cc]umprimentos|Atenciosamente)\s*:\s*[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){1,5}/g, type: 'SIGNATURE', group: 'identification' },
      // Emails
      { regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, type: 'EMAIL', group: 'identification' },
      // Phones (BR international) — require parens OR country code prefix
      { regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{2}\)[\s-]?\d{4,5}[\s-]?\d{4}\b/g, type: 'PHONE', group: 'identification' },

      // === Documents ===
      // Brazil CPF
      { regex: /\d{3}\.\d{3}\.\d{3}-\d{2}/g, type: 'CPF_BR', group: 'identification' },
      // CPF sem formatação (11 dígitos com contexto)
      { regex: /(?:CPF)\s*[:.]?\s*\d{11}\b/gi, type: 'CPF_BR_RAW', group: 'identification' },
      // Brazilian ID cards (RG)
      { regex: /(?:RG|Identidade)\s*[:\.]?\s*\d{2,3}\.\d{3}\.\d{3}-?\d{1}/g, type: 'RG_BR', group: 'identification' },
      // Driver's License (CNH BR)
      { regex: /(?:CNH|Habilita[çc][ãa]o)\s*[:\.]?\s*\d{11}/g, type: 'CNH_BR', group: 'identification' },
      // Carta de Condução PT
      { regex: /(?:carta\s+de\s+condu[cç][aã]o|driving\s+licen[cs]e)\s*[:.]?\s*[A-Z]?-?\d{6,10}/gi, type: 'DRIVING_LICENSE', group: 'identification' },
      // Passport — with context keyword
      { regex: /(?:Passaporte|Passport)\s*[:\.]?\s*[A-Z]{1,2}\d{5,8}/g, type: 'PASSPORT', group: 'identification' },
      // Passport — standalone (letter codes + numbers)
      { regex: /\b[ABCDEFGHIJKLMNOPRSTUVWXY]{2,3}\d{5,9}\b/g, type: 'PASSPORT_STAND', group: 'identification' },
      // Voter ID (Título BR)
      { regex: /(?:T[ií]tulo\s+Eleitoral|T[\u00ED\u00E9]tulo)\s*[:\.]?\s*\d{4}\s\d{4}\s\d{4}/gi, type: 'TITULO_BR', group: 'identification' },

      // Portugal NIF
      { regex: /(?:NIF|Contribuinte)\s*[:\.]?\s*\d{9}\b/g, type: 'NIF_PT', group: 'identification' },
      // NISS PT (11 dígitos)
      { regex: /(?:NISS|[Ss]eguran[çc]a\s+[Ss]ocial)\s*[:.]?\s*\d{11}\b/gi, type: 'NISS_PT', group: 'identification' },
      // Utente SNS PT (9 dígitos)
      { regex: /(?:n[uú]mero\s+de\s+utente|utente|SNS)\s*[:.]?\s*\d{9}\b/gi, type: 'UTENTE_PT', group: 'identification' },
      // Portugal CC
      { regex: /(?:CC|Cart[aã]o\s+de\s+Cidad[aã]o)\s*[º°.]?\s*[:\.]?\s*\d{4}\s*\d{4}\s*\d{4}\s*[A-Z]\d{2}/g, type: 'CC_PT_NEW', group: 'identification' },
      // CC PT formato relaxado (sem hífens fixos)
      { regex: /(?:CC|Cart[aã]o\s+(?:de\s+)?Cidad[aã]o)\s*[:.]?\s*\d{8,12}\s*\d?\s*[A-Z]{0,2}\d{0,2}/gi, type: 'CC_PT_RELAXED', group: 'identification' },

      // Spain DNI/NIE
      { regex: /\b[0-9XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]\b/gi, type: 'DNI_NIE_ES', group: 'identification' },
      // Spain CIF (Company Tax ID)
      { regex: /\b[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]\b/gi, type: 'CIF_ES', group: 'identification' },
      // Mexico RFC (12 or 13 alphanumeric)
      { regex: /(?:RFC)\s*[:.]?\s*[A-Z&Ñ]{3,4}\d{6}[A-V1-9][A-Z\d]{2}\b/gi, type: 'RFC_MX', group: 'identification' },
      // Mexico CURP (18 alphanumeric)
      { regex: /(?:CURP)\s*[:.]?\s*[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z\d]\d\b/gi, type: 'CURP_MX', group: 'identification' },
      // Argentina CUIL/CUIT (XX-XXXXXXXX-X)
      { regex: /\b(20|23|24|27|30|33|34)-?\d{8}-?\d\b/g, type: 'CUIL_AR', group: 'identification' },
      // Colombia Cédula de Ciudadanía
      { regex: /(?:C[eé]dula|CC)\s*[:.]?\s*\d{3,10}\b/gi, type: 'CEDULA_CO', group: 'identification' },
      // Chile RUT/RUN (XX.XXX.XXX-X or XXXXXXXX-X)
      { regex: /\b\d{1,2}(?:\.?\d{3}){2}-?[\dkK]\b/g, type: 'RUT_CL', group: 'identification' },
      // Peru DNI (8 digits)
      { regex: /(?:DNI)\s*[:.]?\s*\d{8}\b/gi, type: 'DNI_PE', group: 'identification' },
      // Peru RUC (11 digits, starts with 10, 15, 17, 20)
      { regex: /\b(?:10|15|17|20)\d{9}\b/g, type: 'RUC_PE', group: 'identification' },

      // France SS
      { regex: /\b\d\s?\d{2}[.\s-]?\d{2}[.\s-]?\d{2}[.\s-]?\d{3}[.\s-]?\d{3}\b/g, type: 'SS_FR', group: 'identification' },

      // Italy Codice Fiscale
      { regex: /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/gi, type: 'CODICE_FISCALE_IT', group: 'identification' },

      // USA SSN
      { regex: /\b\d{3}-\d{2}-\d{4}\b/g, type: 'SSN_US', group: 'identification' },
      // USA SSN spaced or raw (with context)
      { regex: /(?:SSN|Social\s+Security|Tax\s+ID)\s*[:.]?\s*\d{3}[\s-]?\d{2}[\s-]?\d{4}\b/gi, type: 'SSN_US_CTX', group: 'identification' },
      // USA ITIN (starts with 9, specific ranges)
      { regex: /\b9\d{2}-\d{2}-\d{4}\b/g, type: 'ITIN_US', group: 'identification' },
      // US ZIP+4 format
      { regex: /\b\d{5}-\d{4}\b/g, type: 'ZIP_US_PLUS4', group: 'identification' },
      // USA SSN spaced
      { regex: /\b\d{3}\s\d{2}\s\d{4}\b/g, type: 'SSN_US_SPACED', group: 'identification' },

      // UK NINO
      { regex: /\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{6}\s?[A-D]\b/gi, type: 'NINO_UK', group: 'identification' },
      // UK Postcodes
      { regex: /\b([Gg][Ii][Rr] 0[Aa]{2})|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9][A-Za-z]?))))\s?[0-9][A-Za-z]{2})\b/g, type: 'POSTCODE_UK', group: 'identification' },
      // NHS Number (UK) - 10 digits
      { regex: /(?:NHS|National\s+Health\s+Service)\s*[:.]?\s*\d{3}[\s-]?\d{3}[\s-]?\d{4}\b/gi, type: 'NHS_UK', group: 'identification' },

      // Dates
      { regex: /\b\d{1,2}\s+de\s+(?:janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(?:19|20)\d{2}\b/gi, type: 'DATE_TEXT_PT', group: 'identification' },
      { regex: /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+(?:19|20)\d{2}\b/gi, type: 'DATE_TEXT_EN', group: 'identification' },
      { regex: /\b(?:19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g, type: 'DATE_ISO', group: 'identification' },
      { regex: /\b(0[1-9]|[12]\d|3[01])[\/\.-](0[1-9]|1[0-2])[\/\.-](19|20)\d{2}\b/g, type: 'DATE', group: 'identification' },
      // Idade com contexto
      { regex: /(?:tenho|idade|tem|age|years?\s+old)\s*[:.]?\s*\d{1,3}\s*(?:anos|years?\s*old)?/gi, type: 'AGE', group: 'identification' },
      
      // === Social & Digital ===
      // Social media handles: @username (Always)
      { regex: /@[a-zA-Z0-9_]{3,30}\b/g, type: 'SOCIAL_HANDLE', group: 'identification' },
      // Usernames com contexto
      { regex: /(?:username|user|utilizador|login|nick|handle|instagram|twitter|facebook|tiktok)\s*[:=]\s*\S{3,30}/gi, type: 'USERNAME', group: 'identification' },
      // URLs de perfil
      { regex: /(?:linkedin\.com\/in\/|github\.com\/|twitter\.com\/|x\.com\/|instagram\.com\/|facebook\.com\/)[a-zA-Z0-9._-]+/gi, type: 'PROFILE_URL', group: 'identification' },
      // URLs pessoais
      { regex: /(?:portfolio|website|site|blog|page)\s*[:.]?\s*https?:\/\/[^\s"'<>]{5,}/gi, type: 'PERSONAL_URL', group: 'identification' },

      // === Location ===
      // Residência/Naturalidade com contexto
      { regex: /(?:moro|vivo|resido|nasci|live|born|reside|vive|habita|nacido|naci)\s+(?:em|in|na|no|at|en|de)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,2}/gi, type: 'LOCATION_RESIDENCE', group: 'identification' },
      { regex: /(?:natural\s+de|naturalidade|nascido\s+em|born\s+in|nacionalidade|nationality)\s+[A-ZÁÉÍÓÚÃÕÂÊÔÀ][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+){0,2}/gi, type: 'LOCATION_BIRTH', group: 'identification' },
      // Cidades Standalone (Major PT/BR/Global cities)
      { regex: /\b(?:Lisboa|Porto|Coimbra|Braga|Aveiro|Faro|Funchal|Ponta\s+Delgada|S[aã]o\s+Paulo|Rio\s+de\s+Janeiro|Belo\s+Horizonte|Salvador|Bras[ií]lia|Curitiba|Fortaleza|Manaus|Recife|Porto\s+Alegre|Belo\s+Horizonte|Goi[aâ]nia|Bel[eé]m|S[aã]o\s+Lu[ií]s|Macei[oó]|Vit[oó]ria|Natal|London|Manchester|Birmingham|Glasgow|Liverpool|Edinburgh|New\s+York|Los\s+Angeles|Chicago|Houston|Miami|Madrid|Barcelona|Valencia|Sevilla|Bilbao|Mexico\s+City|Bogota|Buenos\s+Aires|Lima|Santiago|Caracas)\b/gi, type: 'CITY_STANDALONE', group: 'identification' },
      // Addresses with street-type words + content until end/space (PT + BR + EU)
      { regex: /(?:Rua|Avenida|Av\s?\.|Travessa|Largo|Pra[cç]a|Estrada|Rodovia|Bairro|Cal[cç]ada|Praceta|Beco|Viela|Azinhaga|Calle|Avinguda|Avda\.|Strasse|Via|Piazza|Rue|Boulevard|All[ée]e|Place|Voie|Street|Avenue|Road|Blvd|Paseo|Carrera|Glorieta)\s+[^\s,\n]{2,40}/gi, type: 'ADDRESS', group: 'identification' },
      // CEP (BR postal code) — exigir contexto para evitar falsos positivos com datas e números
      { regex: /(?:CEP|C[oó]digo\s+Postal|Zip\s*Code)\s*[:\.]?\s*\d{5}-?\d{3}\b/gi, type: 'CEP', group: 'identification' },
      // Código Postal PT (XXXX-XXX) — com contexto obrigatório
      { regex: /(?:C[oó]digo\s+Postal|CP|CEP|Postal\s+Code)\s*[:\.]?\s*\d{4}-\d{3}\b/gi, type: 'CP_PT_CTX', group: 'identification' },
      // Código Postal PT (XXXX-XXX) — standalone
      { regex: /\b\d{4}-\d{3}\b/g, type: 'CP_PT_STAND', group: 'identification' },
      // Matrícula de veículo — Portugal (AA-00-BB, 00-00-AA, AA-00-00)
      { regex: /\b(?:[A-Z]{2}-\d{2}-[A-Z]{2}|\d{2}-\d{2}-[A-Z]{2}|[A-Z]{2}-\d{2}-\d{2})\b/g, type: 'MATRICULA_PT', group: 'identification' },
      // Matrícula de veículo — Brasil (ABC-1234 ou ABC1D234)
      { regex: /\b[A-Z]{3}[-]?\d{4}\b|\b[A-Z]{3}\d[A-Z]\d{2}\b/g, type: 'MATRICULA_BR', group: 'identification' },
      // Endereços IP privados (RFC 1918)
      { regex: /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/g, type: 'IP_PRIVATE', group: 'identification' },
      // GPS coordinates
      { regex: /-?\d{1,3}\.\d{4,6}[,°]\s*-?\d{1,3}\.\d{4,6}/g, type: 'GPS', group: 'identification' },
    ],

    // --- Financial ---
    financial: [
      // NIB PT (21 dígitos)
      { regex: /(?:NIB)\s*[:.]?\s*\d[\d\s.-]{18,25}\d/gi, type: 'NIB_PT', group: 'financial' },
      // UK Sort Code (XX-XX-XX)
      { regex: /(?:Sort\s+Code|SC)\s*[:.]?\s*\d{2}-\d{2}-\d{2}\b/gi, type: 'SORT_CODE_UK', group: 'financial' },
      // UK Bank Account (8 digits with context)
      { regex: /(?:Account\s+Number|Acc\s+No|AN)\s*[:.]?\s*\d{8}\b/gi, type: 'BANK_ACCOUNT_UK', group: 'financial' },
      // IBAN (before credit card — IBAN contains 16-digit-like sequences)
      { regex: /\b[A-Z]{2}\d{2}([.\s-]?\d{4}){3,6}([.\s-]?\d{1,4})?\b/g, type: 'IBAN', group: 'financial' },
      // Credit Card numbers (4x4 with separators)
      { regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, type: 'CREDIT_CARD', group: 'financial' },
      // CVV context
      { regex: /(?:CVV|CVC|C[oó]digo\s+(?:de\s+)?[Ss]eguran[çc]a)\s*[:\.]?\s*\d{3,4}/gi, type: 'CVV', group: 'financial' },
      // SWIFT/BIC
      { regex: /(?:SWIFT|BIC)\s*[:\.]?\s*[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?\b/g, type: 'SWIFT', group: 'financial' },
      // Bank account context
      { regex: /(?:Ag[êe]ncia|Conta\s+(?:Corrente)?|Banco)\s*[:\.]?\s*[\d./-]{4,15}/g, type: 'BANK_ACCOUNT', group: 'financial' },
      // Valor seguido de moeda textual
      { regex: /\b\d[\d.,]*\s*(?:euros?|d[oó]lares?|dollars?|libras?|pounds?|reais)\b/gi, type: 'MONEY_TEXT', group: 'financial' },
      // Valor com € colado
      { regex: /\b\d[\d.,]*\s*€/g, type: 'MONEY_EUR', group: 'financial' },
      // Salário/rendimento com contexto
      { regex: /(?:sal[aá]rio|rendimento|vencimento|salary|income|wage|ordenado)\s*[:.]?\s*[\d€$£R.,\s]+/gi, type: 'SALARY', group: 'financial' },
      // Referência multibanco
      { regex: /(?:entidade|refer[eê]ncia|ref\.?)\s*[:.]?\s*\d{3,5}\s+\d{3}\s+\d{3}/gi, type: 'MB_REF', group: 'financial' },
      // Crypto wallets
      { regex: /\b0x[a-fA-F0-9]{40}\b/g, type: 'CRYPTO_ETH', group: 'financial' },
      { regex: /\bbc1[a-zA-HJ-NP-Z0-9]{25,39}\b/g, type: 'CRYPTO_BTC', group: 'financial' },
      // Money amounts — $ must be after other currencies to avoid double match
      { regex: /(?:R\$|€|£|USD)\s*[\d.,]+/g, type: 'MONEY', group: 'financial' },
      // USD standalone dollar sign
      { regex: /(?:\$|AUD|CAD|NZD|SGD)\s*[\d,]+\.?\d*/g, type: 'MONEY_USD', group: 'financial' },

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

    // --- Corporate ---
    corporate: [
      // API keys — OpenAI (sk-... e sk-proj-...)
      { regex: /\bsk-(?:proj-)?[a-zA-Z0-9_-]{20,}\b/g, type: 'API_KEY_OPENAI', group: 'corporate' },
      // API keys — Anthropic Claude (sk-ant-...)
      { regex: /\bsk-ant-[a-zA-Z0-9_-]{40,}\b/g, type: 'API_KEY_ANTHROPIC', group: 'corporate' },
      // API keys — GitHub (ghp_, gho_, github_pat_)
      { regex: /\b(?:ghp_|gho_|github_pat_)[a-zA-Z0-9_]{36,}\b/g, type: 'API_KEY_GITHUB', group: 'corporate' },
      // API keys — Google (AIza...)
      { regex: /\bAIza[A-Za-z0-9_-]{20,}\b/g, type: 'API_KEY_GOOGLE', group: 'corporate' },
      // API keys — AWS Access Key ID
      { regex: /\bAKIA[0-9A-Z]{16}\b/g, type: 'API_KEY_AWS', group: 'corporate' },
      // API keys — Stripe (sk_live_, pk_live_, sk_test_, pk_test_, rk_live_)
      { regex: /\b(?:sk|pk|rk)_(?:live|test)_[a-zA-Z0-9]{24,}\b/g, type: 'API_KEY_STRIPE', group: 'corporate' },
      // API keys — Azure Cognitive (contexto: subscription-key, Ocp-Apim-Subscription-Key)
      { regex: /(?:subscription[-_]?key|Ocp-Apim[-\w]*)\s*[:=]\s*[a-f0-9]{32}/gi, type: 'API_KEY_AZURE', group: 'corporate' },
      // JWT Tokens (eyJ...)
      { regex: /\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, type: 'JWT_TOKEN', group: 'corporate' },
      // URLs com parâmetros de credenciais (token=, key=, secret=, auth=, access_token=)
      { regex: /https?:\/\/[^\s"'<>]+[?&](?:token|key|secret|auth|access_token|api_key)=[a-zA-Z0-9_.~%+-]{8,}/g, type: 'URL_TOKEN', group: 'corporate' },
      // Credenciais genéricas (API Key: ..., Token: ..., Secret: ...)
      { regex: /(?:API\s*Key|Token|Secret)\s*[:=]\s*[A-Za-z0-9_-]{16,}/g, type: 'CREDENTIAL', group: 'corporate' },
      // Senhas/Passwords
      { regex: /(?:Senha|Password|Chave|Palavra-passe)\s*[:=]\s*[^\s]{4,}/gi, type: 'PASSWORD', group: 'corporate' },
      // Project codenames
      { regex: /(?:Projeto|Project|Codinome|Codename)\s*[:\.]\s*[A-Z][a-zA-ZÀ-ú]+(?:\s+[a-zA-ZÀ-ú]+)?/g, type: 'PROJECT_NAME', group: 'corporate' },
      // Standalone ALL-CAPS project name (e.g. PROJECT X-PHOENIX, OPERAÇÃO AURORA)
      { regex: /\b(?:PROJECT|PROJETO|OPERA[TÇ]|[A-Z]{3,})\s+[A-Z][A-Z0-9]*[A-Z0-9\-]+\b/g, type: 'PROJECT_STAND', group: 'corporate' },
    ],

    // --- Health ---
    health: [
      // Doenças (meio caso - lista expandida mas curada)
      { regex: /(?:diabetes|hipertens[aã]o|asma|epilepsia|cancro|c[aâ]ncer|HIV|SIDA|AIDS|hepatite|artrite|fibromialgia|esclerose|l[uú]pus|Parkinson|Alzheimer|autismo|TDAH|ADHD|tuberculose|obesidade|anemia|glaucoma|osteoporose|dengue|mal[aá]ria|zika)\b/gi, type: 'DISEASE', group: 'health' },
      // Alergias
      { regex: /(?:alergia|al[eé]rgico|allergic|allergy)\s*(?:a|to|ao)?\s*\S+(?:\s+\S+)?/gi, type: 'ALLERGY', group: 'health' },
      // Tratamentos e terapias
      { regex: /(?:tomo|fa[cç]o|uso|em\s+tratamento|quimioterapia|radioterapia|di[aá]lise|fisioterapia|hemod[ií]alise|insulina|anticoagulante)\b/gi, type: 'TREATMENT', group: 'health' },
      // Condições psicológicas
      { regex: /(?:depress[aã]o|ansiedade|bipolar|esquizofrenia|TOC|OCD|burnout|stress\s+p[oó]s-traum[aá]tico|PTSD|p[aâ]nico|ins[oó]nia)\b/gi, type: 'MENTAL_HEALTH', group: 'health' },
      // Gravidez
      { regex: /(?:gr[aá]vida|gestante|pregnant|gesta[çc][aã]o|semanas?\s+de\s+gesta[çc][aã]o)\b/gi, type: 'PREGNANCY', group: 'health' },
      // CID/CIE codes — must have context prefix
      { regex: /(?:CID|CIE)[\s-]?10[\s:.]*[A-Z]\d{2}(?:\.\d+)?/gi, type: 'CID_CODE', group: 'health' },
      // Diagnóstico code context
      { regex: /(?:Diagn[oó]stico|Doen[cç]a)\s*[:\.]\s*[A-Z]\d{2}(?:\.\d+)?/gi, type: 'CID_CTX', group: 'health' },
      // Medications
      { regex: /(?:Medicamento|Dipirona|Omeprazol|Losartan|Metformina|Amoxicilina|Azitromicina|Ibuprofeno|Paracetamol|Loratadina|Prednisona|Aspirina|Sertralina|Diazepam|Ritalina|Xanax)\b/gi, type: 'MEDICATION', group: 'health' },
      // Medical exams
      { regex: /(?:Hemograma|Resson[âa]ncia|Tomografia|Eletrocardiograma|Ecocardiograma|Raio\s+X|Ultrassonografia|Endoscopia|Colonoscopia|Mamografia|Bi[oó]psia)\b/gi, type: 'EXAM', group: 'health' },
      // Dados biométricos — altura
      { regex: /(?:altura|height)\s*[:\.]?\s*\d{1,3}(?:[,.]\d)?\s*(?:cm|m\b)/gi, type: 'BIOMETRIC_HEIGHT', group: 'health' },
      // Dados biométricos — peso
      { regex: /(?:peso|weight)\s*[:\.]?\s*\d{2,3}(?:[,.]\d)?\s*(?:kg|lbs?)/gi, type: 'BIOMETRIC_WEIGHT', group: 'health' },
      // Tipo de sangue (grupo sanguíneo)
      { regex: /(?:grupo\s+sangu[ií]neo|blood\s+type|blood\s+group)\s*[:\.]?\s*[ABO]{1,2}[+-]/gi, type: 'BLOOD_TYPE', group: 'health' },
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

  // Confiança: contexto/checksum = high, standalone = medium, resto = low.
  const HIGH_CONFIDENCE_TYPES = new Set([
    'NAME_INTRO', 'NAME_CONTEXT', 'NAME_TITLE', 'LEGAL_PARTY', 'ROLE_NAME', 'NAME_ACTION', 'SIGNATURE',
    'PHONE_CTX', 'COMPANY_CTX', 'PROJECT_NAME', 'PASSPORT', 'CPF_BR_RAW', 'RG_BR', 'CNH_BR',
    'DRIVING_LICENSE', 'TITULO_BR', 'NIF_PT', 'NISS_PT', 'UTENTE_PT', 'CC_PT_NEW', 'CC_PT_RELAXED',
    'RFC_MX', 'CURP_MX', 'CEDULA_CO', 'DNI_PE', 'SSN_US_CTX', 'NHS_UK', 'LOCATION_RESIDENCE',
    'LOCATION_BIRTH', 'ADDRESS', 'CEP', 'CP_PT_CTX', 'NIB_PT', 'SORT_CODE_UK', 'BANK_ACCOUNT_UK',
    'BANK_ACCOUNT', 'SWIFT', 'CVV', 'MB_REF', 'SALARY', 'API_KEY_OPENAI', 'API_KEY_ANTHROPIC',
    'API_KEY_GITHUB', 'API_KEY_GOOGLE', 'API_KEY_AWS', 'API_KEY_STRIPE', 'API_KEY_AZURE',
    'JWT_TOKEN', 'URL_TOKEN', 'CREDENTIAL', 'PASSWORD', 'DISEASE', 'ALLERGY', 'TREATMENT',
    'MENTAL_HEALTH', 'PREGNANCY', 'CID_CODE', 'CID_CTX', 'MEDICATION', 'EXAM', 'BIOMETRIC_HEIGHT',
    'BIOMETRIC_WEIGHT', 'BLOOD_TYPE',
  ]);
  const MEDIUM_CONFIDENCE_TYPES = new Set([
    'NAME_FULL', 'CITY_STANDALONE', 'PASSPORT_STAND', 'CP_PT_STAND', 'PROJECT_STAND', 'EMAIL',
    'PHONE_PT_MOBILE', 'PHONE_PT_LAND', 'PHONE_PT_FMT', 'PHONE_US', 'PHONE_INTL', 'PHONE_INTL_ZONE',
    'CPF_BR', 'CNPJ_FMT', 'CNPJ_CTX', 'DNI_NIE_ES', 'CIF_ES', 'RUC_PE', 'SSN_US', 'ITIN_US',
    'NINO_UK', 'POSTCODE_UK', 'ZIP_US_PLUS4', 'SS_FR', 'CODICE_FISCALE_IT', 'IBAN', 'CREDIT_CARD',
    'CRYPTO_ETH', 'CRYPTO_BTC', 'DATE', 'DATE_ISO', 'DATE_TEXT_PT', 'DATE_TEXT_EN', 'AGE',
    'SOCIAL_HANDLE', 'USERNAME', 'PROFILE_URL', 'PERSONAL_URL', 'MATRICULA_PT', 'MATRICULA_BR',
    'IP_PRIVATE', 'GPS', 'COMPANY', 'MONEY_TEXT', 'MONEY_EUR', 'MONEY', 'MONEY_USD',
  ]);
  const CHECKSUM_TYPES = new Set(['CPF_BR', 'CPF_BR_RAW', 'CNPJ_FMT', 'CNPJ_CTX', 'NIF_PT', 'NIF_CORP', 'IBAN', 'DNI_NIE_ES']);
  const CONFIDENCE_ORDER = { low: 0, medium: 1, high: 2 };

  function digitsOnly(value) {
    return (String(value).match(/\d/g) || []).join('');
  }

  function isValidCNPJ(value) {
    const cnpj = digitsOnly(value);
    if (cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj)) return false;
    const weights = [
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    ];
    for (let i = 0; i < 2; i++) {
      let sum = 0;
      for (let j = 0; j < weights[i].length; j++) sum += parseInt(cnpj[j], 10) * weights[i][j];
      let digit = (sum * 10) % 11;
      if (digit === 10) digit = 0;
      if (digit !== parseInt(cnpj[12 + i], 10)) return false;
    }
    return true;
  }

  function isValidNIF(value) {
    const match = String(value).match(/(\d{9})/);
    if (!match || !/^[1-9]/.test(match[1])) return false;
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += parseInt(match[1][i], 10) * (9 - i);
    return (sum % 11) % 10 === parseInt(match[1][8], 10);
  }

  function isValidIBAN(value) {
    const iban = String(value).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (iban.length < 15 || iban.length > 34 || !/^[A-Z]{2}\d{2}/.test(iban)) return false;
    const rearranged = iban.slice(4) + iban.slice(0, 4);
    let remainder = 0;
    for (const ch of rearranged) {
      const part = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
      for (const digit of part) remainder = (remainder * 10 + Number(digit)) % 97;
    }
    return remainder === 1;
  }

  function isValidDNI_NIE(value) {
    const id = String(value).replace(/\s/g, '').toUpperCase();
    if (!/^[0-9XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]$/.test(id)) return false;
    const prefix = { X: '0', Y: '1', Z: '2' }[id[0]] || id[0];
    const number = parseInt(prefix + id.slice(1, 8), 10);
    return 'TRWAGMYFPDXBNJZSQVHLCKE'[number % 23] === id[8];
  }

  function isValidDocument(type, value) {
    if (type === 'CPF_BR' || type === 'CPF_BR_RAW') return isValidCPF(digitsOnly(value));
    if (type === 'CNPJ_FMT' || type === 'CNPJ_CTX') return isValidCNPJ(value);
    if (type === 'NIF_PT' || type === 'NIF_CORP') return isValidNIF(value);
    if (type === 'IBAN') return isValidIBAN(value);
    if (type === 'DNI_NIE_ES') return isValidDNI_NIE(value);
    return true;
  }

  function getConfidence(type, value) {
    if (CHECKSUM_TYPES.has(type)) return isValidDocument(type, value) ? 'high' : 'low';
    if (HIGH_CONFIDENCE_TYPES.has(type)) return 'high';
    if (MEDIUM_CONFIDENCE_TYPES.has(type)) return 'medium';
    return 'low';
  }

  const LANGUAGE_HINTS = {
    pt: /\b(?:não|você|senhor|senhora|obrigado|obrigada|por favor|meu|minha|seu|sua|estou|sou|tenho|com|para|dos|das|uma|é)\b|ão|ã|ç/i,
    en: /\b(?:the|and|you|your|with|this|that|have|from|please|thank|hello|my name is|i am|is|are|was|were)\b/i,
    es: /\b(?:usted|ustedes|señor|señora|gracias|por favor|mi nombre|me llamo|soy|tengo|con|para|los|las|una|estoy)\b|ñ|¿|¡/i,
  };

  function detectLanguage(text) {
    const sample = String(text || '').toLowerCase();
    const scores = { pt: 0, en: 0, es: 0 };
    for (const lang of Object.keys(LANGUAGE_HINTS)) {
      const hits = sample.match(new RegExp(LANGUAGE_HINTS[lang].source, 'gi'));
      scores[lang] = hits ? hits.length : 0;
    }
    const best = Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0];
    return scores[best] > 0 ? best : 'pt';
  }

  function validateCustomRule(regex) {
    if (typeof regex !== 'string' || !regex.trim()) return 'empty';
    if (regex.length > 200) return 'tooLong';
    try { new RegExp(regex); return null; } catch (e) { return 'invalid'; }
  }

  function compileCustomRules(rules) {
    if (!Array.isArray(rules)) return [];
    const compiled = [];
    for (const rule of rules) {
      if (!rule || rule.enabled === false || validateCustomRule(rule.regex)) continue;
      try {
        compiled.push({
          regex: new RegExp(rule.regex, 'g'),
          type: 'CUSTOM',
          category: rule.category || 'DATA',
          group: 'custom',
        });
      } catch (e) {}
    }
    return compiled;
  }

  const PLACEHOLDER_MAP = {
    pt: 'DADO',
    en: 'DATA',
    es: 'DATO',
  };

  const CATEGORY_MAP = {
    // Names
    NAME_INTRO: 'NAME', NAME_CONTEXT: 'NAME', NAME_TITLE: 'NAME', NAME_FULL: 'NAME',
    ROLE_NAME: 'NAME', NAME_ACTION: 'NAME', SIGNATURE: 'NAME', LEGAL_PARTY: 'NAME',
    // Phones
    PHONE_INTL_ZONE: 'PHONE', PHONE_US: 'PHONE', PHONE_INTL: 'PHONE', PHONE_CTX: 'PHONE',
    PHONE_PT_MOBILE: 'PHONE', PHONE_PT_LAND: 'PHONE', PHONE_PT_FMT: 'PHONE', PHONE: 'PHONE',
    // Email
    EMAIL: 'EMAIL',
    // Documents
    CPF_BR: 'ID', CPF_BR_RAW: 'ID', RG_BR: 'ID', CNH_BR: 'ID', DRIVING_LICENSE: 'ID',
    PASSPORT: 'ID', PASSPORT_STAND: 'ID', TITULO_BR: 'ID', NIF_PT: 'ID', NISS_PT: 'ID',
    UTENTE_PT: 'ID', CC_PT_NEW: 'ID', CC_PT_RELAXED: 'ID', DNI_NIE_ES: 'ID', CIF_ES: 'ID',
    RFC_MX: 'ID', CURP_MX: 'ID', CUIL_AR: 'ID', CEDULA_CO: 'ID', RUT_CL: 'ID', DNI_PE: 'ID',
    RUC_PE: 'ID', SS_FR: 'ID', CODICE_FISCALE_IT: 'ID', SSN_US: 'ID', SSN_US_CTX: 'ID',
    ITIN_US: 'ID', NINO_UK: 'ID', NHS_UK: 'ID',
    // Dates & Age
    DATE_TEXT_PT: 'DATE', DATE_TEXT_EN: 'DATE', DATE_ISO: 'DATE', DATE: 'DATE',
    AGE: 'AGE',
    // Social
    SOCIAL_HANDLE: 'SOCIAL', USERNAME: 'SOCIAL', PROFILE_URL: 'SOCIAL', PERSONAL_URL: 'SOCIAL',
    // Location
    LOCATION_RESIDENCE: 'LOCATION', LOCATION_BIRTH: 'LOCATION', CITY_STANDALONE: 'LOCATION',
    ADDRESS: 'LOCATION', CEP: 'LOCATION', CP_PT_CTX: 'LOCATION', CP_PT_STAND: 'LOCATION',
    // Vehicle
    MATRICULA_PT: 'VEHICLE', MATRICULA_BR: 'VEHICLE',
    // Technical
    IP_PRIVATE: 'TECHNICAL', GPS: 'TECHNICAL',
    // Financial Account
    IBAN: 'ACCOUNT', NIB_PT: 'ACCOUNT', CREDIT_CARD: 'ACCOUNT', CVV: 'ACCOUNT',
    SWIFT: 'ACCOUNT', BANK_ACCOUNT: 'ACCOUNT', SORT_CODE_UK: 'ACCOUNT', BANK_ACCOUNT_UK: 'ACCOUNT',
    // Money
    MONEY_TEXT: 'MONEY', MONEY_EUR: 'MONEY', SALARY: 'MONEY', MB_REF: 'MONEY',
    CRYPTO_ETH: 'MONEY', CRYPTO_BTC: 'MONEY', MONEY: 'MONEY', MONEY_USD: 'MONEY',
    // Corporate
    COMPANY_CTX: 'COMPANY', COMPANY: 'COMPANY', CNPJ_FMT: 'COMPANY', CNPJ_CTX: 'COMPANY',
    NIF_CORP: 'COMPANY', API_KEY_OPENAI: 'API_KEY', API_KEY_ANTHROPIC: 'API_KEY',
    API_KEY_GITHUB: 'API_KEY', API_KEY_GOOGLE: 'API_KEY', API_KEY_AWS: 'API_KEY',
    API_KEY_STRIPE: 'API_KEY', API_KEY_AZURE: 'API_KEY', JWT_TOKEN: 'TOKEN',
    URL_TOKEN: 'URL', CREDENTIAL: 'CREDENTIAL', PASSWORD: 'PASSWORD',
    PROJECT_NAME: 'PROJECT', PROJECT_STAND: 'PROJECT',
    // Health
    DISEASE: 'HEALTH', ALLERGY: 'HEALTH', TREATMENT: 'HEALTH', MENTAL_HEALTH: 'HEALTH',
    PREGNANCY: 'HEALTH', CID_CODE: 'HEALTH', CID_CTX: 'HEALTH', MEDICATION: 'HEALTH',
    EXAM: 'HEALTH', BIOMETRIC_HEIGHT: 'HEALTH', BIOMETRIC_WEIGHT: 'HEALTH', BLOOD_TYPE: 'HEALTH',
  };

  const LOCALIZED_CATEGORIES = {
    pt: {
      NAME: 'NOME', PHONE: 'TELEFONE', EMAIL: 'EMAIL', ID: 'DOCUMENTO', DATE: 'DATA',
      AGE: 'IDADE', SOCIAL: 'SOCIAL', LOCATION: 'LOCAL', VEHICLE: 'VEICULO',
      TECHNICAL: 'TECNICO', ACCOUNT: 'CONTA', MONEY: 'VALOR', COMPANY: 'EMPRESA',
      API_KEY: 'CHAVE_API', TOKEN: 'TOKEN', URL: 'URL', CREDENTIAL: 'CREDENCIAL',
      PASSWORD: 'PALAVRA_PASSE', PROJECT: 'PROJETO', HEALTH: 'SAUDE',
    },
    en: {
      NAME: 'NAME', PHONE: 'PHONE', EMAIL: 'EMAIL', ID: 'ID', DATE: 'DATE',
      AGE: 'AGE', SOCIAL: 'SOCIAL', LOCATION: 'LOCATION', VEHICLE: 'VEHICLE',
      TECHNICAL: 'TECHNICAL', ACCOUNT: 'ACCOUNT', MONEY: 'MONEY', COMPANY: 'COMPANY',
      API_KEY: 'API_KEY', TOKEN: 'TOKEN', URL: 'URL', CREDENTIAL: 'CREDENTIAL',
      PASSWORD: 'PASSWORD', PROJECT: 'PROJECT', HEALTH: 'HEALTH',
    },
    es: {
      NAME: 'NOMBRE', PHONE: 'TELEFONO', EMAIL: 'EMAIL', ID: 'DOCUMENTO', DATE: 'FECHA',
      AGE: 'EDAD', SOCIAL: 'SOCIAL', LOCATION: 'UBICACION', VEHICLE: 'VEHICULO',
      TECHNICAL: 'TECNICO', ACCOUNT: 'CUENTA', MONEY: 'DINERO', COMPANY: 'EMPRESA',
      API_KEY: 'CLAVE_API', TOKEN: 'TOKEN', URL: 'URL', CREDENTIAL: 'CREDENCIAL',
      PASSWORD: 'CONTRASEÑA', PROJECT: 'PROYECTO', HEALTH: 'SALUD',
    }
  };

  function sanitize(text, groups = null, lang = null, options = {}) {
    if (!groups) {
      groups = { 
        identification: true, 
        financial: true, 
        legal: true, 
        corporate: true, 
        health: true 
      };
    }
    if (text == null || text === '') return { text: text || '', map: {}, count: 0, matches: [] };
    const map = {};
    const matches = [];
    const categoryCounters = {};
    let totalCounter = 0;
    const originalText = String(text);
    const cleanText = originalText;

    const threshold = CONFIDENCE_ORDER[options.threshold] || 0;
    const currentLang = LOCALIZED_CATEGORIES[lang]
      ? lang
      : (LOCALIZED_CATEGORIES[options.uiLanguage] ? options.uiLanguage : detectLanguage(text));
    const categories = LOCALIZED_CATEGORIES[currentLang];

    const found = [];
    for (const { regex, type, group } of ALL_PATTERNS) {
      if (!groups[group]) continue;
      try {
        const flags = regex.flags.includes('g') ? regex.flags : regex.flags + 'g';
        const re = new RegExp(regex.source, flags);
        let m;
        while ((m = re.exec(cleanText)) !== null) {
          found.push({
            index: m.index,
            end: m.index + m[0].length,
            match: m[0],
            type,
            group,
            category: null,
            confidence: getConfidence(type, m[0]),
          });
        }
      } catch (e) {}
    }

    for (const rule of compileCustomRules(options.customRules)) {
      const re = rule.regex;
      let m;
      while ((m = re.exec(cleanText)) !== null) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        found.push({
          index: m.index,
          end: m.index + m[0].length,
          match: m[0],
          type: rule.type,
          group: rule.group,
          category: rule.category,
          confidence: 'high',
        });
      }
    }

    found.sort((a, b) => a.index - b.index || b.match.length - a.match.length);

    const filtered = [];
    let lastEnd = -1;
    for (const m of found) {
      if (CONFIDENCE_ORDER[m.confidence] < threshold) continue;
      if (m.index >= lastEnd) {
        filtered.push(m);
        lastEnd = m.end;
      }
    }

    let result = '';
    let prevEnd = 0;
    for (const m of filtered) {
      totalCounter++;
      const categoryKey = m.category || CATEGORY_MAP[m.type] || 'DATA';
      const localizedCategory = categories[categoryKey] || 'DADO';
      
      if (!categoryCounters[categoryKey]) {
        categoryCounters[categoryKey] = 0;
      }
      categoryCounters[categoryKey]++;
      
      const placeholder = `[${localizedCategory}_${categoryCounters[categoryKey]}]`;
      map[placeholder] = m.match;
      matches.push({
        placeholder,
        type: m.type,
        category: categoryKey,
        confidence: m.confidence,
        index: m.index,
        original: m.match,
        group: m.group,
      });
      result += cleanText.slice(prevEnd, m.index) + placeholder;
      prevEnd = m.end;
    }
    result += cleanText.slice(prevEnd);

    return { text: result, map, count: totalCounter, matches };
  }

  function getPlaceholderPrefix(lang) {
    return PLACEHOLDER_MAP[lang] || 'DADO';
  }

  const LexGuardSanitize = {
    sanitize, PATTERN_GROUPS, ALL_PATTERNS, isValidCPF, CATEGORY_MAP, LOCALIZED_CATEGORIES,
    detectLanguage, validateCustomRule, CONFIDENCE_ORDER,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LexGuardSanitize;
  }

  if (typeof window !== 'undefined') {
    window.LexGuardSanitize = LexGuardSanitize;
  } else if (typeof global !== 'undefined') {
    global.LexGuardSanitize = LexGuardSanitize;
  } else if (typeof root !== 'undefined') {
    root.LexGuardSanitize = LexGuardSanitize;
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);
