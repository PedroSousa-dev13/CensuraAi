# <img src="icons/icon48.png" width="32" height="32" align="center"> LexGuard-AI (v2.0.0)

**LexGuard-AI** é uma extensão de browser ultra-premium desenhada para proteger a sua privacidade ao interagir com Inteligência Artificial. Deteta e mascara automaticamente dados sensíveis (PII, financeiros, jurídicos e saúde) antes de chegarem aos servidores da OpenAI, Google ou Anthropic.

**100% Local-First** — Nenhum dado sai do seu browser sem estar sanitizado. Privacidade real, sem compromissos.

---

## ✨ O que há de novo na v2.0?

O LexGuard-AI evoluiu de um simples bloqueador para um motor de privacidade inteligente e global:

### 1. Placeholders Inteligentes por Categoria
Esqueça o genérico `[DADO_1]`. Agora o LexGuard utiliza categorias semânticas como `[NOME_1]`, `[TELEFONE_1]`, `[EMAIL_1]` ou `[ID_1]`.
*   **Vantagem**: A IA preserva o contexto da frase, resultando em respostas muito mais precisas e gramaticalmente corretas.

### 2. Suporte Global Expandido
O motor de deteção foi recalibrado para cobrir padrões internacionais:
*   **Portugal/Brasil**: NIF, CC, Telemóvel, CPF, CNPJ.
*   **USA/UK**: SSN, ITIN, NHS Number, NINo, Postcodes.
*   **Espanha/LatAm**: DNI/NIE, CIF, RFC, CURP, RUT, RUC.

### 3. Injeção de Instruções para IA
A extensão injeta automaticamente um cabeçalho técnico no clipboard que ensina a IA a respeitar e manter os placeholders na resposta.
*   *Configurável*: Pode ativar ou desativar esta opção nas Definições.

### 4. Experiência Ultra-Premium
*   **Toast Notifications**: Feedback visual elegante para cada ação.
*   **Scanning Animation**: Efeito visual de "leitura" durante a detecção.
*   **Glassmorphism UI**: Interface moderna, escura e fluida.

---

## 🛠 Funcionalidades Principais

*   🛡️ **Proteção Automática**: Monitoriza os campos de input do ChatGPT, Gemini, Claude e mais.
*   📂 **Sanitização de Ficheiros**: Upload de ficheiros `.txt` com limpeza instantânea e download seguro.
*   🔄 **Revelar Resposta**: Captura a resposta da IA e restaura os dados originais localmente com um clique.
*   ⚙️ **Configuração Granular**: Escolha exatamente o que quer proteger (Financeiro, Jurídico, Tech, Saúde).

---

## 🔍 Cobertura de Dados

| Categoria | Exemplos Detetados |
|---|---|
| **Identificação (PII)** | Nomes, Emails, Telefones (+351, +1, +44, etc), Moradas, Passaportes, Matrículas |
| **Financeiro** | IBAN, SWIFT, Cartões de Crédito, Valores Monetários |
| **Jurídico/ID** | NIF, CC, CPF, SSN (USA), DNI (ES), Números de Processo |
| **Tech & Corp** | Chaves API (OpenAI, AWS, Stripe), JWT, Passwords, Projetos |
| **Saúde** | Diagnósticos, Medicamentos, Dados biométricos |

---

## 🚀 Instalação Técnica

### Chrome / Edge / Brave
1. Abra `chrome://extensions/` e ative o **Modo de Programador**.
2. Clique em **Carregar expandida** e selecione a pasta raiz do projeto.

### Firefox
1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar Extensão Temporária** e selecione o `manifest.json`.

---

## 📄 Licença
MIT - (2026)
