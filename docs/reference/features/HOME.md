# Início (Página Inicial)

> Voltar ao [índice da documentação](../README.md) · Instalação/Onboarding em [`ONBOARDING.md`](./ONBOARDING.md) · Menu lateral em [`PANEL.md`](./PANEL.md)

## O que é

A tela que aparece assim que o usuário loga, seja logo após a instalação (primeiro login do Master, ver [`ONBOARDING.md`](./ONBOARDING.md)), seja num login do dia a dia. Responde a três perguntas: o que espera publicação, o que mudou há pouco e como está o site.

## Conteúdo

| Bloco | Conteúdo | Quem vê |
|---|---|---|
| Saudação | Bom dia, boa tarde ou boa noite com o nome do usuário, e o botão **Nova página** | Todos |
| **Esperando você publicar** | Páginas e scripts com rascunho diferente do que está no ar, ou nunca publicados, da mudança mais recente para a mais antiga. Mostra 6 e a contagem do resto. **Revisar** abre o editor | Todos |
| **Últimas mudanças** | As 5 entradas mais recentes do registro, com a origem (pessoa ou agente) e link para o registro completo | Master e Administrador |
| **Site** | Páginas no ar, scripts ativos, testes ativos, arquivos de mídia e agentes conectados, cada um levando à sua tela quando existe | Todos |
| Pessoas e último backup | Dentro de "Site" | Master e Administrador |

- Publicar continua no editor: o Início só leva até lá, para que ninguém ponha algo no ar sem ver.
- O bloco cuja leitura falha avisa que está indisponível, sem derrubar os outros.
- Backup de segurança (criado durante uma restauração) não conta como último backup.
- Textos em `en` e `pt-BR` (`home` em `lib/i18n/panel.ts`).
- Montagem em `getHomeFeed` e `getPanelOverview` (`lib/Modules/Home/Service.ts`); registro e backup nem são consultados para o Editor.

## Futuro (fora do escopo atual)

Avisos da própria instalação, como nova versão disponível. Hoje isso só existe no rodapé do painel, como link para o changelog no GitHub (ver [`PANEL.md`](./PANEL.md)).

## Decisões Fechadas

- ✅ Sem gráficos nem métricas de audiência: os números do Início servem para achar trabalho e conferir a instalação.
- ✅ Arquivo próprio (`HOME.md`), separado do fluxo de instalação/onboarding.
- ✅ Quando os avisos de atualização existirem, eles convivem com o link de versão do rodapé, não o substituem.

## Perguntas em Aberto

*(nenhuma pendência no momento)*
