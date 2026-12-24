"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ListFilter, X } from "lucide-react";

import { IconButton } from "@/components/Shared/IconButton";
import { Button } from "@/components/ui/button";
import {
  describeLogFilters,
  LogFilterDialog,
  type LogFilterState,
  type LogFilterValues,
  type LogUserOption,
} from "@/lib/Modules/Logs/Components/LogFilters";
import {
  LogTable,
  type LogListItemDto,
} from "@/lib/Modules/Logs/Components/LogTable";
import type { PanelDictionary } from "@/lib/i18n/panel";
import type { LogsListResult } from "@/lib/Modules/Logs/Types";
import { SettingsFrame } from "@/lib/Modules/Settings/Components/SettingsFrame";
import type { SettingsArea } from "@/lib/Modules/Settings/nav";
import type { PanelFormatSettings } from "@/lib/Modules/Settings/format";

type LogsCopy = PanelDictionary["logs"];
type ApiError = Error & { code?: string };

type LogsResultDto = Omit<LogsListResult, "items"> & {
  items: LogListItemDto[];
};

type UsersListPayload = {
  users: {
    items: LogUserOption[];
    total: number;
    page: number;
    pageSize: number;
  };
};

const USERS_PAGE_SIZE = 100;

async function requestJson<T>(input: string): Promise<T> {
  const response = await fetch(input, { cache: "no-store" });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      code?: string;
    } | null;
    const error = new Error(payload?.error ?? "Request failed") as ApiError;
    error.code = payload?.code;
    throw error;
  }
  return (await response.json()) as T;
}

function normalizeResult(result: LogsListResult): LogsResultDto {
  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      createdAt: new Date(item.createdAt).toISOString(),
    })),
  };
}

function queryForLogs(page: number, filters: LogFilterValues): string {
  const params = new URLSearchParams({ page: String(page), pageSize: "50" });
  if (filters.userId) params.set("userId", filters.userId);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.objectType) params.set("objectType", filters.objectType);
  if (filters.source) params.set("source", filters.source);
  return params.toString();
}

/** Load every page of administrators' user directory for the filter select. */
async function loadAllUserOptions(): Promise<LogUserOption[]> {
  const collected: LogUserOption[] = [];
  let page = 1;
  let total = Number.POSITIVE_INFINITY;

  while (collected.length < total) {
    const result = await requestJson<UsersListPayload>(
      `/api/admin/users?page=${page}&pageSize=${USERS_PAGE_SIZE}`,
    );
    collected.push(...result.users.items);
    total = result.users.total;
    if (result.users.items.length === 0) break;
    page += 1;
    // Safety cap against pathological loops (10k users).
    if (page > 100) break;
  }

  return collected;
}

/** Registro: quem mudou o quê e quando, em páginas de 50, só para administradores. */
export function LogsWorkspace({
  area,
  copy,
  initialData,
  initialFilters = {},
  formatSettings,
  locale = "en",
}: {
  area?: SettingsArea;
  copy: LogsCopy;
  initialData: LogsListResult;
  /** Filtro que veio no endereço; `initialData` já chega filtrado por ele. */
  initialFilters?: LogFilterState;
  formatSettings?: PanelFormatSettings;
  locale?: string;
}) {
  const [data, setData] = useState<LogsResultDto>(() =>
    normalizeResult(initialData),
  );
  const [users, setUsers] = useState<LogUserOption[]>([]);
  const [filters, setFilters] = useState<LogFilterState>(initialFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Pedido mais recente: a resposta de um filtro anterior que chegar depois é ignorada. */
  const requestRef = useRef(0);

  const load = useCallback(
    async (page: number, nextFilters: LogFilterValues) => {
      const request = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const result = await requestJson<LogsResultDto>(
          `/api/admin/logs?${queryForLogs(page, nextFilters)}`,
        );
        if (request === requestRef.current) setData(result);
      } catch (loadError) {
        if (request !== requestRef.current) return;
        setError((loadError as ApiError).message || copy.error);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [copy.error],
  );

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await loadAllUserOptions());
    } catch (loadError) {
      setError((loadError as ApiError).message || copy.error);
    }
  }, [copy.error]);

  useEffect(() => {
    void Promise.resolve().then(loadUsers);
  }, [loadUsers]);

  const pageCount = Math.max(1, Math.ceil(data.total / data.pageSize));
  const applyFilters = (nextFilters: LogFilterState) => {
    setFilters(nextFilters);
    void load(1, nextFilters);
  };

  const activeFilters = describeLogFilters(filters, copy, users);
  const retry = () => void load(data.page, filters);

  return (
    <SettingsFrame
      action={
        <>
          {activeFilters ? (
            <button
              aria-label={copy.removeFilter.replace(
                "{filter}",
                () => activeFilters,
              )}
              className="bg-muted focus-visible:ring-ring/50 flex h-8 max-w-64 items-center gap-1.5 rounded-full px-3 text-sm outline-none focus-visible:ring-2"
              type="button"
              onClick={() => applyFilters({})}
            >
              <span className="truncate">{activeFilters}</span>
              <X aria-hidden className="size-3.5 shrink-0" />
            </button>
          ) : null}
          <IconButton
            icon={ListFilter}
            label={copy.filter}
            onClick={() => setFilterOpen(true)}
          />
        </>
      }
      active="logs"
      area={area}
      title={copy.title}
    >
      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={retry}>
              {copy.retry}
            </Button>
          </div>
        </div>
      ) : null}

      <div
        className={
          loading ? "relative opacity-70 transition-opacity" : "relative"
        }
        aria-busy={loading}
      >
        {loading ? (
          <span className="sr-only" role="status">
            {copy.loading}
          </span>
        ) : null}
        <LogTable
          copy={copy}
          formatSettings={formatSettings}
          locale={locale}
          rows={data.items}
        />
      </div>

      {pageCount > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            aria-live="polite"
            className="text-muted-foreground text-sm"
            data-testid="logs-page-summary"
          >
            {copy.pageSummary
              .replace("{page}", String(data.page))
              .replace("{pages}", String(pageCount))}
          </span>
          <div className="flex gap-2">
            <Button
              disabled={loading || data.page <= 1}
              size="sm"
              variant="outline"
              onClick={() => void load(data.page - 1, filters)}
            >
              {copy.previous}
            </Button>
            <Button
              disabled={loading || data.page >= pageCount}
              size="sm"
              variant="outline"
              onClick={() => void load(data.page + 1, filters)}
            >
              {copy.next}
            </Button>
          </div>
        </div>
      ) : null}

      <LogFilterDialog
        copy={copy}
        open={filterOpen}
        state={filters}
        users={users}
        onChange={applyFilters}
        onOpenChange={setFilterOpen}
      />
    </SettingsFrame>
  );
}
