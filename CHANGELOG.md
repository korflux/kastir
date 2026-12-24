# Changelog

## Unreleased

### Novidades

- **Ver a página no editor:** o editor alterna entre Código e Página, em
  computador, tablet ou celular, e mostra também o que ainda não foi salvo. A
  página roda isolada da sessão do painel. A lista tem um botão Ver por linha.
- **Trocar textos e imagens na página:** no modo Página, um clique num texto o edita
  no próprio lugar e um clique numa imagem abre a troca, com Desfazer. Nada vai ao
  ar sem Publicar.
- **Trocar cores na página:** com o botão Cores, no modo Página, um clique abre um
  balão com as cores daquele ponto, da frente para o fundo. A troca aparece na hora,
  tem Desfazer e avisa quando o texto fica difícil de ler.
- **Troca de imagem no código:** uma miniatura ao lado da linha abre a troca,
  compara a imagem atual com a nova e permite desfazer. Clicar no endereço só
  posiciona o cursor.
- **Botões flutuantes no site:** substituem a barra no topo das páginas
  publicadas, só para quem está com sessão aberta. Podem ficar à esquerda ou à
  direita. Páginas já publicadas recebem os botões sem republicar.
- **Testar um script numa página:** o editor de scripts mostra o resultado dentro
  de uma página escolhida, antes de publicar.
- **Pastas numa faixa:** em Páginas e Mídia, arrastar um item até a pasta move, com
  Desfazer.
- **Mídia:** os detalhes do arquivo mostram em quais páginas e scripts ele é usado,
  também no MCP.
- **Início:** mostra o que falta publicar e as últimas mudanças.
- **Registro:** agrupado por dia, com filtro de origem (painel ou agentes).
- **MCP, pull e push de rascunho:** `kastir_pages_pull`, `kastir_pages_push`,
  `kastir_scripts_pull` e `kastir_scripts_push` transferem o conteúdo por URL
  assinada, sem passar pelo contexto do agente.
- **MCP, listagens:** `kastir_pages_list` e `kastir_scripts_list` informam
  `hasUnpublishedChanges` e `lastChange`; `kastir_split_tests_list` informa
  `destinationHits`; `kastir_audit_logs_list` aceita `source`.

### Mudanças

- Identidade visual nova em todo o painel e nas telas de entrada.
- Menu lateral no lugar da barra superior; abaixo de 1024 px, barra inferior.
- Páginas, Scripts e Split tests usam a mesma lista. Publicar e tirar do ar
  ficam no menu `⋯`, e a lixeira é a última opção dele.
- Editores com uma barra só. Nome, endereço, pasta, SEO, imagens, versões e regras
  do script abrem em diálogos.
- Configurações reúne Equipe, Agentes, Registro e Backup numa entrada do menu.
- Split tests: cada ação é gravada na hora, sem botão Salvar.
- Mover para a lixeira não pede confirmação e oferece Desfazer, exceto para o que
  está no ar.
- Configurações: um formulário único, com Descartar e Salvar, no lugar da
  gravação a cada campo.
- Excluir um backup pede confirmação.

### Segurança

- Revogar uma conexão MCP apaga todas as autorizações daquele agente e usuário.
  Antes, uma autorização duplicada podia sobrar e liberar novo acesso sem a tela
  de autorização.
- Dependências atualizadas para as versões que corrigem os avisos altos e
  críticos do `pnpm audit`.

## 2.0.0

### Breaking

- MCP `kastir_pages_update` e `kastir_scripts_update` deixam de publicar.
  Fluxo live: `update` (rascunho) → `kastir_pages_publish` /
  `kastir_scripts_publish`.
- `UPDATE_PUBLISHED_SCRIPT` deixa de existir. Publish/unpublish de script
  continuam exigindo `PUBLISH_SCRIPT` / `UNPUBLISH_SCRIPT`.
- Unpublish passa a desativar a revisão publicada sem zerar
  `publishedRevisionId`.
- Superfície nova: `kastir_{pages,scripts}_revisions_{list,get,diff,restore}`.
  Não há purge/delete de revisão no MCP.
- `kastir_settings_update` aceita `revisionRetentionLimit` (5–30). O campo é
  opcional: omitir preserva o valor vigente (não reseta para 5).

O major bump sai do commit `feat!:` (hook de push). Não editar
`package.json#version` à mão.
