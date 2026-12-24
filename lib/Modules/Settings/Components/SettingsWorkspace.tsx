"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { MediaPickerDialog } from "@/components/Shared/MediaPickerDialog";
import { RequiredMark } from "@/components/Shared/RequiredMark";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
} from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  REVISION_RETENTION_MAX,
  REVISION_RETENTION_MIN,
} from "@/lib/Modules/Settings/revisionRetention";
import type { SettingsArea } from "@/lib/Modules/Settings/nav";
import type { SettingsSection } from "@/lib/Modules/Settings/sections";
import type {
  PublicSiteSettings,
  WeekStart,
} from "@/lib/Modules/Settings/Types";
import { useUnsavedGuard } from "@/lib/Modules/Settings/useUnsavedGuard";
import { SettingsFrame } from "@/lib/Modules/Settings/Components/SettingsFrame";
import {
  applySettingsResponse,
  buildSettingsPayload,
  changedSettings,
  fieldClass,
  initialForm,
  type SettingsFormState,
} from "@/lib/Modules/Settings/Components/settingsFormShared";

type SettingsCopy = PanelDictionary["settings"];

type SettingsOptions = {
  faviconMedia: Array<{
    id: string;
    name: string;
    url: string;
    category: string;
  }>;
  homePages: Array<{ id: string; title: string; slug: string }>;
};

type SearchOption = { value: string; label: string };

