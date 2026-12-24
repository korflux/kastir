/**
 * Prévia embutida no painel (modo Página do editor e botão "Ver" da lista), em duas metades:
 *
 *   GET  devolve a moldura: um documento mínimo, com a CSP da prévia e origem opaca, que espera
 *        o HTML por `postMessage`. É o único documento de prévia que aceita iframe.
 *   POST compila o rascunho (o texto ainda não salvo, quando enviado) e devolve `{ html }`. Não
 *        grava nada.
 *
 * Por que não um passo só: `srcdoc` e `blob:` herdam a CSP do painel, que bloqueia os scripts da
 * página; e um `<form target>` chega com `Origin: null` (o painel usa `no-referrer`), o que
 * exigiria afrouxar a conferência de origem das mutações. Quem junta as metades é `PagePreview`.
 */
import { NextResponse } from "next/server";

import { getPageApiContext, pageApiError } from "@/lib/Modules/Pages/Api";
import { EMBEDDED_PREVIEW_HEADERS } from "@/lib/Modules/Pages/PreviewHeaders";
import { isPreviewRequestAllowed } from "@/lib/Modules/Pages/PreviewRateLimit";
import { pageService } from "@/lib/Modules/Pages/Service";
import {
  PANEL_EDITOR_BODY_MAX_BYTES,
  panelMutationBodyErrorResponse,
  readPanelMutationJson,
  requireTrustedPanelMutation,
} from "@/lib/Modules/Panel/MutationSecurity";

export const dynamic = "force-dynamic";

/**
 * Só aceita HTML do painel que a emoldura (`source` e `origin`). Sem a conferência, outro site
 * poderia abrir esta URL e escrever nela uma página própria sob o domínio da instalação.
 */
const FRAME_HTML = `<!doctype html>
<meta charset="utf-8">
<title>Preview</title>
<script>
(function () {
  var panel = new URL(location.href).origin;
  if (parent === window) return;
  addEventListener("message", function (event) {
    if (event.source !== parent || event.origin !== panel) return;
    if (!event.data || typeof event.data.kastirPreviewHtml !== "string") return;
    document.open();
    document.write(event.data.kastirPreviewHtml);
    document.close();
  });
  parent.postMessage("kastir-preview-ready", panel);
})();
</script>`;

export async function GET(request: Request) {
  if (!(await getPageApiContext(request)))
    return new Response("Unauthorized", { status: 401 });
  return new Response(FRAME_HTML, { headers: EMBEDDED_PREVIEW_HEADERS });
}

export async function POST(request: Request) {
  const gate = await requireTrustedPanelMutation(request);
  if (!gate.ok) return gate.response;

  if (!(await isPreviewRequestAllowed(request, gate.userId))) {
    return NextResponse.json(
      { error: "Too many previews", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  let payload: unknown;
  try {
    payload = await readPanelMutationJson(request, PANEL_EDITOR_BODY_MAX_BYTES);
  } catch (error) {
    return panelMutationBodyErrorResponse(error);
  }

  try {
    const html = await pageService.compileDraftPreview(payload);
    return NextResponse.json(
      { html },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return pageApiError(error);
  }
}
