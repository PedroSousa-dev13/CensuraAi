# CensuraAi

Extensão para o browser que **protege a sua privacidade quando conversa com serviços de IA** (ChatGPT, Gemini, Claude, Copilot, Mistral, Perplexity, DeepSeek e qualquer outro site).

Enquanto escreve, a extensão deteta dados sensíveis — informações pessoais, moradas, documentos, dados bancários, números de processo, chaves de acesso, informações de saúde — e **substitui-os por marcadores** (ex.: `[NOME_1]`, `[EMAIL_1]`) antes de o texto sair do seu computador. Quando a IA responde, basta um clique para ver os dados originais outra vez. **Tudo acontece dentro do seu browser: nada é enviado para qualquer servidor.**

## O que faz

- **Protege sozinho** — detecta e mascara os dados enquanto escreve, sem ter de copiar e colar.
- **Mantém o contexto** — em vez de esconder tudo atrás de marcadores iguais, usa marcadores por categoria, para a IA continuar a entender a frase.
- **Devolve os dados originais** — a resposta da IA aparece protegida; um botão revela os dados reais, e só quando quiser.
- **Funciona em qualquer site**, não apenas nas plataformas de IA conhecidas.
- **Mostra o que está a fazer** — um painel com o número de dados protegidos, por dia e por categoria.
- **100% local** — não há contas, servidores, nem recolha de dados.

## Como se usa

1. Escreva normalmente no seu assistente de IA.
2. A extensão mascara os dados sensíveis antes do envio — o site recebe apenas os marcadores.
3. Na resposta, clique em "Revelar dados" se quiser ver os valores originais.

## Imagens

| Estado | Painel |
|---|---|
| ![Estado](docs/screenshots/ui-popup-estado.png) | ![Painel](docs/screenshots/ui-popup-painel.png) |

| Como funciona | Proteção dentro da página |
|---|---|
| ![Ajuda](docs/screenshots/ui-popup-ajuda.png) | ![Agente na página](docs/screenshots/ui-agente-pagina.png) |

## Instalar

1. Abra `chrome://extensions` e ative o **Modo de programador**.
2. Clique em **Carregar expandida** e escolha a pasta do projeto.

No Firefox: `about:debugging#/runtime/this-firefox` → **Carregar Extensão Temporária**.

## Licença

MIT