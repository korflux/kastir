/**
 * Amplia a área de toque de um controle pequeno sem mudar o tamanho visual: um pseudo-elemento
 * transparente cobre 4 px em cada lado. Um ícone de 24 px passa a receber toques em 32 px. O
 * controle precisa ser o elemento posicionado (`relative`), e o pseudo-elemento herda o clique dele.
 * Não serve para `<input>`, que não tem pseudo-elementos: o checkbox usa um `<label>` em volta.
 */
export const HIT_AREA_32 =
  "relative after:absolute after:-inset-1 after:content-['']";
