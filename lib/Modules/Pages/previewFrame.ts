/**
 * Documento da moldura da prévia (`GET /api/admin/pages/preview`): espera o HTML do painel e o
 * escreve em si mesma. Quando o painel manda também `kastirPreviewEdit`, liga a troca de textos e
 * imagens por clique e, no modo Cores, a leitura das cores do ponto clicado.
 *
 * Segurança:
 *   - Só aceita HTML do painel que a emoldura (`source` e `origin`). Sem a conferência, outro site
 *     poderia abrir esta URL e escrever nela uma página própria sob o domínio da instalação.
 *   - A volta usa uma porta privada (`MessagePort`), guardada antes de a página existir: os scripts
 *     da página não a alcançam. Só um clique real (`isTrusted`) começa uma edição.
 *   - O que volta é número e texto puro, que o painel confere e escapa. Nunca HTML.
 *
 * Cores: cada cor do código chega como `var(--kastir-color-N, cor)`. Para saber quais pintam um
 * elemento, cada variável recebe por um instante uma cor que é o próprio número, e o estilo
 * calculado as devolve. Assim quem resolve herança, prioridade e variáveis é o navegador. Trocar
 * a cor na tela é definir a variável.
 *
 * Os ouvintes entram depois do `document.write` porque `document.open` descarta os anteriores.
 * É texto, e não uma função convertida, para o empacotador não injetar auxiliares nela.
 */
