/**
 * Cores do código da página que se trocam no modo Cores da prévia.
 *
 * `findPageColors` acha cada cor escrita em `<style>` e em `style="..."`, na ordem do código. A
 * posição na lista é o número da cor: o servidor escreve `var(--kastir-color-N, cor)` no lugar dela
 * na prévia (`editableContent.ts`), a moldura descobre pelo número qual cor pinta cada elemento
 * (`previewFrame.ts`) e o painel acha o trecho a trocar. O rascunho nunca recebe a variável.
 *
 * ponytail: cor vinda de classe do Tailwind, de atributo de SVG (`fill`), de script ou montada em
 * partes, com `var()` dentro da função de cor, não entra; incluir quando páginas reais dependerem delas.
 */
import { Parser } from "htmlparser2";

/** Trecho do código com a cor, como foi escrita. */
export type PageColor = { from: number; to: number; value: string };

export type Rgba = { r: number; g: number; b: number; a: number };

const NAMED = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet " +
    "brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan " +
    "darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue " +
    "darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey " +
    "dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray " +
    "green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush " +
    "lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray " +
    "lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue " +
    "mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin " +
    "navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen " +
    "paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna " +
    "silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle " +
    "tomato turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);

/** Propriedades em que uma palavra como `red` é cor, e não nome de fonte ou de animação. */
const COLOR_PROPERTY =
  /color|background|border|outline|shadow|fill|stroke|column-rule|decoration|emphasis|filter|mask/;

/** Fim de declaração ou de seletor; comentário, texto entre aspas e `url()` são pulados. */
const CSS_BOUNDARY =
  /\/\*[^]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)|[{};]/gi;
const DECLARATION = /^(?:\s|\/\*[^]*?\*\/)*([\w-]+)\s*:/;
/** O que não é cor vem antes para ser consumido inteiro (`url(#id)`, `var(--red)`, `dark-red`). */
const VALUE_TOKEN =
  /\/\*[^]*?\*\/|"[^"]*"|'[^']*'|url\([^)]*\)|var\([^()]*\)|(#[0-9a-f]+(?![\w-])|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\))|[\w-]+/gi;

function findCssColors(css: string, offset: number, found: PageColor[]) {
  const readDeclaration = (start: number, end: number) => {
    const declaration = css.slice(start, end);
    const match = DECLARATION.exec(declaration);
    if (!match) return;
    const property = match[1].toLowerCase();
    // `@property { initial-value }` não aceita variável.
    if (property === "initial-value") return;
    const value = declaration.slice(match[0].length);
    for (const token of value.matchAll(VALUE_TOKEN)) {
      const [text, literal] = token;
      const isColor = literal
        ? !literal.startsWith("#") || /^#(?:.{3,4}|.{6}|.{8})$/.test(literal)
        : NAMED.has(text.toLowerCase()) &&
          (property.startsWith("--")
            ? value.trim() === text
            : COLOR_PROPERTY.test(property));
      if (!isColor) continue;
      const from = offset + start + match[0].length + token.index;
      found.push({ from, to: from + text.length, value: text });
    }
  };

  let start = 0;
  for (const { 0: boundary, index } of css.matchAll(CSS_BOUNDARY)) {
    if (boundary.length > 1) continue;
    // O que termina em `{` é seletor ou `@media`, onde `#` começa um id.
    if (boundary !== "{") readDeclaration(start, index);
    start = index + 1;
  }
  readDeclaration(start, css.length);
}

/** Cores trocáveis, na ordem do código. A posição na lista é o número da cor. */
export function findPageColors(html: string): PageColor[] {
  const found: PageColor[] = [];
  /** Início do CSS do `<style>` aberto; o leitor o entrega em pedaços, então espera o fim. */
  let styleStart: number | null = null;
  let styleEnd = 0;
  const parser = new Parser({
    onopentag(name) {
      if (name === "style") styleStart = styleEnd = parser.endIndex + 1;
    },
    onclosetag(name) {
      if (name !== "style" || styleStart === null) return;
      findCssColors(html.slice(styleStart, styleEnd), styleStart, found);
      styleStart = null;
    },
    onattribute(name) {
      if (name !== "style") return;
      const raw = html.slice(parser.startIndex, parser.endIndex);
      const opening = /^style\s*=\s*["']?/i.exec(raw);
      if (!opening) return;
      const css = raw.slice(opening[0].length).replace(/["']$/, " ");
      findCssColors(css, parser.startIndex + opening[0].length, found);
    },
    ontext() {
      if (styleStart !== null) styleEnd = parser.endIndex + 1;
    },
  });
  parser.end(html);
  return found;
}

/** Cor escrita na prévia: sem a variável definida, vale a original. */
export function numberedColor(index: number, value: string): string {
  return `var(--kastir-color-${index}, ${value})`;
}

let canvas: CanvasRenderingContext2D | null | undefined;

/**
 * Vermelho, verde, azul e transparência de uma cor em qualquer notação. Hexadecimal é lido aqui; as
 * outras, pelo próprio navegador, que as pinta num ponto. `null` quando ele não a entende.
 */
export function parseColor(value: string): Rgba | null {
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
    const digits = value.slice(1);
    const full =
      digits.length < 6
        ? digits.replace(/./g, (digit) => digit + digit)
        : digits;
    const [r, g, b, a = 255] = full
      .match(/../g)!
      .map((pair) => Number.parseInt(pair, 16));
    return { r, g, b, a: a / 255 };
  }
  if (typeof CSS === "undefined" || !CSS.supports?.("color", value))
    return null;
  canvas ??= document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  if (!canvas) return null;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = value;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: a / 255 };
}

/** Hexadecimal, com a transparência só quando existe. */
export function toHex({ r, g, b, a }: Rgba): string {
  return (
    "#" +
    [r, g, b, ...(a < 1 ? [Math.round(a * 255)] : [])]
      .map((part) => part.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** A mesma cor em notações diferentes (código, nome) tem a mesma chave. */
export function colorKey(value: string): string {
  const color = parseColor(value);
  return color ? toHex(color) : value.toLowerCase();
}

/** Cor nova com a transparência da antiga: uma película escura continua deixando ver o fundo. */
export function recolor(previous: string, next: string): string | null {
  const color = parseColor(next);
  return color && toHex({ ...color, a: parseColor(previous)?.a ?? 1 });
}

/** `top` pintada por cima de `bottom`. */
export function blend(top: Rgba, bottom: Rgba): Rgba {
  const mix = (front: number, back: number) =>
    Math.round(front * top.a + back * (1 - top.a));
  return {
    r: mix(top.r, bottom.r),
    g: mix(top.g, bottom.g),
    b: mix(top.b, bottom.b),
    a: 1,
  };
}

/** Contraste entre duas cores opacas, de 1 a 21, pela fórmula da WCAG. */
export function contrastRatio(one: Rgba, other: Rgba): number {
  const luminance = ({ r, g, b }: Rgba) => {
    const [red, green, blue] = [r, g, b].map((part) => {
      const level = part / 255;
      return level <= 0.04045
        ? level / 12.92
        : ((level + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}
