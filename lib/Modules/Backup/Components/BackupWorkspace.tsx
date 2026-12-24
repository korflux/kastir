"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  BACKUP_AUTO_INTERVAL_DAYS_MAX,
  RESTORE_CONFIRMATION_PHRASE,
} from "@/lib/Modules/Backup/constants";
import type { BackupJobRecord, SnapshotMeta } from "@/lib/Modules/Backup/Types";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

type BackupCopy = PanelDictionary["backup"];

export type BackupAutoScheduleState = {
  enabled: boolean;
  intervalDays: number;
  hour: number;
  minute: number;
  timezone: string;
  /** Presente na resposta do POST schedule; ausente no GET. */
  schedulerApplied?: boolean;
};

type Props = {
  copy: BackupCopy;
  initialSnapshots: SnapshotMeta[];
  initialSchedule: BackupAutoScheduleState;
  formatSettings?: Partial<PanelFormatSettings>;
  locale?: string;
};

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function timeValue(hour: number, minute: number) {
  return `${pad2(hour)}:${pad2(minute)}`;
}

/**
 * Seção Backup de Configurações: fazer agora, lista dos guardados, agendamento e importação.
 * Restaurar pede a frase escrita no diálogo; importar a pede no próprio formulário, depois de
 * conferir o arquivo; excluir pede confirmação simples.
 */
