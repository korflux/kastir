import packageJson from "@/package.json";

import type { PanelDictionary } from "@/lib/i18n/panel";

export const PANEL_RELEASES_URL = "https://github.com/korflux/kastir/releases";

/** Versão instalada e link das versões: rodapé do menu lateral e do diálogo "Mais". */
export function PanelFooter({ dictionary }: { dictionary: PanelDictionary }) {
  return (
    <footer className="text-muted-foreground flex items-center justify-between border-t px-3 pt-3 pb-1 text-xs">
      <span>
        {dictionary.footer.version}{" "}
        <span data-testid="panel-version">{packageJson.version}</span>
      </span>
      <a
        className="hover:text-foreground underline-offset-4 hover:underline"
        href={PANEL_RELEASES_URL}
        rel="noreferrer"
        target="_blank"
      >
        {dictionary.footer.releases}
      </a>
    </footer>
  );
}
