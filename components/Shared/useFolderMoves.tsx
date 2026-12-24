"use client";

import { useState } from "react";

import { useListCopy } from "@/components/Shared/ContentList";
import type { EditableFolder } from "@/components/Shared/FolderEditorDialog";
import { MoveToFolderDialog } from "@/components/Shared/MoveToFolderDialog";
import type { useListActions } from "@/components/Shared/useListActions";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson } from "@/lib/requestJson";

/**
 * Mover itens de pasta em Páginas e Mídia: arrastando até a faixa (`move`) ou pelo diálogo
 * (`openDialog`). O "Desfazer" devolve cada item à pasta de onde saiu, mesmo que fossem várias.
 *
 * Um item usa a rota dele, que serve a todos os papéis; vários usam a de lote.
 */
export function useFolderMoves({
  actions,
  bulkPath,
  folders,
  items,
  labels,
  moveOne,
}: {
  actions: ReturnType<typeof useListActions>;
  bulkPath: string;
  folders: readonly EditableFolder[];
  items: readonly { id: string; folderId: string }[];
  labels: PanelDictionary["folders"];
  moveOne: (id: string, folderId: string) => Promise<unknown>;
}) {
  const listCopy = useListCopy();
  const [choosing, setChoosing] = useState<{
    ids: string[];
    bulk: boolean;
  } | null>(null);
  const folderOf = (id: string) =>
    items.find((item) => item.id === id)?.folderId;

  const move = (ids: string[], folderId: string, bulk = false) => {
    const origins = new Map<string, string[]>();
    for (const id of ids) {
      const origin = folderOf(id);
      if (!origin || origin === folderId) continue;
      origins.set(origin, [...(origins.get(origin) ?? []), id]);
    }
    if (!origins.size) return;
    const name = folders.find((folder) => folder.id === folderId)?.name ?? "";
    const notice = (moved: string[]) => ({
      message: listCopy.moved.replace("{folder}", () => name),
      options: {
        action: {
          label: listCopy.undo,
          onAction: () =>
            void actions.run("move:undo", async () => {
              for (const [origin, all] of origins) {
                const back = all.filter((id) => moved.includes(id));
                if (!back.length) continue;
                if (bulk) {
                  await requestJson(bulkPath, {
                    method: "POST",
                    body: JSON.stringify({
                      action: "move-folder",
                      ids: back,
                      folderId: origin,
                    }),
                  });
                } else await moveOne(back[0]!, origin);
              }
            }),
        },
      },
    });
    const moving = [...origins.values()].flat();
    void (bulk
      ? actions.runBulk(
          { action: "move-folder", ids: moving, folderId },
          notice,
        )
      : actions.run(`move:${moving[0]}`, () => moveOne(moving[0]!, folderId), {
          notice: () => notice(moving),
        }));
  };

  const origins = new Set(choosing?.ids.map(folderOf));
  return {
    move,
    openDialog: (ids: string[], bulk = false) => setChoosing({ ids, bulk }),
    dialog: choosing ? (
      <MoveToFolderDialog
        currentId={origins.size === 1 ? [...origins][0] : undefined}
        folders={folders}
        labels={labels}
        onClose={() => setChoosing(null)}
        onMove={(folderId) => move(choosing.ids, folderId, choosing.bulk)}
      />
    ) : null,
  };
}
