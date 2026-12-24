# Kastir: design system do painel

> Referência visual do painel administrativo. A fonte da verdade são os tokens de [`app/globals.css`](../app/globals.css); se um valor mudar lá, corrija aqui no mesmo change. Estrutura das telas em [`PANEL.md`](./reference/features/PANEL.md); stack em [`STACK.md`](./STACK.md).

## Princípio

O painel é quase todo neutro. A cor só aparece quando informa algo, e cada cor tem um único papel:

| Papel | Token | Claro | Escuro | Onde aparece |
| --- | --- | --- | --- | --- |
| No ar | `brand` | `#0e7a35` | `#2ce36b` | Estado publicado, marcas de confirmação |
| Ação principal | `go` (`go-hover`, texto `go-ink`) | `#2ce36b` | `#2ce36b` | Preenchimento do botão principal da tela, sempre com texto quase preto |
| Feito por agente | `agent` | `#6d3fe0` | `#b4a0ff` | Mudanças que vieram do MCP |
| Exclusão e erro | `ember` | `#c4231b` | `#ff5f57` | Lixeira, exclusão permanente, mensagens de erro |

Cor nunca é o único sinal: vem sempre com texto ou ícone.

## Neutros

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `canvas` | `#f1f4f0` | `#0a0b0a` | Fundo da aplicação |
| `paper` | `#ffffff` | `#111311` | Superfícies: cartões, listas, diálogos |
| `surface-alt` | `#e7ebe6` | `#181b19` | Hover e áreas secundárias |
| `ink` | `#0a0b0a` | `#f1f4f0` | Texto principal |
| `ink-soft` | `#3b413d` | `#b9c0ba` | Texto secundário |
| `mid-gray` | `#5b625d` | `#8c948e` | Legendas e metadados |
| `hairline` | `#d9ddd8` | `#232724` | Bordas e divisórias |

Os nomes do shadcn (`background`, `card`, `primary`, `muted`, `destructive`…) são apelidos desses tokens. Componente nunca escreve cor em hexadecimal.

## Tema claro e escuro

O tema inicial segue o sistema (`prefers-color-scheme`). A troca manual fica no painel e é lembrada naquele navegador, pelo `next-themes`. Toda tela nova é conferida nos dois temas.

## Tipografia

- **Geist** em toda a interface e **Geist Mono** em código, slugs e hashes.
- Texto corrido em 14 px. Pesos 400, 500 e 600.
- Escala: 12, 14, 16, 18, 24, 30, 36 e 48 px, nos tokens `--text-*`.

## Espaço e forma

- Unidade de 4 px.
- Raios: 6, 10, 14, 18 e 24 px, nos tokens `--radius-*`.
- A separação entre superfícies vem da borda `hairline`; sombra é exceção.

## Padrões de tela

- **Uma ação principal por tela**, com ícone, palavra e o preenchimento `go`.
- **Ação que se repete** é só ícone (`components/Shared/IconButton.tsx`), com o nome ao passar o mouse e para o leitor de tela.
- **Tarefa ocasional** abre em diálogo ou fica no menu `⋯`. Informação repetida sai da tela.
- **Listas** (Páginas, Scripts, Split tests) usam as peças de `components/Shared/ContentList.tsx`: cabeçalho em uma linha com busca e filtro, atalhos à direita e o menu `⋯` com todas as ações. A lixeira é a última opção do `⋯`, em vermelho e depois de um separador.
- **Ações em massa:** não destrutivas à esquerda, destrutivas à direita e em vermelho.
- **Pastas** (Páginas e Mídia) usam a faixa de `components/Shared/FolderChips.tsx`.
- **Editores** têm uma barra só e o resto da tela para o código ou a página.
- **Lixeira** oferece Desfazer; item no ar pede confirmação antes. **Exclusão permanente** sempre pede confirmação.
- **Menu:** lateral a partir de 1024 px, barra inferior abaixo disso.
- **Telas de entrada** (login, convite, nova senha, autorização de agente) usam a moldura de `lib/Modules/Auth/Components/AuthShell.tsx`.

## Acessibilidade

- Contraste mínimo AA para texto nos dois temas.
- Foco visível e operação completa pelo teclado.
- Botão só com ícone tem rótulo acessível.

## Marca

O logotipo servido pelo painel fica em `public/admin-brand/`, com versões para fundo claro e escuro.
