# STORE.md — Publicação nas lojas (privacidade e revisão)

Documento de apoio à submissão na Chrome Web Store, Edge Add-ons e AMO (Firefox).
Atualizado na Fase 3 (2026-12-13). Fonte única do que a extensão faz e do que cada
permissão justifica.

## Propósito único

LexGuard deteta dados sensíveis (PII, financeiros, jurídicos, tech, saúde) em texto
que o utilizador escreve ou seleciona e substitui-os por marcadores localizados
(ex.: `[NOME_1]`) **antes de saírem do browser**. A resposta da IA é restaurada
localmente, página dentro, só quando o utilizador pede.

## Modelo de privacidade (local-first)

- **Nenhuma chamada de rede.** Não há backend, telemetria, analytics nem CDN. O
  código é JavaScript vanilla servido pelo próprio pacote.
- Nada sai do browser: deteção, sanitização, dashboard, export/import — tudo local.
- O histórico do dashboard guarda **apenas metadados** (data, hostname, contagem e
  grupo de dados). Nunca texto, prompts ou valores originais. Verificado por teste
  (`tests/metrics.test.js`).
- Mapas de conversa (`lg:map:*`) têm TTL de 30 minutos renovado a cada interação e
  são podados no arranque; o restauro do histórico usado no score expira aos 30 dias.
- O restauro na página começa **oculto**: revelar dados exige ação explícita do
  utilizador (botão na própria página).

## Justificação de permissões

| Permissão | Porquê |
|---|---|
| `storage` | Estado local: definições, mapa da conversa ativa, histórico de metadados |
| `activeTab`, `scripting` | Capturar a última resposta da IA nos 8 seletores conhecidos (falta apenas no fluxo manual do popup) |
| `clipboardRead` | Botão "Colar da Área de Transferência" no Modo Manual do popup |
| `clipboardWrite` | "Sanitizar seleção" (menu de contexto/atalho) copia o texto protegido |
| `contextMenus` | Item de menu de contexto "Sanitizar seleção" |
| `host_permissions: *://*/*, file:///*` | O produto corre em **qualquer** site onde o utilizador converse com IA (modo universal), não só em 8 plataformas. Sem isto, sites fora da lista ficariam desprotegidos apesar de serem usados para IA |
| `commands` (atalhos) | `Alt+Shift+S` sanitiza a seleção; `Alt+Shift+L` abre o popup |

**Mitigação do alcance alargado:** o utilizador pode desligar a extensão por site
(Definições → Sites) e globalmente (botão de energia no popup). O content script
respeita ambas as listas em tempo real.

## Checklist de submissão

- [ ] `npm test` verde e `npm run build` executado.
- [ ] Carregar `dist/chrome` (ou submeter zip de `dist/chrome`) — o pacote não inclui
      código fora da fonte do repositório.
- [ ] Ícones 16/48/128 presentes (`icons/`).
- [ ] Descrição da loja sem promessas de servidor/cloud; reforçar "100% local".
      Português e inglês preparados em `README.md`/popup (pt/en/es).
- [ ] Declaração de privacidade: "não recolhe dados do utilizador" (o storage local
      não é transmitido a ninguém).
- [ ] Screenshots: popup (dashboard + proteção), badge na página.
- [ ] Verificar `manifest.json` da raiz == `dist/chrome/manifest.json` (teste
      automático em `npm test` garante).

## Notas por loja

- **Chrome Web Store:** revisão de permissões amplas (`*://*/*`) exige justificação
      clara — usar a linha da tabela acima. Conta de programador com verificação de
      domínio não é necessária (sem backend).
- **Firefox AMO:** `dist/firefox/manifest.json` declara
      `data_collection_permissions.required: false`; AMO aceita extensões sem
      telemetria sem revisão de código alargada, desde que a descrição seja
      consistente.
- **Edge Add-ons:** base Chromium — mesmo pacote do Chrome.