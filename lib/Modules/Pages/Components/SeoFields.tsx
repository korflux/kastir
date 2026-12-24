"use client";

import { Input } from "@/components/ui/input";

export type SeoValues = {
  seoTitle: string;
  seoDescription: string;
  seoKeyword: string;
};

/** Título, descrição e palavra-chave que a página mostra aos buscadores. */
export function SeoFields({
  labels,
  onChange,
  titlePlaceholder,
  values,
}: {
  labels: { title: string; description: string; keyword: string };
  onChange: (values: SeoValues) => void;
  /** O que vale quando o título fica vazio. */
  titlePlaceholder?: string;
  values: SeoValues;
}) {
  return (
    <div className="grid gap-4">
      <label className="grid gap-1.5 text-sm" htmlFor="seo-title">
        {labels.title}
        <Input
          id="seo-title"
          maxLength={255}
          placeholder={titlePlaceholder}
          value={values.seoTitle}
          onChange={(event) =>
            onChange({ ...values, seoTitle: event.target.value })
          }
        />
      </label>
      <label className="grid gap-1.5 text-sm" htmlFor="seo-description">
        {labels.description}
        <textarea
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-20 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
          id="seo-description"
          maxLength={255}
          value={values.seoDescription}
          onChange={(event) =>
            onChange({ ...values, seoDescription: event.target.value })
          }
        />
      </label>
      <label className="grid gap-1.5 text-sm" htmlFor="seo-keyword">
        {labels.keyword}
        <Input
          id="seo-keyword"
          maxLength={255}
          value={values.seoKeyword}
          onChange={(event) =>
            onChange({ ...values, seoKeyword: event.target.value })
          }
        />
      </label>
    </div>
  );
}
