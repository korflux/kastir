/**
 * Leituras de apoio da biblioteca de mídia: quantos arquivos há em cada pasta e onde um arquivo é
 * usado. Só leitura, sem coluna nova: o uso é procurado no conteúdo pelo caminho público do arquivo.
 */
import { prisma } from "@/lib/prisma";

export type MediaUse = {
  type: "PAGE" | "SCRIPT";
  id: string;
  name: string;
};

/** Arquivos diretos de cada pasta; pastas vazias não aparecem. */
export async function countMediaByFolder(): Promise<Record<string, number>> {
  const groups = await prisma.mediaFile.groupBy({
    by: ["folderId"],
    _count: { _all: true },
  });
  return Object.fromEntries(
    groups.map((group) => [group.folderId, group._count._all]),
  );
}

/**
 * Páginas e scripts que citam o arquivo, no rascunho ou na versão publicada: trocar ou excluir afeta
 * os dois. Itens na lixeira ficam de fora.
 *
 * ponytail: busca por texto sem índice (`LIKE`), guardar as referências ao salvar se o site passar de
 * alguns milhares de páginas.
 */
export async function findMediaUses(mediaId: string): Promise<MediaUse[]> {
  const content = { contains: `/uploads/${mediaId}/` };
  const where = {
    deletedAt: null,
    OR: [{ content }, { publishedRevision: { is: { content } } }],
  };
  const [pages, scripts] = await Promise.all([
    prisma.page.findMany({
      where,
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
    prisma.snippet.findMany({
      where,
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return [
    ...pages.map(({ id, title }) => ({
      type: "PAGE" as const,
      id,
      name: title,
    })),
    ...scripts.map(({ id, name }) => ({ type: "SCRIPT" as const, id, name })),
  ];
}
