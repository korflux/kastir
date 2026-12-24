/** Regras puras da árvore de pastas (Páginas e Mídia), sem React. */

type FolderNode = { id: string; name: string; parentId: string | null };

/** A pasta e todas as que estão dentro dela. */
export function collectFolderSubtreeIds(
  rootId: string,
  folders: readonly Pick<FolderNode, "id" | "parentId">[],
): Set<string> {
  const subtree = new Set([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const folder of folders) {
      if (
        folder.parentId &&
        subtree.has(folder.parentId) &&
        !subtree.has(folder.id)
      ) {
        subtree.add(folder.id);
        changed = true;
      }
    }
  }
  return subtree;
}

/** Da raiz até a pasta; para num ciclo em vez de repetir. */
export function folderAncestry<T extends FolderNode>(
  folderId: string | null,
  folders: readonly T[],
): T[] {
  const path: T[] = [];
  let current = folders.find((folder) => folder.id === folderId);
  while (current && !path.includes(current)) {
    path.unshift(current);
    const parentId: string | null = current.parentId;
    current = folders.find((folder) => folder.id === parentId);
  }
  return path;
}

/** Caminho legível, como "Loja / Promoções". */
export const folderPath = (folderId: string, folders: readonly FolderNode[]) =>
  folderAncestry(folderId, folders)
    .map((folder) => folder.name)
    .join(" / ");
