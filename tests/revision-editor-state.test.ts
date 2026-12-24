import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import {
  attachExpectedUpdatedAt,
  draftRowState,
  getEditorHeaderState,
  isNothingToPublishRefusal,
  isOptimisticSaveConflict,
  turnOn,
  turnOnNoticeKey,
  type EditorStateInput,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";

describe("getEditorHeaderState", () => {
  const flags = [false, true];

  // Salvar só com edição na tela; Publicar com qualquer coisa que o ar ainda não mostra.
  it.each([
    { live: false, saved: false, dirty: false, save: false, publish: true },
    { live: false, saved: true, dirty: true, save: true, publish: true },
    { live: true, saved: false, dirty: false, save: false, publish: false },
    { live: true, saved: false, dirty: true, save: true, publish: true },
    { live: true, saved: true, dirty: false, save: false, publish: true },
    { live: true, saved: true, dirty: true, save: true, publish: true },
  ])(
    "no ar: $live, salvo sem publicar: $saved, edição: $dirty",
    ({ live, saved, dirty, save, publish }) => {
      expect(
        getEditorHeaderState({
          live,
          hasUnpublishedChanges: saved,
          isDirty: dirty,
          inspecting: false,
        }),
      ).toEqual({
        unsaved: dirty,
        canSave: save,
        canPublish: publish,
        paused: false,
      });
    },
  );

  it("comparar pausa a barra sem esconder a edição não salva", () => {
    for (const live of flags)
      for (const isDirty of flags) {
        const input: EditorStateInput = {
          live,
          isDirty,
          hasUnpublishedChanges: false,
          inspecting: true,
        };
        expect(getEditorHeaderState(input)).toMatchObject({
          paused: true,
          unsaved: isDirty,
        });
      }
  });
});

describe("draftRowState", () => {
  it("marks the Draft row as unsaved, not published, or same as live/published", () => {
    const saved = {
      live: true,
      hasPublishedRevision: true,
      hasUnpublishedChanges: false,
    };
    expect(draftRowState({ ...saved, isDirty: true })).toBe("draftUnsaved");
    // Edição na tela vence qualquer estado salvo.
    expect(
      draftRowState({
        isDirty: true,
        live: false,
        hasPublishedRevision: false,
        hasUnpublishedChanges: true,
      }),
    ).toBe("draftUnsaved");
    expect(
      draftRowState({
        isDirty: false,
        live: true,
        hasPublishedRevision: true,
        hasUnpublishedChanges: true,
      }),
    ).toBe("draftUnpublished");
    expect(
      draftRowState({
        isDirty: false,
        live: false,
        hasPublishedRevision: false,
        hasUnpublishedChanges: false,
      }),
    ).toBe("draftUnpublished");
    // Salvo e igual à versão publicada guardada: "igual ao ar" só com o item no ar.
    expect(draftRowState({ ...saved, isDirty: false })).toBe("draftSameAsLive");
  });

  it("says 'same as published' (never 'same as live') when the item is offline", () => {
    expect(
      draftRowState({
        isDirty: false,
        live: false,
        hasPublishedRevision: true,
        hasUnpublishedChanges: false,
      }),
    ).toBe("draftSameAsPublished");
    // Fora do ar com diferença salva continua "não publicado"; com edição, "não salvo".
    expect(
      draftRowState({
        isDirty: false,
        live: false,
        hasPublishedRevision: true,
        hasUnpublishedChanges: true,
      }),
    ).toBe("draftUnpublished");
    expect(
      draftRowState({
        isDirty: true,
        live: false,
        hasPublishedRevision: true,
        hasUnpublishedChanges: false,
      }),
    ).toBe("draftUnsaved");
  });
});

/* -------------------------------------------------------------------------- */
/* Ligar o switch                                                              */
/* -------------------------------------------------------------------------- */

/** Erro no formato que `requestJson` dos editores lança: Error com `code` do envelope da API. */
function apiError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

const NO_CHANGES = apiError("INVALID_STATE", "Page has no unpublished changes");

describe("isNothingToPublishRefusal", () => {
  it("recognises only the INVALID_STATE 'no unpublished changes' refusal", () => {
    expect(
      isNothingToPublishRefusal(
        "INVALID_STATE",
        "Page has no unpublished changes",
      ),
    ).toBe(true);
    expect(
      isNothingToPublishRefusal(
        "INVALID_STATE",
        "Script has no unpublished changes",
      ),
    ).toBe(true);
    // Mesma família de código, outra recusa: ativar não resolve.
    expect(
      isNothingToPublishRefusal(
        "INVALID_STATE",
        "Page has no published revision",
      ),
    ).toBe(false);
    expect(
      isNothingToPublishRefusal("CONFLICT", "Page has no unpublished changes"),
    ).toBe(false);
    expect(isNothingToPublishRefusal(undefined, undefined)).toBe(false);
    expect(isNothingToPublishRefusal("INVALID_STATE", undefined)).toBe(false);
  });

  it("matches the exact refusal the Pages and Scripts lifecycles throw on Publish", () => {
    // O cliente depende desta frase para decidir ativar: reescrevê-la no servidor
    // faria "ligar" mostrar erro em vez de voltar a versão ao ar. A recusa mora nos
    // lifecycles (`publish` de cada módulo), que os Services apenas delegam.
    const sources = [
      "lib/Modules/Pages/lifecycle.ts",
      "lib/Modules/CustomCode/lifecycle.ts",
    ].map((path) => readFileSync(path, "utf8"));
    const messages = sources.map(
      (source) =>
        source.match(
          /"INVALID_STATE",\s*"((?:Page|Script) has no unpublished changes)"/,
        )?.[1],
    );

    expect(messages).toEqual([
      "Page has no unpublished changes",
      "Script has no unpublished changes",
    ]);
    for (const message of messages) {
      expect(isNothingToPublishRefusal("INVALID_STATE", message)).toBe(true);
    }
  });
});

describe("turnOn", () => {
  const item = { id: "page-1" };

  it("publishes the saved draft without saving when there is no edit, and never activates", async () => {
    const publish = vi.fn(async () => item);
    const activate = vi.fn(async () => item);

    const result = await turnOn({ publish, activate });

    expect(result).toEqual({
      saved: false,
      outcome: "published",
      resource: item,
    });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(null);
    expect(activate).not.toHaveBeenCalled();
  });

  it("saves the edit first and hands the saved item to publish", async () => {
    const calls: string[] = [];
    const saved = { id: "new-page-id" };
    const save = vi.fn(async () => {
      calls.push("save");
      return saved;
    });
    const publish = vi.fn(async (current: typeof saved | null) => {
      calls.push("publish");
      expect(current).toBe(saved);
      return { id: "published" };
    });
    const activate = vi.fn(async () => item);

    const result = await turnOn({ save, publish, activate });

    expect(calls).toEqual(["save", "publish"]);
    expect(result).toEqual({
      saved: true,
      outcome: "published",
      resource: { id: "published" },
    });
    expect(activate).not.toHaveBeenCalled();
  });

  it("publishes nothing when the save fails (the caller already showed the error)", async () => {
    const save = vi.fn(async () => null);
    const publish = vi.fn(async () => item);
    const activate = vi.fn(async () => item);

    await expect(turnOn({ save, publish, activate })).resolves.toBeNull();

    expect(publish).not.toHaveBeenCalled();
    expect(activate).not.toHaveBeenCalled();
  });

  it("activates only after the recognised refusal, publish first and once", async () => {
    const calls: string[] = [];
    const publish = vi.fn(async () => {
      calls.push("publish");
      throw NO_CHANGES;
    });
    const activate = vi.fn(async () => {
      calls.push("activate");
      return { id: "reactivated" };
    });

    const result = await turnOn({ publish, activate });

    expect(calls).toEqual(["publish", "activate"]);
    expect(result).toEqual({
      saved: false,
      outcome: "activated",
      resource: { id: "reactivated" },
    });
  });

  it("activates the item that was just saved when the saved edit equals the published version", async () => {
    const saved = { id: "saved" };
    const activate = vi.fn(
      async (current: typeof saved | null) => current ?? item,
    );

    const result = await turnOn({
      save: async () => saved,
      publish: async () => {
        throw NO_CHANGES;
      },
      activate,
    });

    expect(activate).toHaveBeenCalledWith(saved);
    expect(result).toEqual({
      saved: true,
      outcome: "activated",
      resource: saved,
    });
  });

  it("propagates any other publish error untouched and does not activate", async () => {
    const refusals = [
      apiError("INVALID_STATE", "Page has no published revision"),
      apiError("CONFLICT", "Page was updated by another request"),
      apiError("VALIDATION_ERROR", "Media is not ready"),
      apiError("INTERNAL_ERROR", "Unable to complete the page operation"),
      new Error("Failed to fetch"),
    ];
    for (const error of refusals) {
      const activate = vi.fn(async () => item);
      await expect(
        turnOn({
          publish: async () => {
            throw error;
          },
          activate,
        }),
      ).rejects.toBe(error);
      expect(activate).not.toHaveBeenCalled();
    }
  });

  it("propagates an activate error after the refusal", async () => {
    const failure = apiError("NOT_FOUND", "Page not found");

    await expect(
      turnOn({
        publish: async () => {
          throw NO_CHANGES;
        },
        activate: async () => {
          throw failure;
        },
      }),
    ).rejects.toBe(failure);
  });

  it("keeps a failed publish after a successful save visible: the draft stays saved and the error surfaces", async () => {
    const failure = apiError("VALIDATION_ERROR", "Media is not ready");
    const save = vi.fn(async () => item);

    await expect(
      turnOn({
        save,
        publish: async () => {
          throw failure;
        },
        activate: async () => item,
      }),
    ).rejects.toBe(failure);

    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("turnOnNoticeKey", () => {
  it("tells what actually happened: saved and published, published, or back live", () => {
    expect(turnOnNoticeKey({ saved: true, outcome: "published" })).toBe(
      "noticeSavedAndPublished",
    );
    expect(turnOnNoticeKey({ saved: false, outcome: "published" })).toBe(
      "noticePublished",
    );
    expect(turnOnNoticeKey({ saved: false, outcome: "activated" })).toBe(
      "noticeBackLive",
    );
    // Ativar nunca publica: mesmo após salvar, o aviso não afirma "publicado".
    expect(turnOnNoticeKey({ saved: true, outcome: "activated" })).toBe(
      "noticeBackLive",
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Salvar com versão otimista                                                  */
/* -------------------------------------------------------------------------- */

describe("save with the optimistic version", () => {
  it("attaches expectedUpdatedAt only when the draft already has a timestamp", () => {
    expect(
      attachExpectedUpdatedAt({ title: "Home" }, "2026-08-13T12:00:00.000Z"),
    ).toEqual({
      title: "Home",
      expectedUpdatedAt: "2026-08-13T12:00:00.000Z",
    });
    expect(attachExpectedUpdatedAt({ title: "Home" }, null)).toEqual({
      title: "Home",
    });
  });

  it("treats a stale Save as a version conflict, not a slug clash", () => {
    expect(
      isOptimisticSaveConflict(
        "CONFLICT",
        "Page was updated by another request",
      ),
    ).toBe(true);
    expect(
      isOptimisticSaveConflict(
        "CONFLICT",
        "Script was updated by another request",
      ),
    ).toBe(true);
    expect(
      isOptimisticSaveConflict("CONFLICT", "Page slug is already in use"),
    ).toBe(false);
    expect(isOptimisticSaveConflict("VALIDATION_ERROR", "nope")).toBe(false);
  });
});