function SearchSelect({
  id,
  options,
  value,
  placeholder,
  emptyLabel,
  disabled = false,
  onChange,
}: {
  id: string;
  options: SearchOption[];
  value: string;
  placeholder: string;
  emptyLabel: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const selected = options.find((option) => option.value === value) ?? null;
  return (
    <Combobox
      items={options}
      value={selected}
      disabled={disabled}
      itemToStringLabel={(item) => item.label}
      itemToStringValue={(item) => item.value}
      isItemEqualToValue={(left, right) => left.value === right.value}
      onValueChange={(next) => onChange(next?.value ?? "")}
    >
      <div className="relative">
        <ComboboxInput
          className="bg-card"
          aria-label={placeholder}
          disabled={disabled}
          id={id}
          placeholder={placeholder}
        />
      </div>
      <ComboboxPopup>
        <ComboboxList>
          {options.map((option) => (
            <ComboboxItem key={option.value || "empty"} value={option}>
              {option.label}
            </ComboboxItem>
          ))}
          <ComboboxEmpty>{emptyLabel}</ComboboxEmpty>
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}

/** Campo com rótulo em cima e a explicação embaixo, ligada a ele por `aria-describedby`. */
function Field({
  children,
  help,
  id,
  label,
  required = false,
}: {
  children: ReactNode;
  help?: string;
  id: string;
  label: string;
  required?: boolean;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
        {required ? <RequiredMark /> : null}
      </label>
      {children}
      {help ? (
        <p className="text-muted-foreground text-xs" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

function SwitchField({
  checked,
  help,
  id,
  label,
  onCheckedChange,
}: {
  checked: boolean;
  help?: string;
  id: string;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="min-w-0 cursor-pointer text-sm" htmlFor={id}>
        <span className="block font-medium">{label}</span>
        {help ? (
          <span className="text-muted-foreground text-xs" id={`${id}-help`}>
            {help}
          </span>
        ) : null}
      </label>
      <Switch
        aria-describedby={help ? `${id}-help` : undefined}
        checked={checked}
        id={id}
        name={id}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

/** Linha de um ajuste raro: mostra o valor de agora e abre o diálogo para mudar. */
function SummaryLine({
  action,
  label,
  onClick,
  value,
}: {
  action: string;
  label: string;
  onClick: () => void;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="text-muted-foreground">{value}</p>
      </div>
      <Button
        aria-label={`${action}: ${label}`}
        type="button"
        variant="outline"
        onClick={onClick}
      >
        {action}
      </Button>
    </div>
  );
}

/** Campos menos usados de uma seção, recolhidos. */
function MoreOptions({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <details className="group">
      <summary className="text-muted-foreground hover:text-foreground w-fit cursor-pointer text-sm">
        {label}
      </summary>
      <div className="mt-4 grid gap-5">{children}</div>
    </details>
  );
}

/** Links da navegação de seções: trocam a seção sem sair do formulário. */
const SECTION_LINKS =
  '[data-testid="settings-nav"] a[href^="/admin/settings/general"]';

/**
 * Configurações do site: quatro seções sobre um só formulário. Nada é gravado enquanto se mexe; a
 * barra de baixo conta o que mudou e Salvar envia o objeto inteiro uma vez, então o site também é
 * reconstruído no máximo uma vez. Trocar o endereço do site pede confirmação (409 do servidor).
 */
export function SettingsWorkspace({
  area,
  copy,
  initialSection = "site",
  initialSettings,
  options,
}: {
  area?: SettingsArea;
  copy: SettingsCopy;
  initialSection?: SettingsSection;
  initialSettings: PublicSiteSettings;
  options: SettingsOptions;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [form, setForm] = useState(() => initialForm(initialSettings));
  /** O que está salvo no servidor; Descartar volta para cá. */
  const [base, setBase] = useState(form);
  const [tokenConfigured, setTokenConfigured] = useState(
    initialSettings.cloudflareApiTokenConfigured,
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** Ajuste raro aberto em diálogo; escreve no mesmo formulário e só vale depois de Salvar. */
  const [dialog, setDialog] = useState<"versions" | "cloudflare" | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState<{
    id: string;
    name: string;
    url: string;
  } | null>(null);

  const changes = changedSettings(base, form).length;
  const onBlocked = useCallback(
    () => setError(copy.unsavedLeave),
    [copy.unsavedLeave],
  );
  useUnsavedGuard(changes > 0, onBlocked, SECTION_LINKS);

  const update = (patch: Partial<SettingsFormState>) => {
    setForm((current) => ({ ...current, ...patch }));
    setSaved(false);
    setError(null);
  };

  /** Fechar pelo X com um número fora do limite volta ao que estava salvo. */
  const closeDialog = (open: boolean) => {
    if (open) return;
    setDialog(null);
    const limit = form.revisionRetentionLimit;
    if (!(limit >= REVISION_RETENTION_MIN && limit <= REVISION_RETENTION_MAX)) {
      update({ revisionRetentionLimit: base.revisionRetentionLimit });
    }
  };

  const save = async (confirmSiteUrl = false) => {
    if (!form.siteTitle.trim()) {
      setSection("site");
      setError(copy.invalidTitle);
      return;
    }
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSettingsPayload(form, confirmSiteUrl)),
      });
      const body = (await response.json()) as {
        code?: string;
        settings?: PublicSiteSettings;
      };
      if (response.status === 409 && body.code === "CONFIRMATION_REQUIRED") {
        setConfirmOpen(true);
        return;
      }
      if (!response.ok && response.status !== 202) throw new Error(copy.error);
      const next = body.settings
        ? applySettingsResponse(form, body.settings)
        : { ...form, cloudflareApiToken: "", removeCloudflareToken: false };
      setForm(next);
      setBase(next);
      if (body.settings) {
        setTokenConfigured(body.settings.cloudflareApiTokenConfigured);
      }
      setSaved(true);
      if (response.status === 202) setError(copy.queueFailed);
    } catch {
      setError(copy.error);
    } finally {
      setSaving(false);
    }
  };

  const pageOptions = useMemo(
    () =>
      options.homePages.map((page) => ({
        value: page.id,
        label: page.title + " (/" + page.slug + ")",
      })),
    [options.homePages],
  );
  const timezoneOptions = useMemo(() => {
    const offsets = Array.from({ length: 27 }, (_, index) => index - 12)
      .filter((offset) => offset !== 0)
      .map((offset) => "UTC" + (offset > 0 ? "+" : "") + offset);
    const all = [
      "UTC",
      ...offsets,
      "America/Sao_Paulo",
      "America/New_York",
      "Europe/Lisbon",
    ];
    // Um fuso gravado por outro caminho (MCP) continua visível em vez de parecer UTC.
    return all.includes(base.timezone) ? all : [base.timezone, ...all];
  }, [base.timezone]);
  const weekDays: Array<{ value: WeekStart; label: string }> = [
    { value: "SUNDAY", label: copy.formats.sunday },
    { value: "MONDAY", label: copy.formats.monday },
    { value: "TUESDAY", label: copy.formats.tuesday },
    { value: "WEDNESDAY", label: copy.formats.wednesday },
    { value: "THURSDAY", label: copy.formats.thursday },
    { value: "FRIDAY", label: copy.formats.friday },
    { value: "SATURDAY", label: copy.formats.saturday },
  ];
  // Mídia enviada depois que a tela abriu não está em `options`; vale a que o seletor devolveu.
  const favicon = [...options.faviconMedia, ...(picked ? [picked] : [])].find(
    (media) => media.id === form.faviconMediaId,
  );

  const sections: Record<SettingsSection, () => ReactNode> = {
    site: () => (
      <>
        <Field id="site-title" label={copy.siteTitle} required>
          <input
            className={fieldClass()}
            id="site-title"
            maxLength={200}
            required
            value={form.siteTitle}
            onChange={(event) => update({ siteTitle: event.target.value })}
          />
        </Field>
        <Field id="tagline" label={copy.tagline}>
          <input
            className={fieldClass()}
            id="tagline"
            maxLength={200}
            value={form.tagline}
            onChange={(event) => update({ tagline: event.target.value })}
          />
        </Field>
        <Field help={copy.urlHelp} id="site-url" label={copy.url}>
          <input
            aria-describedby="site-url-help"
            className={fieldClass()}
            id="site-url"
            inputMode="url"
            placeholder="https://example.com"
            value={form.siteUrl}
            onChange={(event) => update({ siteUrl: event.target.value })}
          />
        </Field>
        <div className="grid gap-1.5" data-testid="favicon-field">
          <span className="text-sm font-medium">{copy.favicon}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="border-border bg-card flex size-9 items-center justify-center overflow-hidden rounded-lg border">
              {favicon ? (
                // eslint-disable-next-line @next/next/no-img-element -- mídia do próprio site, já no tamanho de ícone
                <img alt="" className="size-6" src={favicon.url} />
              ) : null}
            </span>
            <span className="text-muted-foreground min-w-0 truncate text-sm">
              {favicon?.name ?? (form.faviconMediaId ? "" : copy.faviconNone)}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerOpen(true)}
            >
              {copy.selectMedia}
            </Button>
            {form.faviconMediaId ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => update({ faviconMediaId: "" })}
              >
                {copy.clearMedia}
              </Button>
            ) : null}
          </div>
        </div>
        <Field id="home-page" label={copy.homePage}>
          <SearchSelect
            emptyLabel={copy.noResults}
            id="home-page"
            options={[{ value: "", label: copy.homePageNone }, ...pageOptions]}
            placeholder={copy.homePage}
            value={form.homePageId}
            onChange={(value) => update({ homePageId: value })}
          />
        </Field>
        <MoreOptions label={copy.moreOptions}>
          <Field
            help={copy.seoDescriptionHelp}
            id="seo-description"
            label={copy.seoDescription}
          >
            <textarea
              aria-describedby="seo-description-help"
              className={`${fieldClass()} h-auto min-h-20 py-2`}
              id="seo-description"
              maxLength={320}
              value={form.seoDescription}
              onChange={(event) =>
                update({ seoDescription: event.target.value })
              }
            />
          </Field>
          <Field id="not-found-page" label={copy.notFoundPage}>
            <SearchSelect
              disabled={form.notFoundRedirectToHome}
              emptyLabel={copy.noResults}
              id="not-found-page"
              options={[
                { value: "", label: copy.notFoundNone },
                ...pageOptions,
              ]}
              placeholder={copy.notFoundPage}
              value={form.notFoundPageId}
              onChange={(value) => update({ notFoundPageId: value })}
            />
          </Field>
          <SwitchField
            checked={form.notFoundRedirectToHome}
            id="not-found-redirect"
            label={copy.redirect404}
            onCheckedChange={(checked) =>
              update({
                notFoundRedirectToHome: checked,
                ...(checked ? { notFoundPageId: "" } : {}),
              })
            }
          />
        </MoreOptions>
      </>
    ),
    search: () => (
      <>
        <SwitchField
          checked={form.indexable}
          help={copy.indexableHelp}
          id="indexable"
          label={copy.indexable}
          onCheckedChange={(checked) => update({ indexable: checked })}
        />
        <SwitchField
          checked={form.sitemapEnabled}
          id="sitemap-enabled"
          label={copy.sitemapEnabled}
          onCheckedChange={(checked) => update({ sitemapEnabled: checked })}
        />
        <SwitchField
          checked={form.allowAiCrawlers}
          help={copy.allowAiCrawlersHelp}
          id="allow-ai-crawlers"
          label={copy.allowAiCrawlers}
          onCheckedChange={(checked) => update({ allowAiCrawlers: checked })}
        />
        <MoreOptions label={copy.verifyPublished}>
          <div className="grid justify-items-start gap-1.5 text-sm">
            {["/robots.txt", "/sitemap.xml"].map((path) => (
              <a
                className="text-muted-foreground hover:text-foreground font-mono underline-offset-4 hover:underline"
                href={path}
                key={path}
                rel="noreferrer"
                target="_blank"
              >
                {path}
              </a>
            ))}
          </div>
        </MoreOptions>
      </>
    ),
    language: () => (
      <>
        <Field
          help={copy.siteLanguageHelp}
          id="site-language"
          label={copy.siteLanguage}
        >
          <select
            aria-describedby="site-language-help"
            className={fieldClass()}
            id="site-language"
            value={form.siteLanguage}
            onChange={(event) => update({ siteLanguage: event.target.value })}
          >
            <option value="en">{copy.formats.en}</option>
            <option value="pt-BR">{copy.formats.ptBR}</option>
          </select>
        </Field>
        <Field id="timezone" label={copy.timezone}>
          <select
            className={fieldClass()}
            id="timezone"
            value={form.timezone}
            onChange={(event) => update({ timezone: event.target.value })}
          >
            {timezoneOptions.map((timezone) => (
              <option key={timezone} value={timezone}>
                {timezone}
              </option>
            ))}
          </select>
        </Field>
        <MoreOptions label={copy.dateFormats}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="date-format" label={copy.dateFormat}>
              <select
                className={fieldClass()}
                id="date-format"
                value={form.dateFormat}
                onChange={(event) =>
                  update({
                    dateFormat: event.target
                      .value as SettingsFormState["dateFormat"],
                  })
                }
              >
                <option value="DD/MM/YYYY">{copy.formats.dateDMY}</option>
                <option value="MM/DD/YYYY">{copy.formats.dateMDY}</option>
                <option value="YYYY-MM-DD">{copy.formats.dateISO}</option>
              </select>
            </Field>
            <Field id="time-format" label={copy.timeFormat}>
              <select
                className={fieldClass()}
                id="time-format"
                value={form.timeFormat}
                onChange={(event) =>
                  update({
                    timeFormat: event.target
                      .value as SettingsFormState["timeFormat"],
                  })
                }
              >
                <option value="24H">{copy.formats.time24}</option>
                <option value="12H">{copy.formats.time12}</option>
              </select>
            </Field>
            <Field id="week-starts-on" label={copy.weekStartsOn}>
              <select
                className={fieldClass()}
                id="week-starts-on"
                value={form.weekStartsOn}
                onChange={(event) =>
                  update({ weekStartsOn: event.target.value as WeekStart })
                }
              >
                {weekDays.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </MoreOptions>
      </>
    ),
    publishing: () => (
      <>
        <SwitchField
          checked={form.webpConversionEnabled}
          id="webp-conversion"
          label={copy.webpConversion}
          onCheckedChange={(checked) =>
            update({ webpConversionEnabled: checked })
          }
        />
        <SummaryLine
          action={copy.change}
          label={copy.versionsKept}
          value={copy.versionsKeptValue.replace(
            "{count}",
            String(form.revisionRetentionLimit),
          )}
          onClick={() => setDialog("versions")}
        />
        <SummaryLine
          action={copy.change}
          label={copy.cache}
          value={
            (tokenConfigured && !form.removeCloudflareToken) ||
            form.cloudflareApiToken
              ? copy.cloudflareOn
              : copy.cloudflareOff
          }
          onClick={() => setDialog("cloudflare")}
        />
      </>
    ),
  };

  return (
    <SettingsFrame active={section} area={area} onSelect={setSection}>
      <form
        aria-busy={saving}
        className="grid gap-5"
        data-testid="setup-settings"
        onSubmit={(event) => {
          event.preventDefault();
          if (changes > 0) void save();
        }}
      >
        <fieldset className="grid min-w-0 gap-5" disabled={saving}>
          {sections[section]()}
        </fieldset>

        {changes > 0 || error || saved ? (
          <div
            className="border-border bg-popover sticky bottom-4 flex flex-wrap items-center gap-2 rounded-2xl border p-3 text-sm shadow-lg"
            data-testid="settings-save-bar"
          >
            <div className="min-w-0 flex-1 basis-40">
              {changes > 0 ? (
                <p className="font-medium">
                  {changes === 1
                    ? copy.unsavedOne
                    : copy.unsavedMany.replace("{count}", String(changes))}
                </p>
              ) : saved ? (
                <p role="status">{copy.saved}</p>
              ) : null}
              {error ? (
                <p className="text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            {changes > 0 ? (
              <>
                <Button
                  disabled={saving}
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setForm(base);
                    setError(null);
                  }}
                >
                  {copy.discard}
                </Button>
                <Button disabled={saving} type="submit" variant="go">
                  {saving ? copy.saving : copy.save}
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </form>

      <Dialog open={dialog !== null} onOpenChange={closeDialog}>
        <DialogContent className="sm:max-w-md" closeLabel={copy.close}>
          {/* Formulário próprio: Pronto só fecha quando o valor é válido; quem grava é a barra. */}
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              setDialog(null);
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {dialog === "versions" ? copy.versionsKept : copy.cache}
              </DialogTitle>
              {dialog === "cloudflare" ? (
                <DialogDescription>{copy.cacheHelp}</DialogDescription>
              ) : null}
            </DialogHeader>
            {dialog === "versions" ? (
              <Field
                help={copy.revisionRetentionHelp}
                id="revision-retention"
                label={copy.revisionRetentionLimit}
              >
                <input
                  aria-describedby="revision-retention-help"
                  className={`${fieldClass()} max-w-28`}
                  id="revision-retention"
                  inputMode="numeric"
                  max={REVISION_RETENTION_MAX}
                  min={REVISION_RETENTION_MIN}
                  required
                  type="number"
                  value={form.revisionRetentionLimit || ""}
                  onChange={(event) =>
                    update({
                      revisionRetentionLimit: Number(event.target.value),
                    })
                  }
                />
              </Field>
            ) : null}
            {dialog === "cloudflare" ? (
              <>
                <Field
                  help={tokenConfigured ? copy.tokenConfigured : undefined}
                  id="cloudflare-token"
                  label={copy.cloudflareToken}
                >
                  <input
                    autoComplete="new-password"
                    className={fieldClass()}
                    disabled={form.removeCloudflareToken}
                    id="cloudflare-token"
                    placeholder={
                      tokenConfigured ? copy.tokenPlaceholder : undefined
                    }
                    type="password"
                    value={form.cloudflareApiToken}
                    onChange={(event) =>
                      update({ cloudflareApiToken: event.target.value })
                    }
                  />
                </Field>
                {tokenConfigured ? (
                  <label
                    className="flex items-center gap-2 text-sm"
                    htmlFor="remove-token"
                  >
                    <input
                      checked={form.removeCloudflareToken}
                      className="accent-primary size-4"
                      id="remove-token"
                      type="checkbox"
                      onChange={(event) =>
                        update({
                          removeCloudflareToken: event.target.checked,
                          cloudflareApiToken: "",
                        })
                      }
                    />
                    {copy.removeToken}
                  </label>
                ) : null}
                <Field id="cloudflare-zone" label={copy.cloudflareZoneId}>
                  <input
                    autoComplete="off"
                    className={fieldClass()}
                    id="cloudflare-zone"
                    value={form.cloudflareZoneId}
                    onChange={(event) =>
                      update({ cloudflareZoneId: event.target.value })
                    }
                  />
                </Field>
              </>
            ) : null}
            <DialogFooter>
              <Button type="submit">{copy.done}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        cancelLabel={copy.cancel}
        closeLabel={copy.close}
        open={pickerOpen}
        selectLabel={copy.selectMedia}
        selectedId={form.faviconMediaId}
        title={copy.favicon}
        onOpenChange={setPickerOpen}
        onSelect={(item) => {
          setPickerOpen(false);
          setPicked(item);
          update({ faviconMediaId: item.id });
        }}
      />
      <ConfirmDialog
        busy={saving}
        busyLabel={copy.saving}
        cancelLabel={copy.cancel}
        closeLabel={copy.close}
        confirmLabel={copy.confirm}
        description={copy.confirmUrlDescription}
        open={confirmOpen}
        title={copy.confirmUrlTitle}
        onConfirm={async () => {
          setConfirmOpen(false);
          await save(true);
        }}
        onOpenChange={setConfirmOpen}
      />
    </SettingsFrame>
  );
}
