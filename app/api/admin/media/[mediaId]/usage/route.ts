import { NextResponse } from "next/server";

import { getMediaApiContext, mediaApiError } from "@/lib/Modules/Media/Api";
import { mediaService } from "@/lib/Modules/Media/Service";
import { findMediaUses } from "@/lib/Modules/Media/Usage";

type RouteContext = { params: Promise<{ mediaId: string }> };

/** Páginas e scripts que usam o arquivo, para o painel de detalhes da mídia. */
export async function GET(request: Request, context: RouteContext) {
  const apiContext = await getMediaApiContext(request);
  if (!apiContext)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { mediaId } = await context.params;
    // Confere que o arquivo existe antes de procurar por um id qualquer no conteúdo.
    const media = await mediaService.getMedia(mediaId);
    return NextResponse.json({ uses: await findMediaUses(media.id) });
  } catch (error) {
    return mediaApiError(error);
  }
}
