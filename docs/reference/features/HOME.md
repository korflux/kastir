# Início (Página Inicial)

> Voltar ao [índice da documentação](../README.md) · Instalação/Onboarding em [`ONBOARDING.md`](./ONBOARDING.md) · Menu lateral em [`PANEL.md`](./PANEL.md)

## O que é

A tela que aparece assim que o usuário loga, seja logo após a instalação (primeiro login do Master, ver [`ONBOARDING.md`](./ONBOARDING.md)), seja num login do dia a dia. Responde a duas perguntas: o que falta publicar e o que mudou.

## Conteúdo

| Bloco | Conteúdo | Quem vê |
|---|---|---|
| Topo | Bom dia, boa tarde ou boa noite com o nome do usuário, a busca e o botão **Nova página** | Todos |
| **Falta publicar** | Páginas e scripts com rascunho diferente do que está no ar, ou nunca publicados, da mudança mais recente para a mais antiga. Mostra 4, e o resto em **Ver mais**. **Revisar** abre o editor | Todos |
| **O que mudou** | As 3 entradas mais recentes do registro, com o dia e a origem (pessoa ou agente), e link para o registro completo | Master e Administrador |

- Publicar continua no editor: o Início só leva até lá, para que ninguém ponha algo no ar sem ver.
- O bloco cuja leitura falha avisa que está indisponível, sem derrubar o outro.
- Textos em `en` e `pt-BR` (`home` em `lib/i18n/panel.ts`).
- Montagem em `getHomeFeed` (`lib/Modules/Home/Service.ts`); o registro nem é consultado para o Editor.

## Futuro (fora do escopo atual)

Avisos da própria instalação, como nova versão disponível. Hoje isso só existe no menu da conta, como link para o changelog no GitHub (ver [`PANEL.md`](./PANEL.md)).

## Decisões Fechadas

- ✅ Sem gráficos, métricas de audiência nem contagens do site: o Início serve para achar trabalho.
- ✅ Arquivo próprio (`HOME.md`), separado do fluxo de instalação/onboarding.
- ✅ Quando os avisos de atualização existirem, eles convivem com o link de versão do menu da conta, não o substituem.

## Perguntas em Aberto

*(nenhuma pendência no momento)*
