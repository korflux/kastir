# Painel — Estrutura e Navegação

> Voltar ao [índice da documentação](../README.md) · Design System em [`DESIGN.md`](../../DESIGN.md)

## O que é

A casca (shell) do painel administrativo: navegação, layout responsivo e a conta do usuário logado. É o "wrapper" onde as telas de cada função (Páginas, Mídia, Scripts, Usuários, Logs) são renderizadas. O painel inteiro vive sob a rota fixa **`/admin`** (ver [`ONBOARDING.md`](./ONBOARDING.md)).

## Responsividade — Mobile First

- Construído **mobile first**: o layout base é pensado para telas pequenas primeiro, depois expandido para desktop.
- **Full width**: o painel não segue o `--page-max-width` do `DESIGN.md` (esse limite é para a documentação/marketing) — o painel usa a largura total da viewport, já que tabelas de páginas/mídia/logs se beneficiam do espaço extra.
- Funciona tanto em desktop quanto em mobile — administração no celular precisa ser viável (ex: aprovar/publicar uma página rápida pelo celular), mesmo que a edição de conteúdo HTML seja mais confortável no desktop.

## Menu Lateral

De cima para baixo: marca, os itens do conteúdo, **Configurações** e a conta.

| Parte | Itens |
|---|---|
| Conteúdo | [Início](./HOME.md), [Páginas](./PAGES.md), [Mídia](./MEDIA.md), [Scripts](./CUSTOM-CODE.md) e Split tests |
| Configurações | Uma entrada só para as seções do site ([`SETTINGS.md`](./SETTINGS.md)), Backup, Equipe ([`USERS.md`](./USERS.md)), Agentes (conexões MCP) e [Registro](./LOGS.md). Abre a primeira seção que o papel enxerga; para o Editor, só Agentes |
| Conta | [Notificações](./NOTIFICATIONS.md), ver site, perfil, tema, itens do menu, versão instalada e sair |

- Os itens dependem do papel. "Personalizar menu" só esconde o item naquele navegador: a URL direta continua valendo e quem autoriza é o servidor.
- As seções de Configurações vêm de `getSettingsArea`, em `lib/Modules/Settings/nav.ts`.

### A partir de 1024 px: menu à esquerda

Largura fixa de 204 px. Dentro dos editores ele sai de cena; o botão de voltar da barra do editor leva à lista.

### Abaixo de 1024 px: barra inferior

Itens principais sempre na barra; o resto, junto com a conta, fica em **Mais**. A distribuição é fixa, não "o que couber".

### Buscar (Ctrl K)

Abre pelo atalho ou pelo botão no Início. Vai a qualquer tela que o papel enxerga, a uma página pelo título ou endereço, ou cria uma página. Ignora acento e maiúsculas. Setas escolhem, Enter abre. Se a lista de páginas falhar, a busca ainda leva às telas.

### Perfil

Todos veem o papel, editam o nome e saem. **E-mail e senha:** (1) **Master**, nunca pelo painel; só via `MASTER_EMAIL` / `MASTER_PASSWORD` e, se necessário, `MASTER_FORCE_RESET` (ver [`USERS.md`](./USERS.md)); (2) **usuários convidados**, no painel, com reautenticação da senha atual. Não existe tela de "Perfil" no menu.

## O que aparece e o que fica guardado

Regra comum a todas as telas, para não haver informação demais à vista:

| Tipo | Forma |
|---|---|
| Ação principal da tela | Ícone e palavra |
| Ação que se repete em cada linha | Só o ícone; o nome aparece ao passar o mouse ou focar, e é lido pelo leitor de tela |
| Tarefa ocasional | Diálogo próprio ou menu `⋯` |
| Informação repetida | Não aparece |

Limite: em tela de toque não existe "passar o mouse", então o ícone fica sem nome visível.

## Listas de conteúdo

Páginas, Scripts e Split tests usam a mesma lista (`components/Shared/ContentList.tsx`):

- **Cabeçalho em uma linha:** título, quantos itens esperam publicação, busca, filtro e a ação principal. O filtro ativo vira uma etiqueta que se tira com um toque.
- **Filtros com contagem:** Páginas usa Tudo, No ar, Rascunhos, **Para publicar**, **Do agente** e Lixeira. Scripts acrescenta No site todo e Só em algumas páginas. Split tests usa Tudo, Ativos, Pausados e Lixeira. A ordem por nome fica no mesmo menu.
- **Para publicar:** o rascunho salvo difere da versão publicada, ou o item nunca foi publicado.
- **Do agente:** a última mudança de conteúdo registrada veio pelo MCP; o nome ganha um ícone violeta. O registro guarda 180 dias, então a marca some depois disso.
- **Linha:** miniatura ou ícone, nome e endereço, estado, data da última mudança (com o autor ao passar o mouse), atalhos e o menu `⋯`. A lixeira é a última opção do `⋯`, em vermelho.
- **Lixeira:** mover não pede confirmação e oferece **Desfazer**. Item no ar e página que usa scripts ativos pedem confirmação antes, porque restaurar não devolve tudo como estava. Excluir de vez sempre confirma.
- **Seleção em massa:** só para Master e Administrador; a lixeira fica à direita e em vermelho.

