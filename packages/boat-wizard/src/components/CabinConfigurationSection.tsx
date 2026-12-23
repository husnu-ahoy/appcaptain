"use client";

import {
  CABIN_TYPE_LABELS,
  CabinType,
  WC_TYPE_LABELS,
  WcType,
  type CabinConfigurationDTO,
  type CabinConfigurationInput,
} from "@ahoy/shared";
import { Button, Modal, cn } from "@ahoy/ui";
import { useState } from "react";
import { SectionTitle, TileCheck, tileClass } from "./focus";
import { NumberStepper } from "./NumberStepper";
import { SegmentedChoice } from "./segmented-choice";

const CABIN_TYPES = Object.values(CabinType);
const WC_OPTIONS = [WcType.EN_SUITE, WcType.EXTERNAL].map((value) => ({ value, label: WC_TYPE_LABELS[value] }));

export function CabinConfigurationSection({
  configurations,
  onChange,
}: {
  configurations: CabinConfigurationInput[];
  onChange: (next: CabinConfigurationInput[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftType, setDraftType] = useState<CabinType | "">("");
  const [draftWc, setDraftWc] = useState<WcType | "">("");
  const [draftQty, setDraftQty] = useState(1);

  function resetDraft() {
    setDraftType("");
    setDraftWc("");
    setDraftQty(1);
  }

  function saveDraft() {
    if (!draftType) return;
    onChange([
      ...configurations,
      {
        cabinType: draftType,
        wcType: draftWc || null,
        quantity: draftQty,
      },
    ]);
    resetDraft();
    setOpen(false);
  }

  function removeAt(index: number) {
    onChange(configurations.filter((_, i) => i !== index));
  }

  return (
    <section className="space-y-4 border-t border-gray-200 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle optional>Kabin tipleri</SectionTitle>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
          Kabin ekle
        </Button>
      </div>

      {configurations.length === 0 ? null : (
        <ul className="space-y-2">
          {configurations.map((c, index) => (
            <li
              key={`${c.cabinType}-${index}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3.5"
            >
              <div>
                <p className="text-[15px] font-semibold text-ink">
                  {CABIN_TYPE_LABELS[c.cabinType]} × {c.quantity}
                </p>
                {c.wcType ? (
                  <p className="text-caption text-gray-500">Tuvalet: {WC_TYPE_LABELS[c.wcType].toLocaleLowerCase("tr")}</p>
                ) : null}
              </div>
              <button
                type="button"
                className="text-[13px] font-semibold text-danger-600 hover:underline"
                onClick={() => removeAt(index)}
              >
                Kaldır
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Kabin ekle">
        <div className="space-y-5">
          <div>
            <p className="mb-3 text-body-sm font-medium text-ink">Kabin tipi</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CABIN_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setDraftType(type)}
                  role="radio"
                  aria-checked={draftType === type}
                  className={cn(tileClass(draftType === type), "py-3 pl-3.5 pr-8 text-[13.5px] font-semibold")}
                >
                  {CABIN_TYPE_LABELS[type]}
                  <TileCheck on={draftType === type} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body-sm font-medium text-ink">Tuvalet</p>
            <SegmentedChoice
              ariaLabel="Tuvalet"
              options={WC_OPTIONS}
              value={draftWc}
              onChange={setDraftWc}
              onClear={() => setDraftWc("")}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-body-sm font-medium text-ink">Bu kabinden kaç tane var?</p>
            <NumberStepper value={String(draftQty)} min={1} max={99} ariaLabel="Kabin adedi" onChange={(v) => setDraftQty(Number(v) || 1)} />
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              İptal
            </Button>
            <Button type="button" disabled={!draftType} onClick={saveDraft}>
              Ekle
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

export function toCabinInputs(
  rows: CabinConfigurationDTO[] | undefined
): CabinConfigurationInput[] {
  return (rows ?? []).map((c) => ({
    cabinType: c.cabinType,
    wcType: c.wcType,
    quantity: c.quantity,
  }));
}
