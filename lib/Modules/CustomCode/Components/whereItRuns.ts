import type {
  CustomCodeCopy,
  SnippetDto,
} from "@/lib/Modules/CustomCode/Components/CustomCodeTypes";

/** Onde o script roda, na linguagem de quem usa: "No site todo" ou "Em 3 páginas". */
export function whereItRuns(
  {
    scopeType,
    pageCount,
  }: { scopeType: SnippetDto["scopeType"]; pageCount: number },
  copy: CustomCodeCopy,
): string {
  if (scopeType === "ALL_PAGES") return copy.onAllPages;
  return pageCount === 1
    ? copy.onOnePage
    : copy.onSomePages.replace("{count}", String(pageCount));
}