### Pastas

Páginas e Mídia têm uma faixa de pastas em uma linha (`components/Shared/FolderChips.tsx`): até 6 pastas principais, e as demais em **Mais**. Tocar filtra; a pasta aberta mostra as subpastas e o menu dela. Arrastar uma página ou imagem até a pasta move, com **Desfazer**; o mesmo existe no menu `⋯`, em **Mover para pasta**. A Base só aparece quando tem algo.

## Botões no Site Publicado

No site publicado, quem está logado no Kastir vê quatro botões redondos sobre a página. Eles não empurram o conteúdo, e um visitante anônimo nunca os vê.

| Botão | Comportamento |
|---|---|
| **Editar esta página** | O maior, em destaque: abre o editor daquela página. Na página de instalação, que não se edita, não aparece, e Painel fica em destaque |
| **Tamanho de tela** | Passar o mouse (ou focar pelo teclado) mostra computador, tablet (768 px) e celular (390 px); clicar alterna entre eles. Some em janelas de até 800 px |
| **Painel** | Vai para o painel |
| **Mais** | Nome e papel, Notificações (com contador), Páginas, Mídia, Scripts, Split tests, Equipe (só Master e Administrador), Configurações, Mover para o outro lado, Recolher botões e Sair |

- **Mover:** arrastar leva o grupo para a esquerda ou a direita, na altura escolhida. "Mover para o outro lado" faz o mesmo pelo teclado. O lugar e o estado recolhido ficam salvos naquele navegador.
- **Tamanho de tela** abre a própria página num quadro com aquela largura, para as regras de tela dela valerem de verdade. Isso carrega a página outra vez, então uma ferramenta de estatística instalada nela conta mais uma visita.
- As notificações são buscadas só ao abrir Mais, nunca ao carregar a página.

### Nota técnica — como os botões aparecem em cima de um arquivo estático

Como a página publicada é um arquivo `.html` estático (ver arquitetura em [`PAGES.md`](./PAGES.md)), os botões não podem depender de renderização por request no servidor. A solução: todo HTML compilado recebe um **pequeno script do próprio sistema** (injetado automaticamente no publish, à parte dos campos de [Código Customizado](./CUSTOM-CODE.md), que são editáveis pelo usuário — este é fixo e não editável):

1. **A página carrega inteira primeiro** — o script dos botões é o **último recurso a carregar**, sem competir com o carregamento do conteúdo. Isso é intencional: prioridade zero é a performance da página para o visitante comum.
2. Só depois disso o script verifica se existe uma sessão válida do Kastir (cookie de autenticação).
3. Se não houver sessão, o script não faz mais nada — zero impacto adicional para o visitante público.
4. Se houver sessão, busca os dados do usuário logado numa rota da API do painel e monta os botões via JavaScript, num Shadow DOM, para o CSS da página não os alterar nem ser alterado por eles.
5. **Tem que ser ultra leve** — script mínimo, sem dependências, carregado de forma diferida (`defer`/lazy).

Isso preserva o princípio de performance pura para o visitante anônimo (o caminho crítico da maioria dos acessos), e só paga o custo de uma chamada de API extra — depois da página já estar de pé — para quem já está autenticado.

## Versão instalada

O menu da conta exibe a **versão do Kastir** rodando naquela instalação, com **link para o GitHub** — útil para diagnosticar bugs e saber se uma atualização está pendente.

## Decisões Fechadas

- ✅ **Master:** e-mail e senha **somente** por variáveis de ambiente (`MASTER_EMAIL` / `MASTER_PASSWORD` / `MASTER_FORCE_RESET`). O Perfil no painel permite editar **nome**, ver papel e sair — não oferece troca de e-mail/senha do Master.
- ✅ **Usuários convidados (Fase 7+):** editar e-mail e demais campos sensíveis do Perfil exige reautenticação com a senha atual.
- ✅ Lixeira da linha é a última opção do menu `⋯`, nunca um botão solto.
- ✅ Link da versão, no menu da conta: `https://github.com/korflux/kastir/releases` até existir um `CHANGELOG.md` versionado no repositório.

## Perguntas em Aberto

*(nenhuma pendência no momento)*
