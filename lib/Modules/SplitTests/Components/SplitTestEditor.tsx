"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Link as LinkIcon,
  Pause,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import {
  RowMenu,
  StatePill,
  useListCopy,
} from "@/components/Shared/ContentList";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { RenameDialog } from "@/components/Shared/RenameDialog";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { Button, buttonVariants } from "@/components/ui/button";
import { SplitTestDestinations } from "@/lib/Modules/SplitTests/Components/SplitTestDestinations";
import type {
  CampaignDetail,
  SplitTestsCopy,
} from "@/lib/Modules/SplitTests/Components/SplitTestsTypes";
import { campaignPublicPath } from "@/lib/Modules/SplitTests/constants";
import { requestJson, type ApiError } from "@/lib/requestJson";

/**
 * Tela de um Split test: nome, estado e as páginas que dividem os acessos. Não há formulário nem botão
 * Salvar: cada ação grava na hora, e nome e endereço mudam no mesmo diálogo da lista.
 *
 * `justCreated` abre esse diálogo na chegada, porque o teste nasce com um nome provisório.
 */
export function SplitTestEditor({
  dictionary,
  campaignId,
  justCreated = false,
  publicOrigin,
}: {
  dictionary: SplitTestsCopy;
  campaignId: string;
  justCreated?: boolean;
  publicOrigin: string;
}) {
  const router = useRouter();
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sucesso some sozinho; erro fica fixo.
  const {
    notice: message,
    show: showMessage,
    clear: clearMessage,
  } = useDismissibleNotice();
  const [deleteCampaignOpen, setDeleteCampaignOpen] = useState(false);
  // O parâmetro só sinaliza a primeira chegada; a URL é limpa para o refresh não repetir o diálogo.
  const [renaming, setRenaming] = useState(justCreated);
  const listCopy = useListCopy();

  /**
   * Única carga da campanha (GET `/api/admin/split-tests/<id>`): serve à montagem do editor e ao
   * "Tentar de novo" e traz a campanha como está na API.
   * `isCurrent` descarta a resposta de um chamador que já não vale; o padrão (sempre vale) é o do
   * retry, que só existe com a tela de erro aberta, sem outra carga em voo. Mesmo padrão do
   * `CustomCodeEditor`.
   */
  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      setLoading(true);
      setError(null);
      try {
        const result = await requestJson<{ campaign: CampaignDetail }>(
          `/api/admin/split-tests/${campaignId}`,
        );
        if (!isCurrent()) return;
        setCampaign(result.campaign);
      } catch (loadError) {
        if (!isCurrent()) return;
        setError((loadError as ApiError).message || dictionary.error);
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [campaignId, dictionary.error],
  );

  // Carga inicial. Strict Mode monta, desmonta e remonta o effect: a chamada fica num microtask
  // e só sai se o cleanup ainda não rodou, então a rede vê um único pedido, e `active` descarta
  // a resposta de uma montagem antiga (ou de outra campanha) pra não sobrescrever a atual. A
  // chamada fora do corpo síncrono do effect também atende o eslint (sem setState síncrono no
  // body do effect).
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load(() => active);
    });
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    if (!justCreated) return;
    router.replace(`/admin/split-tests/${campaignId}`);
  }, [campaignId, justCreated, router]);

  const publicUrl = campaign
    ? `${publicOrigin.replace(/\/$/, "")}${campaignPublicPath(campaign.slug)}`
    : "";

  /** Grava nome, endereço ou estado e adota a resposta; o erro sobe para quem chamou. */
  const updateCampaign = async (input: {
    name?: string;
    slug?: string;
    status?: "ACTIVE" | "PAUSED";
  }) => {
    clearMessage();
    const result = await requestJson<{ campaign: CampaignDetail }>(
      `/api/admin/split-tests/${campaignId}`,
      { method: "PATCH", body: JSON.stringify(input) },
    );
    setCampaign(result.campaign);
    showMessage(dictionary.saved);
  };

  /** Copia a URL pública e mantém falhas de clipboard visíveis no editor. */
  const copyEditorUrl = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      showMessage(listCopy.linkCopied);
    } catch {
      setError(dictionary.error);
    }
  };

  /** Ativa ou pausa; a tela só muda após a confirmação do servidor. */
  const setStatus = async (status: "ACTIVE" | "PAUSED") => {
    setSaving(true);
    setError(null);
    try {
      await updateCampaign({ status });
    } catch (saveError) {
      setError((saveError as ApiError).message || dictionary.error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <p className="text-muted-foreground p-6 text-sm">{dictionary.loading}</p>
    );
  }

  if (!campaign) {
    return (
      // Falha da carga: erro + "Tentar de novo" (refaz a carga única) + volta para a lista.
      <div className="space-y-3 p-6">
        <p className="text-destructive text-sm" role="alert">
          {error ?? dictionary.error}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void load()}>
            {dictionary.retry}
          </Button>
          <Link
            className={buttonVariants({ variant: "outline" })}
            href="/admin/split-tests"
          >
            {dictionary.back}
          </Link>
        </div>
      </div>
    );
  }

  const active = campaign.status === "ACTIVE";

  return (
    <section className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-8 md:py-5 xl:px-10">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          aria-label={dictionary.back}
          className={buttonVariants({ size: "icon", variant: "ghost" })}
          data-tip={dictionary.back}
          href="/admin/split-tests"
        >
          <ArrowLeft aria-hidden className="size-4" />
        </Link>
        <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">
          {campaign.name}
        </h1>
        <StatePill kind="split" row={{ live: active }} />
        <div className="ml-auto flex items-center gap-2">
          <Button
            disabled={saving}
            type="button"
            variant="outline"
            onClick={() => void copyEditorUrl()}
          >
            <LinkIcon aria-hidden className="size-4" />
            {dictionary.copyUrl}
          </Button>
          {active ? null : (
            <Button
              disabled={saving}
              type="button"
              variant="go"
              onClick={() => void setStatus("ACTIVE")}
            >
              <Play aria-hidden className="size-4" />
              {saving ? dictionary.working : dictionary.publish}
            </Button>
          )}
          <RowMenu
            items={[
              {
                key: "rename",
                label: listCopy.rename.title,
                icon: Pencil,
                disabled: saving,
                onSelect: () => setRenaming(true),
              },
              ...(active
                ? [
                    {
                      key: "status",
                      label: dictionary.unpublish,
                      icon: Pause,
                      disabled: saving,
                      onSelect: () => void setStatus("PAUSED"),
                    },
                  ]
                : []),
              {
                key: "trash",
                label: dictionary.moveToTrash,
                icon: Trash2,
                destructive: true,
                disabled: saving,
                onSelect: () => setDeleteCampaignOpen(true),
              },
            ]}
            name={campaign.name}
          />
        </div>
      </header>

      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <p className="text-muted-foreground text-sm">
        {dictionary.splitNote.replace(
          "{count}",
          campaign.totalHits.toLocaleString(),
        )}
      </p>
      <SplitTestDestinations
        busy={saving}
        campaign={campaign}
        campaignId={campaignId}
        dictionary={dictionary}
        onBusyChange={setSaving}
        onCampaignChange={setCampaign}
        onError={setError}
        onSaved={() => showMessage(dictionary.saved)}
      />

      {renaming ? (
        <RenameDialog
          copy={dictionary}
          errorFallback={dictionary.error}
          item={{ name: campaign.name, slug: campaign.slug }}
          prefix={campaignPublicPath("")}
          whenLive={active ? "now" : undefined}
          onClose={() => setRenaming(false)}
          onSave={updateCampaign}
        />
      ) : null}
      <NoticeToast
        action={null}
        closeLabel={dictionary.close}
        notice={message}
        onClose={clearMessage}
      />

      <ConfirmDialog
        open={deleteCampaignOpen}
        title={dictionary.confirmTrashTitle}
        description={dictionary.confirmTrashDescription}
        confirmLabel={dictionary.moveToTrash}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        destructive
        busy={saving}
        onOpenChange={(open) => {
          if (!open) setDeleteCampaignOpen(false);
        }}
        onConfirm={async () => {
          setSaving(true);
          try {
            await requestJson(`/api/admin/split-tests/${campaignId}`, {
              method: "DELETE",
            });
            router.push("/admin/split-tests");
          } catch (deleteError) {
            setError((deleteError as ApiError).message || dictionary.error);
            setSaving(false);
          }
        }}
      />
    </section>
  );
}
