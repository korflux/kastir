# Função Principal — Páginas

> Voltar ao [índice da documentação](../README.md) · Stack técnica em [`STACK.md`](../../STACK.md)

## O que é

A função central do Kastir: permitir que qualquer pessoa do time suba uma página inteira (feita via IA, em HTML/CSS/JS pronto) através de um formulário simples de colar/upload — sem depender de deploy, sem tocar em código, e sem que o CMS influencie a performance da página final.

Referência de conteúdo: o fluxo que o time já usa hoje em WordPress + Elementor — um widget de HTML onde entra tudo junto (HTML, CSS e JS misturados num bloco só).

## Formato de Conteúdo

- Cada página é armazenada como **um blob único de HTML** (CSS e JS inline dentro do próprio HTML). Um campo de conteúdo por página, sem separação estrutural entre HTML/CSS/JS.
- O Postgres é a **fonte da verdade** do conteúdo.
- **Limite máximo de 2MB de HTML por página**, medido em bytes UTF-8 (`contentBytes`; `contentTotal` conta unidades UTF-16 e não serve para o limite). Salvamento é bloqueado acima do limite, com aviso para usar a Biblioteca de Mídia (ver [`MEDIA.md`](./MEDIA.md)) em vez de colar imagens em base64 direto no HTML.
- O conteúdo é gravado exatamente como chega: sem trim, sem normalizar CRLF nem Unicode e sem sanitizar. Por isso o hash do conteúdo gravado (`contentSha256`) corresponde byte a byte ao que o autor enviou. Versão esperada, trava e edição parcial estão em [Salvar o rascunho](#salvar-o-rascunho-versão-esperada-trava-e-edição-parcial).
- **Revisões** — snapshots completos e imutáveis em `PageRevision`, com ponteiro `publishedRevisionId` para o que está no ar. Salvar só grava o rascunho; uma versão nasce só ao publicar. No painel, publicar é o botão **Publicar** (ver [Publicar e tirar do ar](#publicar-e-tirar-do-ar)). Modelo e histórico em [`REVISIONS.md`](./REVISIONS.md).

## Organização em Pastas

Uma faixa de pastas no topo da lista de Páginas (ver [`PANEL.md`](./PANEL.md#pastas)). Nela também se cria, renomeia, colore, move e exclui pasta:

- Existe uma pasta obrigatória chamada **"Base"** — toda página que não tiver uma pasta definida cai automaticamente nela. Ela não pode ser excluída (é o "sem categoria" do WordPress).
- É possível criar outras pastas e **subpastas**, com **limite de 3 níveis de aninhamento** (Pasta → Subpasta → Sub-subpasta).
- **Toda pasta, incluindo a Base, pode ter uma cor** — escolhida por **hex livre** ou por uma das **6 cores pré-definidas**:

  | Nome | Hex |
  |---|---|
  | Azul | `#3B82F6` |
  | Verde | `#22C55E` |
  | Amarelo | `#EAB308` |
  | Roxo | `#A855F7` |
  | Laranja | `#F97316` |
  | Rosa | `#EC4899` |

### Ações sobre Pastas

| Ação | Comportamento |
|---|---|
| **Criar** | Nova pasta ou subpasta (respeitando o limite de 3 níveis). **Master, Administrador e Editor** |
| **Renomear** | Edita o nome de exibição — inclusive a pasta **Base** (rótulo livre; o papel de default fica na flag `isBase`, não na string "Base") |
| **Colorir** | Hex livre ou uma das 6 cores pré-definidas |
| **Excluir** | A pasta é removida; **todas as páginas que estavam dentro dela (e de eventuais subpastas) são movidas para a pasta "Base"** — nenhuma página é excluída no processo, só a pasta em si deixa de existir. A pasta **Base** nunca pode ser excluída. **Master, Administrador e Editor** podem excluir pastas (exceto a Base). Pastas de Páginas são uma árvore **separada** das pastas de Mídia (ver [`STACK.md`](../../STACK.md) e [`MEDIA.md`](./MEDIA.md)) |

> **Tensão com o Design System:** o `DESIGN.md` restringe cor cromática a um único acento (ver documento) — mas cor de pasta é dado funcional do usuário (como labels do GitHub), não decoração de UI. Tratamento proposto: cores de pasta são uma **exceção deliberada e escopada** (só existem dentro dos badges/indicadores de pasta), não uma violação da regra "sem cor cromática" do sistema — o resto do painel continua seguindo o Design System à risca.

## Listagem de Páginas

A lista segue o padrão comum do painel (filtros, estados, pastas, menu `⋯` e seleção em [`PANEL.md`](./PANEL.md#listas-de-conteúdo)) e abre mostrando todas as pastas. Em Páginas, cada linha mostra:

| Parte | Conteúdo |
|---|---|
| Miniatura | Primeira imagem da página, ou um ícone. Clicar abre o **Ver** |
| Nome | Título, que abre o editor, e o caminho (`/` na home, `/{slug}` nas demais) |
| Estado | No ar ou Rascunho |
| Última mudança | Quando; quem mudou aparece ao passar o mouse |

Atalhos da linha: **Publicar**, só quando há pendência, e **Ver**, que mostra o rascunho salvo num diálogo, em computador, tablet ou celular, com atalhos para editar e para abrir em outra aba.

Menu `⋯`: publicar ou tirar do ar, **Mudar nome e endereço** (avisa quando o link antigo vai parar de funcionar), **Mover para pasta**, **Duplicar** (cópia completa como **Rascunho**, com o sufixo `-copia` no slug) e, por último, **Mover para a lixeira**.

A pasta faz parte do conteúdo versionado: mover uma página no ar para outra pasta a deixa em **Para publicar**.

## Estados: Rascunho, Publicado e Lixeira

| Estado | Quem vê | Comportamento |
|---|---|---|
| **Rascunho** | Administrador e Editor (preview interno, "como se estivesse no ar") | Visitante público recebe **404** na URL — a página simplesmente não existe publicamente ainda |
| **Publicado** | Todo mundo | Arquivo estático `.html` existe e é servido normalmente |
| **Lixeira** | Ninguém — nem Administrador, nem Editor, nem em preview | Arquivo `.html` (se havia) é removido do disco; conteúdo fica bloqueado até ser restaurado; excluída **permanentemente** após 30 dias |

- **Editor publica direto** — não existe fluxo de aprovação do Administrador (ver [`USERS.md`](./USERS.md) para papéis completos).
- **Tirar do ar** (despublicar no servidor) remove o arquivo `.html` estático **imediatamente** do disco — a URL cai em 404 na hora, sem arquivo órfão. O rascunho, as versões e o ponteiro da versão publicada ficam.
- O 404 de uma página em rascunho não é um bloqueio ativo — é consequência natural de o arquivo ainda não existir no diretório público (ver arquitetura abaixo).

### Publicar e tirar do ar

A mesma regra vale no editor e na lista, e também para [Scripts](./CUSTOM-CODE.md).

- **Publicar** coloca no ar exatamente o conteúdo do editor (na lista, o
  rascunho salvo). Com edição não salva, ou em página nova, salva antes; se o
  salvar falhar, nada é publicado. Em seguida chama publicar. Se o servidor
  recusar com `INVALID_STATE` "… has no unpublished changes" (rascunho igual à
  versão publicada; a recusa acontece antes de qualquer efeito), chama ativar
  e essa versão volta ao ar sem criar versão nova. Quem decide se há alteração
  não publicada é o servidor, nunca uma comparação no navegador. Se a publicação
  falha depois do salvar, o rascunho fica salvo e aparece a mensagem segura do
  servidor.
- **Tirar do ar**, no menu `⋯`, pede confirmação: a URL passa a dar 404, e o
  rascunho e as versões ficam. Confirmado, a edição não salva continua no
  editor. Cancelado, nada muda.
- Nenhum caminho da UI coloca no ar uma versão diferente do rascunho salvo ou
  do editor. Criar ou duplicar deixa a página fora do ar, sem prompt de
  ativação.

As regras de estado (`getEditorHeaderState`) e o encadeamento de ligar
(`turnOn`) moram em `lib/Modules/Revisions/Components/revisionEditorState.ts`
e são compartilhados pelos dois editores e pelas duas listagens.

**MCP (paridade):** `kastir_pages_create` e `kastir_pages_duplicate` retornam
`data.activationRequired: true` e apontam para `kastir_pages_publish`.
`kastir_pages_update` só grava o rascunho. O **Publicar** do painel é
`kastir_pages_publish` quando há alteração não publicada; na recusa
`INVALID_STATE` sem alteração, `kastir_pages_activate` religa a versão
publicada sem criar versão (e recusa página nunca publicada). Tirar do ar é
`kastir_pages_unpublish`. Histórico: `kastir_pages_revisions_*`.

## Lixeira (Exclusão em Duas Etapas)

Excluir uma página (Rascunho ou Publicada) **não apaga de fato** — move para a Lixeira, mesmo padrão do "Trash" do WordPress.

- **Quem pode excluir (Lixeira):** Administrador (Master ou não) e **Editor**, sem fluxo de aprovação — mesma lógica de "publica direto" (ver [`USERS.md`](./USERS.md)).
- Se a página estava **Publicada**, o arquivo `.html` estático é removido do disco **imediatamente** — a URL cai em 404 para o visitante público na hora, igual à despublicação.
- Enquanto está na Lixeira, **ninguém acessa o conteúdo da página** — nem Administrador, nem Editor, nem como preview interno. É preciso **restaurar** primeiro para voltar a vê-la ou editá-la.
- O slug permanece reservado enquanto a página está na Lixeira — evita colisão se ela for restaurada.
- **Ações disponíveis na Lixeira:**
  - **Restaurar** — a página volta como **Rascunho** (precisa ser publicada novamente para reaparecer no ar). Disponível para Master, Administrador e Editor.
  - **Excluir Permanentemente** — apaga o registro de vez, imediatamente, sem esperar os 30 dias. Exige confirmação bloqueante. **Somente Master e Administrador** — Editor **não** pode excluir permanentemente (só mover para Lixeira / restaurar).
- **Retenção automática:** 30 dias após ir para a Lixeira, a página é **excluída permanentemente** por um job em background (mesmo worker/fila sobre Redis usado no rebuild em massa — ver [`CUSTOM-CODE.md`](./CUSTOM-CODE.md) e `STACK.md`).
- Registrado em [`LOGS.md`](./LOGS.md) como eventos distintos: "moveu para lixeira", "restaurou" e "excluiu permanentemente".

## Editor de Página

Ao abrir uma página (via "Editar" na listagem), os campos editáveis são:

| Campo | Observação |
|---|---|
| **Slug** | URL da página — editável a qualquer momento. **Se deixado em branco, é preenchido automaticamente a partir do Título**, e nunca colide com nenhum outro slug existente (sufixo numérico automático se preciso). **Se digitado manualmente pelo usuário, precisa ser único** — salvar é bloqueado com erro se o slug já existir em outra página |
| **Título** | Nome de exibição da página (o mesmo que aparece na coluna "Nome" da listagem) |
| **Conteúdo** | O blob de HTML/CSS/JS (ver Formato de Conteúdo acima) |
| **SEO — Título** | Meta title (`<title>`) — pode ser diferente do Título geral, para otimizar como aparece no Google. Se vazio, usa o fallback `{Título da Página} · {Título do Site}` (ver [`SETTINGS.md`](./SETTINGS.md)) |
| **SEO — Descrição** | Meta description. Se vazio, usa a Descrição (SEO) definida em [`SETTINGS.md`](./SETTINGS.md) como fallback |
| **SEO — Palavra-chave** | Meta keywords (valor de SEO limitado nos buscadores atuais, mas incluído conforme solicitado) |

O editor tem uma barra só (`lib/Modules/Revisions/Components/EditorHeader.tsx`, compartilhada com Scripts), e o resto da tela é do código ou da página:

- **À esquerda:** voltar, nome e estado. Tocar no nome abre **Dados da página**, com nome, endereço, pasta e, recolhido, **Como aparece no Google** (campos de SEO).
- **No meio:** **Código** ou **Página**. Página mostra o que está no editor naquele momento, salvo ou não, na largura de computador (1280 px), tablet (768 px) ou celular (390 px), reduzida por escala quando não cabe. Nada é gravado, e voltar ao Código mantém desfazer, seleção e rolagem. No celular a troca desce para uma segunda linha e o tamanho de tela some.
- **À direita:** **Salvar** e **Publicar**, que só existem quando há o que salvar ou publicar, com a marca **Não salvo**. Salvar grava só o rascunho, mesmo com a página no ar; Publicar salva, se preciso, e põe no ar.
- **Menu `⋯`:** Imagens, Versões, Abrir no site, Duplicar, Tirar do ar e, por último, a lixeira, que pede confirmação. Item indisponível não aparece.
- Os diálogos mudam o rascunho na hora; **Pronto** só fecha. Se salvar falhar por um campo, o diálogo daquele campo abre com o motivo.
- O contador de tamanho só aparece quando o conteúdo passa do limite.
- Durante a comparação de versão, salvar e publicar ficam pausados (ver [`REVISIONS.md`](./REVISIONS.md)).

### Imagens no código

Vale também para o editor de Scripts, que usa o mesmo componente.

- O endereço da imagem é texto comum: clicar nele só posiciona o cursor.
- Cada linha com imagem (`<img src>` ou `url(...)` em CSS) mostra uma miniatura ao lado do número. Passar o mouse amplia e mostra o nome do arquivo; clicar nela, ou `Alt+Enter` com o cursor na linha, abre a troca.
- A troca mostra a imagem atual ao lado da escolhida antes de confirmar. Quando a linha tem mais de uma, a pessoa escolhe qual trocar.
- Depois da troca aparece **Desfazer**, até a próxima edição. Nada é salvo automaticamente.
- Imagem de outro site aparece só como ícone, porque a CSP do painel não carrega imagens externas.

### Trocar textos e imagens na página

No modo **Página**, um clique num texto o torna editável no próprio lugar, e um clique numa imagem abre a mesma troca do código.

- `Enter` ou clicar fora confirma; `Esc` desiste. A troca altera só aquele trecho do código, entra como não salva e oferece **Desfazer**.
- Uma frase com negrito ou link no meio é editada por partes, e a formatação continua. O que se digita entra como texto: `<` e `&` não viram código.
- Clicar no texto de um botão também aciona o botão, para dar acesso a abas e menus. Links não saem da página.
- Texto criado por script, vindo de Scripts ou dentro de `<pre>` e `<svg>` não é editável ali, e um aviso diz onde procurar. Imagem de fundo se troca em `⋯` > Imagens.
- **Ver** (na lista) e o teste de scripts mostram a página sem edição.

Como funciona: com `editable`, o servidor põe um comentário numerado antes de cada texto e imagem (`lib/Modules/Pages/editableContent.ts`); a moldura (`previewFrame.ts`) devolve número e texto puro por uma porta privada (`MessagePort`), que os scripts da página não alcançam; o painel acha o trecho pelo número, confere se o código ainda é o mesmo e escapa o texto. As marcas existem só na prévia, nunca no rascunho nem no HTML publicado.

### Trocar cores na página

O botão **Cores**, no modo **Página**, muda o que o clique faz: em vez de editar o texto, abre um balão junto do ponto clicado, em dois passos.

1. **Cores deste ponto:** todas as cores empilhadas ali, da frente para o fundo, com nomes como "Fundo do botão". Passar o mouse numa delas contorna onde ela aparece.
2. **Troca:** as cores da página, as mais usadas primeiro, ou uma cor livre. A página muda na hora, entra como não salva, e o rodapé do balão oferece **Desfazer**. Depois de fechar o balão, a troca se desfaz com Ctrl+Z no Código.

- A troca vale só naquele lugar do código. Com **Trocar nos N lugares iguais** ligado, vale em todos os que têm a mesma cor.
- A transparência da cor antiga é mantida. Uma cor usada por vários itens (a mesma regra de CSS) muda em todos, e o contorno mostra quais são.
- Texto com contraste abaixo de 4,5 sobre o fundo conhecido gera um aviso. Sobre imagem ou degradê, o contraste não é calculado.
- O balão abre fora de um item pequeno, para não cobri-lo, e acompanha a rolagem da página.

Ficam de fora: cor dentro de foto, cor aplicada por script, atributos de SVG (`fill`) e classes do Tailwind carregado de outro site.

Como funciona: `lib/Modules/Pages/pageColors.ts` acha as cores em `<style>` e `style="..."` e lhes dá um número pela ordem no código. Só na prévia, o servidor troca cada uma por `var(--kastir-color-N, cor)`. Para ler um ponto, a moldura faz cada variável valer por um instante uma cor que é o próprio número e consulta o estilo calculado: quem resolve herança e prioridade é o navegador. A moldura devolve só números e papéis de listas fixas, que o painel confere (`Components/PreviewColors.tsx`).

### Prévia dentro do painel

O modo **Página** e o **Ver** da lista usam `PagePreview` e a rota `/api/admin/pages/preview`:

1. `POST` compila o texto recebido (ou o rascunho salvo de `pageId`) com os scripts publicados e devolve o HTML. Exige sessão e origem do painel, divide o limite de 30 por minuto com `/p/<slug>` e não grava nada.
2. `GET` devolve uma moldura vazia que aceita iframe só da própria origem (`frame-ancestors 'self'`) e só aceita HTML enviado pelo painel que a emoldura. `/p/<slug>` continua recusando iframe.
3. A página roda em `sandbox allow-scripts`, sem `allow-same-origin`: não lê cookies, armazenamento nem o painel.

Limitação: a CSP da prévia (nas duas rotas) bloqueia fontes, estilos e scripts de outros sites, como Google Fonts e CDNs. Quando a página usa algum, o painel avisa acima dela.

> Isso resolve a dúvida que estava em aberto: sim, existem campos estruturados (Título, Slug, SEO) **fora** do blob de HTML — só o conteúdo em si (a página renderizada) é que fica dentro do blob único.

## Salvar o rascunho: versão esperada, trava e edição parcial

Painel e MCP gravam pelo mesmo serviço (`pageService.updatePage`), então as
regras abaixo valem para os dois. O código está em
`lib/Modules/Pages/lifecycle.ts` (save e patch) e a guarda de versão, comum a
Páginas e Scripts, em `lib/Modules/Revisions/lifecycle.ts`.

- **Versão esperada.** O painel envia `expectedUpdatedAt`, a versão que leu. O
  MCP e outros chamadores podem enviar `expectedContentSha256`, o SHA-256 dos
  bytes UTF-8 do conteúdo lido (64 hexadecimais). Quando o hash é enviado, só ele
  é conferido e `expectedUpdatedAt` é ignorado: publicar, ativar e tirar do ar
  mudam `updatedAt` sem mudar o conteúdo, e a conferência por data daria
  conflito falso. Sem o hash, vale `expectedUpdatedAt`.
- **Conflito.** Versão divergente resulta em `CONFLICT` "Page was updated by
  another request"; quando a conferência é por hash, a mensagem traz o hash
  atual (`current contentSha256: <hash>`). O painel não mudou: o editor já trata
  essa mensagem, e o rascunho gravado pela outra sessão permanece.
- **Trava de linha.** O save trava a linha da página (`SELECT ... FOR UPDATE`,
  helper comum `lib/Modules/Shared/RowLock.ts`), confere a versão e grava na
  mesma transação. Duas gravações simultâneas com a
  mesma versão esperada resultam em uma gravação e um `CONFLICT`. Sem alteração
  de campo nenhum, o save termina sem escrita (nada muda em `updatedAt`).
- **Hash e tamanhos.** `contentSha256` (hexadecimal minúsculo) e `contentBytes`
  (bytes UTF-8) cobrem o conteúdo inteiro e são calculados na hora, sem coluna
  nem migration. `contentTotal`, nas tools MCP de leitura, é em unidades UTF-16:
  CRLF conta 2 e caractere fora do BMP conta 2, inclusive nas leituras de
  revisão e no preview, que não expõem hash.
- **Edição parcial (MCP).** `kastir_pages_patch` troca trechos do rascunho sem
  reenviar o conteúdo: de 1 a 50 operações `{old, new}`, `old` não vazio e com
  exatamente uma ocorrência, aplicadas em sequência e tudo ou nada, com
  `expectedContentSha256` obrigatório e resultado até 2 MiB em UTF-8. Altera só o
  conteúdo; título, slug, SEO e pasta seguem pelo update. Argumento inválido
  chega como `VALIDATION_ERROR` "Invalid arguments for tool kastir_pages_patch",
  sem o campo nem o valor. Detalhes e erros em
  [`mcp-cms-catalogo.md`](../mcp-cms-catalogo.md#edição-parcial-e-hash-de-conteúdo).
- **Pull e push do rascunho (MCP).** Para quem tem shell: `kastir_pages_pull` e
  `kastir_pages_push` (`pageId`; o push exige `expectedContentSha256`) devolvem uma
  URL assinada de 300 s e o cabeçalho `X-Kastir-Signature`; o agente baixa o
  rascunho com `curl`, edita o arquivo local e o devolve com `curl -X PUT
  --data-binary @arquivo`. O `PUT` grava só o rascunho pelo mesmo serviço do update
  (`pageService.updatePage`) e nunca publica; `kastir_pages_publish` continua sendo a
  ativação. `kastir_pages_create` devolve `contentSha256` e `contentBytes`, a versão
  esperada do primeiro push. O mesmo fluxo vale para scripts, com
  `kastir_scripts_pull` e `kastir_scripts_push` (ver `CUSTOM-CODE.md`). Detalhes em
  [`mcp-cms-catalogo.md`](../mcp-cms-catalogo.md#pull-e-push-por-url-assinada).
- **`draftFingerprint`** é o SHA-256 do snapshot (título, slug, conteúdo, SEO e
  pasta), usado pelo painel e na deduplicação de revisões; não é o hash do
  conteúdo e não serve para conferir o que foi gravado. A fórmula não mudou.
- **Conferir antes de publicar.** `kastir_pages_revisions_diff` com
  `from=publishedRevisionId` (de `kastir_pages_get`) e `to="draft"` mostra o que
  o rascunho muda no conteúdo em relação à revisão publicada.

## Arquitetura de Publicação (por que é rápido)

**Decisão:** Next.js único para o painel administrativo, com um **pipeline de publicação estática** para as páginas publicadas — nenhum framework renderiza a página por request.

```
┌─────────────────────────────┐
│   Painel Admin (Next.js)    │  ← autenticado, dinâmico (App Router / RSC)
└──────────────┬──────────────┘
               │ ao publicar
               ▼
   compila HTML final (conteúdo + scripts globais de Código Customizado)
               │
               ▼
┌─────────────────────────────┐
│  Arquivo estático (.html)   │  ← gravado no volume persistente do container
└──────────────┬──────────────┘
               │
               ▼
   Nginx (mesmo container) + CloudFlare (CDN, opcional)
               │
               ▼
        Visitante final ← zero Node/React no caminho
```

**Por que não Astro:** a ideia de "renderizar só o necessário" (islands do Astro) é resolvida de forma ainda mais radical aqui — a página publicada não é renderizada a cada request por nenhum framework, é um arquivo `.html` estático servido direto pelo web server. Isso supera em performance tanto SSR do Astro quanto SSR/ISR do Next.js, porque não existe passo de renderização no caminho crítico. O Next.js só entra em cena no momento da edição/publicação (uso interno, autenticado), nunca na entrega ao visitante final.

- Formulários de contato/captura na página publicada: **serviço externo** (embed de terceiro) — fora do escopo do Kastir.
- Quando um script global de [Código Customizado](./CUSTOM-CODE.md) muda, **todas** as páginas já publicadas são recompiladas automaticamente — ver detalhes do rebuild em massa em `CUSTOM-CODE.md`.

## Decisões Fechadas

- ✅ Subpastas limitadas a 3 níveis de aninhamento.
- ✅ Slug em branco → auto-preenchido a partir do Título, nunca duplica. Slug digitado manualmente → precisa ser único, bloqueante se repetido.
- ✅ 6 cores pré-definidas para pastas (Azul, Verde, Amarelo, Roxo, Laranja, Rosa), além do hex livre.
- ✅ "Duplicar" copia tudo (conteúdo, SEO, pasta) com sufixo `-copia` no slug, sempre como Rascunho.
- ✅ Publicar e tirar do ar direto na listagem, sem abrir o editor, com a mesma regra do editor.
- ✅ Excluir página é soft delete (Lixeira): Master, Administrador e Editor movem para Lixeira; **Excluir Permanentemente** (manual) é **só Master/Administrador**; o job de retenção de 30 dias apaga permanentemente no sistema (sem papel de usuário); ninguém acessa o conteúdo sem restaurar antes; visitante público cai em 404.
- ✅ Excluir uma pasta move as páginas dela para a "Base" — não exclui as páginas. Editor também exclui pasta (exceto Base). Base pode ser renomeada; não pode ser excluída.
- ✅ Árvore de pastas de Páginas é independente da de Mídia (mesmas regras de UX, dados separados).

## Perguntas em Aberto

*(nenhuma pendência no momento)*
