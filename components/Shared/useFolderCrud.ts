"use client";

import type { FolderEditorValue } from "@/components/Shared/FolderEditorDialog";
import { requestJson, type ApiError } from "@/lib/requestJson";

/**
 * Criar, editar, mover e excluir pastas de Páginas e Mídia, uma mutação por vez. A falha vai para a
 * faixa de erro da tela e é relançada, para o diálogo de quem chamou continuar aberto.
 * Excluir exige a pasta que recebe o conteúdo (`reassignToFolderId`).
 */
export function useFolderCrud({
  basePath,
  beginMutation,
  finishMutation,
  onSuccess,
  setError,
  errorFallback,
}: {
  basePath: string;
  beginMutation: (action: string) => boolean;
  finishMutation: () => void;
  onSuccess: () => Promise<unknown>;
  setError: (message: string | null) => void;
  errorFallback: string;
}) {
  const send = async (
    key: string,
    path: string,
    method: "POST" | "PUT" | "DELETE",
    body: object,
  ) => {
    if (!beginMutation(key)) return;
    setError(null);
    try {
      await requestJson(`${basePath}${path}`, {
        method,
        body: JSON.stringify(body),
      });
      await onSuccess();
    } catch (folderError) {
      setError((folderError as ApiError).message || errorFallback);
      throw folderError;
    } finally {
      finishMutation();
    }
  };

  return {
    createFolder: (value: FolderEditorValue) =>
      send("create-folder", "", "POST", {
        name: value.name,
        color: value.color,
        parentId: value.parentId ?? null,
      }),
    updateFolder: (folder: { id: string }, value: FolderEditorValue) =>
      send("update-folder", `/${folder.id}`, "PUT", {
        name: value.name,
        color: value.color,
      }),
    moveFolder: (folderId: string, newParentId: string | null) =>
      send("move-folder", `/${folderId}`, "PUT", { newParentId }),
    deleteFolder: (folderId: string, reassignToFolderId: string) =>
      send(`delete-folder:${folderId}`, `/${folderId}`, "DELETE", {
        reassignToFolderId,
      }),
  };
}