const EDITING_SCRIPT = `
function enableEditing(send, edit) {
  var texts = edit.texts, marks = new WeakMap(), active = null, outlines = [];
  var colorMode = Boolean(edit.colorMode), painted = {}, focused = [];
  var SPACE = /[ \\t\\n\\r\\f]+/g;
  function normalize(value) { return value.replace(SPACE, " ").replace(/^ | $/g, ""); }

  // Lê e retira as marcas. Roda de novo antes de cada uso: a página pode ainda estar chegando.
  function collect() {
    var walker = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT), found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    found.forEach(function (comment) {
      var match = /^kastir:(text|image):(\\d+)$/.exec(comment.data), node = comment.nextSibling;
      if (!match) return;
      if (node && (match[1] === "text" ? node.nodeType === 3 : node.nodeName === "IMG"))
        marks.set(node, Number(match[2]));
      comment.remove();
    });
  }

  function rectsOf(node) {
    if (node.nodeType === 1) return [node.getBoundingClientRect()];
    var range = document.createRange();
    range.selectNodeContents(node);
    return Array.from(range.getClientRects());
  }

  // Imagem ou texto que está mesmo sob o ponteiro, não o espaço vazio em volta dele.
  function hit(event) {
    var target = event.target;
    if (!target || target.nodeType !== 1 || target.closest("input,textarea,select,svg")) return null;
    if (target.nodeName === "IMG") return target;
    return Array.from(target.childNodes).find(function (node) {
      return node.nodeType === 3 && normalize(node.data) && rectsOf(node).some(function (rect) {
        return event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
      });
    }) || null;
  }

  // Sem marca, ou com o texto trocado por um script da página, não há trecho do código a alterar.
  function editable(node) {
    return marks.has(node) && (node.nodeType === 1 || normalize(node.data) === texts[marks.get(node)]);
  }

  function hideOutline() {
    outlines.forEach(function (outline) { outline.remove(); });
    outlines = [];
  }
  function showOutline(node) { hideOutline(); addOutline(node); }
  function addOutline(node) {
    var rects = rectsOf(node);
    if (!rects.length) return;
    var left = Math.min.apply(null, rects.map(function (r) { return r.left; }));
    var top = Math.min.apply(null, rects.map(function (r) { return r.top; }));
    var right = Math.max.apply(null, rects.map(function (r) { return r.right; }));
    var bottom = Math.max.apply(null, rects.map(function (r) { return r.bottom; }));
    if (right < 0 || bottom < 0 || left > innerWidth || top > innerHeight) return;
    // Uma seção do tamanho da tela teria o contorno fora dela.
    left = Math.max(left, 5);
    top = Math.max(top, 5);
    right = Math.max(left, Math.min(right, document.documentElement.clientWidth - 5));
    bottom = Math.max(top, Math.min(bottom, innerHeight - 5));
    var outline = document.createElement("kastir-outline");
    document.documentElement.append(outline);
    outlines.push(outline);
    outline.style.cssText = "all:initial;position:fixed;pointer-events:none;z-index:2147483647;" +
      "outline:2px solid " + edit.color + ";outline-offset:3px;border-radius:2px;" +
      "left:" + left + "px;top:" + top + "px;width:" + (right - left) + "px;height:" + (bottom - top) + "px";
  }

  function finish(save) {
    if (!active) return;
    var done = active;
    active = null;
    var value = normalize(done.box.textContent);
    var changed = save && value !== texts[done.index];
    done.box.remove();
    done.tail.remove();
    done.node.data = done.before + (changed ? value : done.core) + done.after;
    if (!changed) return;
    texts[done.index] = value;
    send({ type: "text", index: done.index, value: value, y: scrollY });
  }

  // O texto vira uma caixa editável no próprio lugar, com a aparência da página.
  function begin(node, x, y) {
    if (!node.isConnected || !editable(node) || !rectsOf(node).length) return;
    var parts = /^([ \\t\\n\\r\\f]*)([^]*?)([ \\t\\n\\r\\f]*)$/.exec(node.data);
    var box = document.createElement("kastir-text"), tail = document.createTextNode(parts[3]);
    box.setAttribute("contenteditable", "plaintext-only");
    if (box.contentEditable !== "plaintext-only") box.setAttribute("contenteditable", "true");
    box.style.cssText = "cursor:text;user-select:text;-webkit-user-select:text;white-space:pre-wrap;" +
      "caret-color:" + edit.color + ";outline:2px solid " + edit.color + ";outline-offset:3px;border-radius:2px";
    box.textContent = normalize(parts[2]);
    active = { node: node, index: marks.get(node), box: box, tail: tail, before: parts[1], core: parts[2], after: parts[3] };
    node.data = parts[1];
    node.after(box, tail);
    hideOutline();
    box.addEventListener("blur", function () { finish(true); });
    box.focus({ preventScroll: true });
    var caret = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
    var selection = getSelection();
    if (caret && box.contains(caret.startContainer)) {
      selection.removeAllRanges();
      selection.addRange(caret);
    } else {
      selection.selectAllChildren(box);
      selection.collapseToEnd();
    }
  }

  function paint(index, value) {
    var root = document.documentElement.style, name = "--kastir-color-" + index;
    if (value) root.setProperty(name, value); else root.removeProperty(name);
  }

  // Roda \`read\` com cada cor valendo o próprio número. Nada chega a aparecer na tela.
  function withNumbers(read) {
    var style = document.createElement("style"), index;
    // Transição atrasaria a cor calculada; \`pointer-events\` esconderia películas do clique.
    style.textContent = "*,*::before,*::after{transition:none!important;pointer-events:auto!important}";
    document.head.append(style);
    for (index = 0; index < edit.colors; index += 1)
      paint(index, "#" + (0xfd0000 + index).toString(16));
    try {
      return read();
    } finally {
      for (index = 0; index < edit.colors; index += 1) paint(index, painted[index]);
      // Recalcula ainda sem transição, para a volta também não ser animada.
      void document.documentElement.offsetHeight;
      style.remove();
    }
  }

  // Cores de um elemento (ou do ::before/::after dele), da frente para o fundo.
  function colorsOf(element, pseudo) {
    var style = getComputedStyle(element, pseudo), found = [];
    if (pseudo && (!style.content || style.content === "none" || style.content === "normal")) return found;
    function add(role, value) {
      var match, pattern = /rgba?\\(253, (\\d+), (\\d+)\\)/g;
      while ((match = pattern.exec(value || ""))) {
        var index = Number(match[1]) * 256 + Number(match[2]);
        if (index < edit.colors) found.push({ index: index, role: role });
      }
    }
    var hasText = pseudo ? style.content.length > 2 :
      /^(INPUT|TEXTAREA|SELECT)$/.test(element.nodeName) ||
      Array.from(element.childNodes).some(function (node) { return node.nodeType === 3 && normalize(node.data); });
    if (element.namespaceURI === "http://www.w3.org/2000/svg") {
      add("icon", style.fill);
      add("icon", style.stroke);
      return found;
    }
    if (hasText) add("text", style.color);
    ["Top", "Right", "Bottom", "Left"].forEach(function (side) {
      if (parseFloat(style["border" + side + "Width"])) add("border", style["border" + side + "Color"]);
    });
    add("shadow", style.boxShadow);
    if (hasText) add("shadow", style.textShadow);
    var before = found.length;
    add("gradient", style.backgroundImage);
    add("background", style.backgroundColor);
    // Fundo que não vem do código, ou imagem: o painel não pode calcular o contraste através dele.
    if ((found.length === before && !/^(rgba\\(0, 0, 0, 0\\)|transparent|)$/.test(style.backgroundColor)) ||
        /url\\(/.test(style.backgroundImage) || /^(IMG|VIDEO|CANVAS|IFRAME)$/.test(element.nodeName))
      found.push({ index: -1, role: "other" });
    return found;
  }

  function kindOf(element) {
    if (element.closest("button,a,[role=button],input[type=submit]")) return "button";
    if (element.closest("h1,h2,h3,h4,h5,h6")) return "title";
    return /^(HTML|BODY)$/.test(element.nodeName) ? "page" : "block";
  }

  function shown(element) {
    return !element.checkVisibility ||
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  // Tudo o que pinta o ponto, inclusive o que está coberto.
  function readPoint(x, y) {
    var target = document.elementFromPoint(x, y), rect = target && target.getBoundingClientRect();
    // O balão do painel abre fora de um item pequeno, para não cobri-lo; numa área grande, no clique.
    var small = rect && rect.height < 120;
    focused = [];
    hideOutline();
    var seen = {}, items = [], image = -1;
    withNumbers(function () {
      document.elementsFromPoint(x, y).filter(shown).forEach(function (element) {
        if (image < 0 && element.nodeName === "IMG" && marks.has(element)) image = marks.get(element);
        var own = colorsOf(element), kind = kindOf(element);
        function isText(color) { return color.role === "text"; }
        own.filter(isText).concat(
          colorsOf(element, "::after"), colorsOf(element, "::before"),
          own.filter(function (color) { return !isText(color); })
        ).forEach(function (color) {
          var key = color.index + color.role + kind;
          if (color.index >= 0 && seen[key]) return;
          seen[key] = true;
          items.push({ index: color.index, role: color.role, on: kind });
        });
      });
    });
    send({ type: "colors", items: items.slice(0, 30), image: image, y: scrollY,
      x: x, top: small ? rect.top : y, bottom: small ? rect.bottom : y });
  }

  // Contorna quem usa as cores escolhidas.
  function focusColors(indexes) {
    var wanted = {};
    indexes.forEach(function (index) { wanted[index] = true; });
    hideOutline();
    focused = !indexes.length ? [] : withNumbers(function () {
      return Array.from(document.querySelectorAll("*")).slice(0, 5000).filter(function (element) {
        return shown(element) && element.getClientRects().length &&
          [null, "::before", "::after"].some(function (pseudo) {
            return colorsOf(element, pseudo).some(function (color) { return wanted[color.index]; });
          });
      });
    });
    drawFocused();
  }
  function drawFocused() {
    hideOutline();
    focused.slice(0, 60).forEach(addOutline);
  }

  addEventListener("click", function (event) {
    if (!event.isTrusted) return;
    if (colorMode) {
      event.preventDefault();
      event.stopImmediatePropagation();
      collect();
      return readPoint(event.clientX, event.clientY);
    }
    var link = event.target.closest && event.target.closest("a[href]");
    if (link && link.getAttribute("href").charAt(0) !== "#") event.preventDefault();
    if (active && active.box.contains(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    collect();
    var node = hit(event);
    if (!node) return;
    // Clicar no texto de um link é editar, não sair do lugar.
    if (link) event.preventDefault();
    if (!editable(node)) return send({ type: "locked" });
    if (node.nodeType === 1) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return send({ type: "image", index: marks.get(node), y: scrollY });
    }
    // A página reage antes (abre a aba, o acordeão); depois o texto clicado é editado.
    setTimeout(function () { finish(true); begin(node, event.clientX, event.clientY); });
  }, true);

  function onKey(event) {
    if (!active || !active.box.contains(event.target)) return;
    // Atalhos da página não valem enquanto se escreve.
    event.stopImmediatePropagation();
    if (event.isComposing) return;
    // Dentro de um botão, o espaço acionaria o botão em vez de escrever.
    var space = event.key === " " && active.box.closest("button,summary");
    if (space) event.preventDefault();
    if (event.type !== "keydown") return;
    if (space) document.execCommand("insertText", false, " ");
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      finish(event.key === "Enter");
    }
  }
  addEventListener("keydown", onKey, true);
  addEventListener("keyup", onKey, true);

  addEventListener("mousemove", function (event) {
    if (active) return;
    if (colorMode) {
      if (!focused.length && event.target.nodeType === 1) showOutline(event.target);
      return;
    }
    var node = hit(event);
    if (node && editable(node)) showOutline(node); else hideOutline();
  }, { capture: true, passive: true });
  addEventListener("scroll", drawFocused, { capture: true, passive: true });
  addEventListener("resize", drawFocused);
  // O balão do painel acompanha o ponto clicado.
  addEventListener("scroll", function () {
    if (colorMode) send({ type: "scroll", y: scrollY });
  }, { passive: true });

  function settle() {
    collect();
    if (edit.y) scrollTo({ top: edit.y, behavior: "instant" });
  }
  settle();
  addEventListener("DOMContentLoaded", settle);

  // Pedidos do painel, pela mesma porta privada.
  return function receive(message) {
    if (message.type === "mode") {
      finish(true);
      colorMode = message.colors;
      focused = [];
      hideOutline();
    } else if (message.type === "focus") {
      focusColors(message.indexes);
    } else if (message.type === "paint") {
      message.colors.forEach(function (color) {
        painted[color.index] = color.value;
        paint(color.index, color.value);
      });
    }
  };
}`;

export const PREVIEW_FRAME_HTML = `<!doctype html>
<meta charset="utf-8">
<title>Preview</title>
<script>
(function () {
  var panel = new URL(location.href).origin;
  if (parent === window) return;
${EDITING_SCRIPT}
  addEventListener("message", function (event) {
    if (event.source !== parent || event.origin !== panel) return;
    if (!event.data || typeof event.data.kastirPreviewHtml !== "string") return;
    var edit = event.data.kastirPreviewEdit, port = event.ports[0];
    var send = port && port.postMessage.bind(port);
    document.open();
    document.write(event.data.kastirPreviewHtml);
    document.close();
    if (!edit || !send) return;
    var receive = enableEditing(send, edit);
    port.onmessage = function (message) { receive(message.data); };
  });
  parent.postMessage("kastir-preview-ready", panel);
})();
</script>`;
