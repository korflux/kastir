"use client";

import { useState } from "react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { FolderFilter } from "@/components/Shared/FolderFilter";
import { collectFolderSubtreeIds } from "@/components/Shared/FolderTree";
import { SelectChevron } from "@/components/Shared/SelectChevron";
import { useFolderCrud } from "@/components/Shared/useFolderCrud";
import type {
  FolderCopy,
  FolderDto,
  MediaCopy,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import { mediaFolderPath } from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";

/** Filtro de pasta da Mídia, com o CRUD de pastas e a confirmação de exclusão com realocação. */
export function MediaFolderFilter({
  busyAction,
  dictionary,
  folderDictionary,
  folders,
  mediaFolderIds,
  selectedFolderId,
  onBeginMutation,
  onFinishMutation,
  onError,
  onRefresh,
  onSelect: selectFolder,
}: {
  busyAction: string | null;
  dictionary: MediaCopy;
  folderDictionary: FolderCopy;
  folders: FolderDto[];
  mediaFolderIds: string[];
  selectedFolderId: string | null;
  onBeginMutation: (action: string) => boolean;
  onFinishMutation: () => void;
  onError: (message: string | null) => void;
  onRefresh: () => Promise<void>;
  onSelect: (folderId: string | null) => void;
}) {
  const [deleteDraft, setDeleteDraft] = useState<{
    id: string;
    reassignToFolderId: string;
    needsReassignment: boolean;
  } | null>(null);

  const { createFolder, updateFolder, moveFolder, deleteFolder } =
    useFolderCrud({
      basePath: "/api/admin/media/folders",
      beginMutation: onBeginMutation,
      finishMutation: onFinishMutation,
      onSuccess: onRefresh,
      setError: onError,
      errorFallback: dictionary.error,
    });

  /** Prepara o destino de realocação e nunca permite apagar a pasta Base. */
  const requestDeleteFolder = (folder: FolderDto) => {
    if (folder.isBase) return;
    const subtree = collectFolderSubtreeIds(folder.id, folders);
    const hasContent = mediaFolderIds.some((folderId) => subtree.has(folderId));
    const baseId = folders.find((item) => item.isBase)?.id ?? "";
    const defaultTarget =
      folders.find((item) => item.id !== folder.id && !subtree.has(item.id))
        ?.id ?? baseId;
    if (!defaultTarget) return;
    setDeleteDraft({
      id: folder.id,
      reassignToFolderId: hasContent ? defaultTarget : baseId,
      needsReassignment: hasContent,
    });
  };

  /** Confirma o soft delete e limpa a seleção se a pasta ativa foi removida. */
  const confirmDeleteFolder = async () => {
    if (!deleteDraft?.reassignToFolderId) return;
    try {
      await deleteFolder(deleteDraft.id, deleteDraft.reassignToFolderId);
      selectFolder(null);
    } finally {
      setDeleteDraft(null);
    }
  };

  return (
    <>
      <FolderFilter
        allLabel={dictionary.allFolders}
        busy={Boolean(busyAction)}
        createMode="sub-or-root"
        currentPath={
          selectedFolderId ? mediaFolderPath(selectedFolderId, folders) : ""
        }
        folders={folders}
        labels={folderDictionary}
        selectedFolderId={selectedFolderId}
        title={dictionary.folders}
        onCreate={createFolder}
        onDelete={requestDeleteFolder}
        onMove={moveFolder}
        onSelect={selectFolder}
        onUpdate={updateFolder}
      />

      <ConfirmDialog
        busy={Boolean(busyAction)}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={folderDictionary.delete}
        destructive
        description={
          deleteDraft?.needsReassignment
            ? folderDictionary.reassignHint
            : dictionary.confirmFolderDeleteDescription
        }
        open={Boolean(deleteDraft)}
        title={dictionary.confirmFolderDeleteTitle}
        onConfirm={() => void confirmDeleteFolder()}
        onOpenChange={(open) => {
          if (!open && !busyAction) setDeleteDraft(null);
        }}
      >
        {deleteDraft?.needsReassignment ? (
          <label className="block space-y-1 text-sm">
            <span>{folderDictionary.reassignTo}</span>
            <div className="relative">
              <select
                name="reassign-folder"
                className="border-input bg-background w-full appearance-none rounded-lg border py-2 pr-8 pl-3 text-sm"
                value={deleteDraft.reassignToFolderId}
                onChange={(event) =>
                  setDeleteDraft((current) =>
                    current
                      ? { ...current, reassignToFolderId: event.target.value }
                      : current,
                  )
                }
              >
                {folders
                  .filter(
                    (folder) =>
                      !collectFolderSubtreeIds(deleteDraft.id, folders).has(
                        folder.id,
                      ),
                  )
                  .map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {mediaFolderPath(folder.id, folders)}
                    </option>
                  ))}
              </select>
              <SelectChevron />
            </div>
          </label>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