export function BackupWorkspace({
  copy,
  initialSnapshots,
  initialSchedule,
  formatSettings,
  locale = "en",
}: Props) {
  const [snapshots, setSnapshots] = useState(initialSnapshots);
  const [job, setJob] = useState<BackupJobRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importConfirmation, setImportConfirmation] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);
  const [sessionEndedFor, setSessionEndedFor] = useState<
    "restore" | "import" | null
  >(null);
  const [targetOrigin, setTargetOrigin] = useState(
    typeof window !== "undefined" ? window.location.origin : "",
  );
  // Form do agendamento automático (estado local até salvar).
  const [scheduleEnabled, setScheduleEnabled] = useState(
    initialSchedule.enabled,
  );
  const [scheduleIntervalDays, setScheduleIntervalDays] = useState(
    String(initialSchedule.intervalDays),
  );
  const [scheduleTime, setScheduleTime] = useState(
    timeValue(initialSchedule.hour, initialSchedule.minute),
  );
  const [scheduleTimezone, setScheduleTimezone] = useState(
    initialSchedule.timezone,
  );
  const [savingSchedule, setSavingSchedule] = useState(false);

  const refreshSnapshots = useCallback(async () => {
    const response = await fetch("/api/admin/backup", { cache: "no-store" });
    const body = await readJson(response);
    if (!response.ok) {
      setError(typeof body.error === "string" ? body.error : copy.error);
      return;
    }
    setSnapshots((body.snapshots as SnapshotMeta[]) ?? []);
    const schedule = body.schedule as BackupAutoScheduleState | undefined;
    if (schedule) {
      setScheduleEnabled(schedule.enabled);
      setScheduleIntervalDays(String(schedule.intervalDays));
      setScheduleTime(timeValue(schedule.hour, schedule.minute));
      setScheduleTimezone(schedule.timezone);
    }
  }, [copy.error]);

  useEffect(() => {
    if (!job || job.status === "ready" || job.status === "failed") return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/admin/backup/jobs/${job.id}`, {
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) {
        clearInterval(timer);
        if (job.kind === "restore" || job.kind === "import") {
          // 401 pós-restore/import = sessões apagadas (sucesso), não falha.
          setSessionEndedFor(job.kind);
          setJob(null);
        } else {
          setError(copy.sessionExpired);
          setJob((prev) =>
            prev
              ? { ...prev, status: "failed", error: copy.sessionExpired }
              : prev,
          );
        }
        return;
      }
      if (!response.ok) return;
      const body = await readJson(response);
      const next = body.job as BackupJobRecord;
      setJob(next);
      if (next.status === "ready") {
        setMessage(
          next.kind === "export"
            ? copy.successExport
            : next.kind === "import"
              ? copy.successImport
              : copy.successRestore,
        );
        void refreshSnapshots();
      }
      if (next.status === "failed") {
        setError(next.error ?? copy.error);
        void refreshSnapshots();
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [job, copy, refreshSnapshots]);

  async function handleExport() {
    setError(null);
    setMessage(null);
    setExporting(true);
    try {
      const response = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "export" }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      setJob(body.job as BackupJobRecord);
    } catch {
      setError(copy.error);
    } finally {
      setExporting(false);
    }
  }

  async function handleStageImport() {
    if (!file) return;
    setError(null);
    setMessage(null);
    setImporting(true);
    try {
      const form = new FormData();
      form.set("file", file);
      if (targetOrigin) form.set("targetOrigin", targetOrigin);
      const response = await fetch("/api/admin/backup/import", {
        method: "POST",
        body: form,
      });
      const body = await readJson(response);
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      setJob(body.job as BackupJobRecord);
    } catch {
      setError(copy.error);
    } finally {
      setImporting(false);
    }
  }

  async function handleConfirmImport() {
    if (!job || job.kind !== "import") return;
    setError(null);
    setImporting(true);
    try {
      const response = await fetch("/api/admin/backup/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          confirmation: importConfirmation,
          targetOrigin: job.dryRun?.targetOrigin ?? targetOrigin,
          sourceOrigin: job.dryRun?.sourceOrigin,
        }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      setJob(body.job as BackupJobRecord);
      setImportConfirmation("");
    } catch {
      setError(copy.error);
    } finally {
      setImporting(false);
    }
  }

  async function handleRestore(snapshotId: string, confirmation: string) {
    setError(null);
    setMessage(null);
    setRestoringId(snapshotId);
    try {
      const [response] = await Promise.all([
        fetch(`/api/admin/backup/snapshots/${snapshotId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmation }),
        }),
        new Promise((resolve) => setTimeout(resolve, 900)),
      ]);
      const body = await readJson(response);
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      setJob(body.job as BackupJobRecord);
      setPendingRestoreId(null);
    } catch {
      setError(copy.error);
    } finally {
      setRestoringId(null);
    }
  }

  async function handleDelete(snapshotId: string) {
    setError(null);
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/admin/backup/snapshots/${snapshotId}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const body = await readJson(response);
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      await refreshSnapshots();
    } catch {
      setError(copy.error);
    } finally {
      setDeleting(false);
      setPendingDeleteId(null);
    }
  }

  async function handleSaveSchedule() {
    setError(null);
    setMessage(null);
    const intervalDays = Number.parseInt(scheduleIntervalDays, 10);
    if (
      !Number.isFinite(intervalDays) ||
      intervalDays < 1 ||
      intervalDays > BACKUP_AUTO_INTERVAL_DAYS_MAX
    ) {
      setError(copy.autoInvalidInterval);
      return;
    }
    // type=time pode devolver HH:MM ou HH:MM:SS conforme o browser.
    const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(scheduleTime);
    if (!match) {
      setError(copy.error);
      return;
    }
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) {
      setError(copy.error);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule",
          enabled: scheduleEnabled,
          intervalDays,
          hour,
          minute,
        }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : copy.error);
        return;
      }
      const schedule = body.schedule as BackupAutoScheduleState | undefined;
      if (schedule) {
        setScheduleEnabled(schedule.enabled);
        setScheduleIntervalDays(String(schedule.intervalDays));
        setScheduleTime(timeValue(schedule.hour, schedule.minute));
        setScheduleTimezone(schedule.timezone);
      }
      setMessage(
        schedule?.schedulerApplied === false
          ? copy.autoSavedSchedulerDeferred
          : copy.autoSaved,
      );
    } catch {
      setError(copy.error);
    } finally {
      setSavingSchedule(false);
    }
  }

  const formatDate = (value: string) =>
    formatPanelDateTime(value, formatSettings, locale);

  return (
    <div className="grid gap-6" data-testid="setup-backup">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">
            {copy.exportDescription}
          </p>
          <Button
            disabled={exporting}
            type="button"
            variant="go"
            onClick={() => void handleExport()}
          >
            {exporting ? copy.exportWorking : copy.createSnapshot}
          </Button>
        </div>
        <p className="border-border bg-card rounded-lg border px-3 py-2 text-sm">
          {copy.exportCredentialsWarning}
        </p>
      </div>

      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-brand text-sm" role="status">
          {message}
        </p>
      ) : null}
      {job ? (
        <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
          <span>
            {copy.jobStatus}: {job.kind} — {job.status}
            {job.progress != null ? ` (${job.progress}%)` : ""}
            {job.dryRun
              ? ` · ${copy.replacements}: ${job.dryRun.replacements}`
              : ""}
          </span>
          {job.kind === "export" && job.status === "ready" && job.snapshotId ? (
            <a
              className="text-primary font-medium underline-offset-4 hover:underline"
              href={`/api/admin/backup/snapshots/${job.snapshotId}`}
            >
              {copy.downloadExport}
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">{copy.historyTitle}</h3>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void refreshSnapshots()}
          >
            {copy.refresh}
          </Button>
        </div>
        {snapshots.length === 0 ? (
          <p className="border-border bg-card text-muted-foreground rounded-2xl border px-4 py-8 text-center text-sm">
            {copy.historyEmpty}
          </p>
        ) : (
          <ul className="divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border">
            {snapshots.map((snap) => (
              <li
                className="flex flex-wrap items-center gap-2 p-4"
                key={snap.id}
              >
                <div className="min-w-0 flex-1 basis-56 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {formatDate(snap.createdAt)}
                    {snap.safety ? (
                      <span
                        className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs"
                        title={copy.recoveryHint}
                      >
                        {copy.recoveryBadge}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs break-words">
                    {(snap.sizeBytes / (1024 * 1024)).toLocaleString(locale, {
                      maximumFractionDigits: 1,
                      minimumFractionDigits: 1,
                    })}{" "}
                    MB · v{snap.kastirVersion} · {snap.origin}
                  </p>
                </div>
                <a
                  className={cn(buttonVariants({ variant: "outline" }))}
                  href={`/api/admin/backup/snapshots/${snap.id}`}
                >
                  <Download aria-hidden />
                  {copy.download}
                </a>
                <Button
                  disabled={restoringId === snap.id}
                  type="button"
                  variant="outline"
                  onClick={() => setPendingRestoreId(snap.id)}
                >
                  {restoringId === snap.id ? copy.restoreWorking : copy.restore}
                </Button>
                <Button
                  aria-label={`${copy.delete}: ${formatDate(snap.createdAt)}`}
                  className="text-destructive"
                  disabled={restoringId === snap.id || deleting}
                  size="icon"
                  title={copy.delete}
                  type="button"
                  variant="ghost"
                  onClick={() => setPendingDeleteId(snap.id)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-4" data-testid="setup-backup-auto">
        <div className="flex items-center justify-between gap-4">
          <label
            className="min-w-0 cursor-pointer text-sm"
            htmlFor="backup-auto-enabled"
          >
            <span className="block font-medium">{copy.autoEnabled}</span>
            <span className="text-muted-foreground text-xs">
              {copy.autoDescription}
            </span>
          </label>
          <Switch
            checked={scheduleEnabled}
            id="backup-auto-enabled"
            onCheckedChange={setScheduleEnabled}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label
              className="text-sm font-medium"
              htmlFor="backup-auto-interval"
            >
              {copy.autoIntervalDays}
            </label>
            <Input
              className="bg-card h-9"
              id="backup-auto-interval"
              inputMode="numeric"
              max={BACKUP_AUTO_INTERVAL_DAYS_MAX}
              min={1}
              step={1}
              type="number"
              value={scheduleIntervalDays}
              onChange={(event) => setScheduleIntervalDays(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="backup-auto-time">
              {copy.autoTime}
            </label>
            <Input
              className="bg-card h-9"
              id="backup-auto-time"
              type="time"
              value={scheduleTime}
              onChange={(event) => setScheduleTime(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-xs">
            {copy.autoTimezone.replace("{timezone}", scheduleTimezone)}
          </p>
          <Button
            disabled={savingSchedule}
            type="button"
            variant="outline"
            onClick={() => void handleSaveSchedule()}
          >
            {savingSchedule ? copy.autoSaving : copy.autoSave}
          </Button>
        </div>
      </div>

      {/* Importar: conferir o arquivo primeiro; a frase escrita libera a substituição. */}
      <div className="border-border grid gap-4 border-t pt-6">
        <div>
          <h3 className="font-medium">{copy.importTitle}</h3>
          <p className="text-muted-foreground mt-1 text-sm">
            {copy.importDescription}
          </p>
        </div>
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="backup-file">
            {copy.importChooseFile}
          </label>
          <Input
            accept=".kastir,.zip,application/zip"
            className="bg-card h-9"
            id="backup-file"
            type="file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="target-origin">
            {copy.targetOrigin}
          </label>
          <Input
            className="bg-card h-9"
            id="target-origin"
            value={targetOrigin}
            onChange={(event) => setTargetOrigin(event.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="confirm-import">
            {copy.confirmationLabel}
          </label>
          <Input
            autoComplete="off"
            className="bg-card h-9"
            id="confirm-import"
            placeholder={copy.restoreConfirmPlaceholder}
            value={importConfirmation}
            onChange={(event) => setImportConfirmation(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!file || importing}
            type="button"
            variant="outline"
            onClick={() => void handleStageImport()}
          >
            {importing ? copy.importWorking : copy.importStage}
          </Button>
          <Button
            disabled={
              !job ||
              job.kind !== "import" ||
              job.status !== "queued" ||
              importConfirmation !== RESTORE_CONFIRMATION_PHRASE ||
              importing
            }
            type="button"
            variant="destructive"
            onClick={() => void handleConfirmImport()}
          >
            {copy.importConfirm}
          </Button>
        </div>
      </div>

      {/* Restore: ConfirmDialog com frase escrita. */}
      <ConfirmDialog
        busy={restoringId !== null}
        busyLabel={copy.restoreWorking}
        cancelLabel={copy.cancel}
        closeLabel={copy.close}
        confirmLabel={copy.restore}
        description={copy.restoreDescription}
        destructive
        expectedText={RESTORE_CONFIRMATION_PHRASE}
        expectedTextLabel={copy.confirmationLabel}
        expectedTextPlaceholder={copy.restoreConfirmPlaceholder}
        open={pendingRestoreId !== null}
        title={copy.restoreTitle}
        onConfirm={async () => {
          if (!pendingRestoreId) return;
          // ConfirmDialog só habilita com frase exata — reenvia a frase canônica.
          await handleRestore(pendingRestoreId, RESTORE_CONFIRMATION_PHRASE);
        }}
        onOpenChange={(open) => {
          if (!open && restoringId === null) setPendingRestoreId(null);
        }}
      />

      <ConfirmDialog
        busy={deleting}
        busyLabel={copy.deleting}
        cancelLabel={copy.cancel}
        closeLabel={copy.close}
        confirmLabel={copy.delete}
        description={copy.deleteDescription}
        destructive
        open={pendingDeleteId !== null}
        title={copy.deleteTitle}
        onConfirm={async () => {
          if (pendingDeleteId) await handleDelete(pendingDeleteId);
        }}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDeleteId(null);
        }}
      />

      <Dialog
        open={sessionEndedFor !== null}
        onOpenChange={(open) => {
          if (!open) setSessionEndedFor(null);
        }}
      >
        <DialogContent closeLabel={copy.close}>
          <DialogHeader>
            <DialogTitle>{copy.sessionEndedTitle}</DialogTitle>
            <DialogDescription>
              {sessionEndedFor === "import"
                ? copy.sessionEndedImportDescription
                : copy.sessionEndedRestoreDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Link
              className={buttonVariants({ variant: "default" })}
              href="/admin/login"
            >
              {copy.goToLogin}
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
