"use client";

import { useCallback, useEffect, useRef } from "react";

import { useMutationLock } from "@/components/Shared/mutationLock";
import type { NoticeOptions } from "@/components/Shared/useDismissibleNotice";
import type { PanelDictionary } from "@/lib/i18n/panel";
import type { BulkResult } from "@/lib/Modules/Shared/Bulk";
import { requestJson, type ApiError } from "@/lib/requestJson";

/** Preenche as contagens das mensagens de lote. */
export function formatBulkCopy(
  template: string,
  values: Record<string, number>,
): string {
  return Object.entries(values).reduce(
    (copy, [key, value]) => copy.replace(`{${key}}`, String(value)),
    template,
  );
}

type Notice = { message: string; options?: NoticeOptions };

/**
 * Mutações das listagens (Páginas, Scripts, Split tests e Mídia): uma por vez, com erro na faixa,
 * recarga da lista e só então o aviso, para ele nunca anunciar um estado que a tela ainda não mostra.
 *
 * `run` serve a uma ação qualquer; `runBulk` fala com o endpoint de lote do módulo, onde parte dos
 * itens pode falhar: os que falham continuam marcados para tentar de novo, e o "Desfazer" do aviso
 * recebe só os que deram certo.
 */
export function useListActions({
  bulkCopy,
  bulkPath,
  clearNotice,
  deselect,
  errorFallback,
  reload,
  setError,
  showNotice,
}: {
  bulkCopy: PanelDictionary["bulk"];
  bulkPath: string;
  /** O aviso anterior sai quando outra ação começa: o "Desfazer" dele já não vale. */
  clearNotice: () => void;
  /** Tira da seleção os itens que mudaram de lugar. */
  deselect: (ids: string[]) => void;
  errorFallback: string;
  reload: () => Promise<unknown>;
  setError: (message: string | null) => void;
  showNotice: (message: string, options?: NoticeOptions) => void;
}) {
  const lock = useMutationLock();
  const { start, finish } = lock;
  // O "Desfazer" pode rodar depois de trocar de filtro; recarrega a lista de agora, não a de antes.
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  const run = useCallback(
    async <T>(
      key: string,
      call: () => Promise<T>,
      options: {
        deselect?: string[];
        notice?: (result: T) => Notice | null;
      } = {},
    ): Promise<boolean> => {
      if (!start(key)) return false;
      setError(null);
      clearNotice();
      try {
        const result = await call();
        if (options.deselect) deselect(options.deselect);
        await reloadRef.current();
        const notice = options.notice?.(result);
        if (notice) showNotice(notice.message, notice.options);
        return true;
      } catch (error) {
        setError((error as ApiError).message || errorFallback);
        return false;
      } finally {
        finish();
      }
    },
    [start, finish, setError, clearNotice, deselect, showNotice, errorFallback],
  );

  const runBulk = useCallback(
    async (
      payload: { action: string; ids: string[] } & Record<string, unknown>,
      notice?: (okIds: string[]) => Notice,
    ): Promise<boolean> => {
      let failure: string | null = null;
      const done = await run(
        `bulk:${payload.action}`,
        async () => {
          const result = await requestJson<BulkResult>(bulkPath, {
            method: "POST",
            body: JSON.stringify(payload),
          });
          deselect(result.ok);
          if (result.failed.length) {
            failure = result.ok.length
              ? formatBulkCopy(bulkCopy.partial, {
                  ok: result.ok.length,
                  failed: result.failed.length,
                })
              : bulkCopy.failed;
          }
          return result.ok;
        },
        {
          notice: (ok) =>
            !ok.length
              ? null
              : (notice?.(ok) ??
                (failure
                  ? null
                  : {
                      message: formatBulkCopy(bulkCopy.success, {
                        count: ok.length,
                      }),
                    })),
        },
      );
      // Depois da recarga, que limpa a faixa de erro ao começar.
      if (failure) setError(failure);
      return done;
    },
    [run, bulkPath, bulkCopy, deselect, setError],
  );

  return {
    beginMutation: start,
    busyAction: lock.busyAction,
    finishMutation: finish,
    isBusy: lock.isBusy,
    run,
    runBulk,
  };
}
