"use client";

import type { PanelDictionary } from "@/lib/i18n/panel";
import { PAGE_FOLDER_PRESET_COLORS } from "@/lib/Modules/Pages/Schema";

export const DEFAULT_FOLDER_COLOR = "#3B82F6";

/** Cor da pasta: as prontas e uma livre. Os textos vêm da seção `folders` do dicionário. */
export function ColorPicker({
  labels,
  value,
  onChange,
}: {
  labels: PanelDictionary["folders"];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm">{labels.color}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {PAGE_FOLDER_PRESET_COLORS.map((color) => (
          <button
            aria-label={labels.useColor.replace("{color}", color)}
            aria-pressed={value.toUpperCase() === color}
            className="border-background ring-border focus-visible:ring-ring aria-pressed:ring-foreground size-7 rounded-full border-2 ring-1 focus-visible:ring-3 aria-pressed:ring-2"
            key={color}
            style={{ backgroundColor: color }}
            type="button"
            onClick={() => onChange(color)}
          />
        ))}
        <input
          aria-label={labels.customColor}
          className="border-border size-8 cursor-pointer rounded border bg-transparent p-0"
          data-tip={labels.customColor}
          name="folder-color"
          type="color"
          value={value || DEFAULT_FOLDER_COLOR}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
      </div>
    </fieldset>
  );
}
