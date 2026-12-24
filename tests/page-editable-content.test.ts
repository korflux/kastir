/**
 * Busca e marcação dos textos e imagens trocados por clique na página: o número da marca precisa
 * levar exatamente ao trecho do código, sem tocar em mais nada.
 */
import { describe, expect, it } from "vitest";

import { findMediaReferenceRanges } from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import {
  escapeText,
  findEditableTexts,
  markEditableContent,
} from "@/lib/Modules/Pages/editableContent";

const slices = (html: string) =>
  findEditableTexts(html).map(({ from, to }) => html.slice(from, to));
const values = (html: string) =>
  findEditableTexts(html).map(({ value }) => value);
const unmark = (html: string) =>
  html
    .replace(/<!--kastir:(?:text|image):\d+-->/g, "")
    .replace(/var\(--kastir-color-\d+, ([^()]+)\)/g, "$1");

describe("findEditableTexts", () => {
  it("splits a sentence at inline tags and keeps the spaces that separate them", () => {
    const html = "<p>\n  Before <b>bold</b> after\n</p>";
    expect(slices(html)).toEqual(["Before", "bold", "after"]);
  });

  it("joins a text cut by entities and returns it as shown on screen", () => {
    const html = "<p>Fish &amp; chips &lt;now&gt;\r\n  &copy; caf&eacute;</p>";
    expect(slices(html)).toEqual([
      "Fish &amp; chips &lt;now&gt;\r\n  &copy; caf&eacute;",
    ]);
    expect(values(html)).toEqual(["Fish & chips <now> © café"]);
  });

  it("covers loose signs that are not tags", () => {
    expect(slices("<p>a < b & c > d</p>")).toEqual(["a < b & c > d"]);
  });

  it("ignores blank text and content that is not page text", () => {
    const html =
      "<head><title>T</title><style>p{}</style></head><script>var a = '<p>no</p>'</script>" +
      "<!-- no --><textarea>no</textarea><pre>no\n no</pre><svg><text>no</text></svg>" +
      "<template><p>no</p></template><p> &nbsp; </p><p>yes</p>";
    expect(values(html)).toEqual(["yes"]);
  });
});

describe("markEditableContent", () => {
  it("numbers texts in code order and images by their media reference", () => {
    const html =
      '<style>.a{background:url("/uploads/bg.webp")}</style><p>One</p>' +
      '<img src="/uploads/a.webp"><p>Two</p>';
    expect(markEditableContent(html)).toBe(
      '<style>.a{background:url("/uploads/bg.webp")}</style><p><!--kastir:text:0-->One</p>' +
        '<!--kastir:image:1--><img src="/uploads/a.webp"><p><!--kastir:text:1-->Two</p>',
    );
    const { from, to } = findMediaReferenceRanges(html)[1];
    expect(html.slice(from, to)).toBe("/uploads/a.webp");
  });

  it("never writes inside a script and skips images without a known source", () => {
    const html =
      '<script>x = \'<img src="/a.png"> text\'</script><!-- <img src="/b.png"> --><img alt="x"><img src=/c.png>';
    expect(markEditableContent(html)).toBe(html);
  });

  it("only adds marks, whatever the code looks like", () => {
    const pieces = [
      "<p>",
      "</p>",
      "<b>",
      "</b>",
      "text",
      " ",
      "\n",
      "&amp;",
      "&",
      "<",
      "<script>",
      "</script>",
      "<!-- c -->",
      '<img src="/a.png">',
      "<table>",
      "<td>",
      "<br/>",
      "<style>",
      "</style>",
      "a{color:red;",
      "}",
      '<p style="color:#fff">',
      "é",
    ];
    let seed = 7;
    for (let round = 0; round < 400; round += 1) {
      let html = "";
      for (let i = 0; i < 14; i += 1) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        html += pieces[Math.floor((seed / 2147483648) * pieces.length)];
      }
      expect(unmark(markEditableContent(html))).toBe(html);
      const ranges = findEditableTexts(html);
      ranges.forEach(({ from, to }, index) => {
        expect(to).toBeGreaterThan(from);
        expect(from).toBeGreaterThanOrEqual(ranges[index - 1]?.to ?? 0);
      });
    }
  });
});

describe("escapeText", () => {
  it("turns typed text into text, never into tags or entities", () => {
    const typed = '<img src=x onerror="a()"> &lt; 1\u00a0kg';
    const html = `<p>${escapeText(typed)}</p>`;
    expect(html).not.toContain("<img");
    expect(values(html)).toEqual([typed]);
  });
});
