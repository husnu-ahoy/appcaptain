"use client";

import * as React from "react";
import { FontAwesomeIcon, faCheck, faChevronDown } from "@ahoy/ui";

/**
 * Açılır liste (yıl, boy, kapasite …). Tarayıcının kendi seçim kutusu yerine kartın
 * altında kaydırılabilir bir liste açar: seçili değer ortada görünür, oklarla gezilir,
 * Enter ile seçilir, Esc ya da dışarı tıklamak kapatır, rakam yazmak o değere atlar.
 */
export interface ListPickerOption {
  value: string;
  label: string;
}

export interface ListPickerProps {
  id?: string;
  value: string;
  options: ListPickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
}

const LIST_MAX_HEIGHT = 320;

export function ListPicker({
  id,
  value,
  options,
  onChange,
  placeholder = "Seçiniz…",
  error,
  disabled,
  "aria-label": ariaLabel,
}: ListPickerProps) {
  const autoId = React.useId();
  const baseId = id ?? `lp-${autoId}`;
  const listId = `${baseId}-list`;
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [above, setAbove] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const typed = React.useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const openList = () => {
    if (disabled) return;
    // Aşağıda yer yoksa liste yukarı açılır.
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setAbove(below < Math.min(LIST_MAX_HEIGHT, 220) && rect.top > below);
    }
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  };

  const choose = (index: number) => {
    const opt = options[index];
    if (!opt) return;
    if (opt.value !== value) onChange(opt.value);
    close();
  };

  // Açılınca seçili satır listenin ortasına gelir.
  React.useLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-index="${selectedIndex >= 0 ? selectedIndex : 0}"]`);
    if (list && item) list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Klavyeyle gezerken etkin satır görünür kalır.
  React.useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  // Dışarı tıklanınca kapanır.
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const jumpTo = (key: string) => {
    const now = Date.now();
    typed.current = { text: now - typed.current.at < 800 ? typed.current.text + key : key, at: now };
    const q = typed.current.text.toLocaleLowerCase("tr");
    const hit = options.findIndex((o) => o.label.toLocaleLowerCase("tr").startsWith(q));
    if (hit >= 0) setActive(hit);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case "PageDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 8));
        break;
      case "PageUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 8));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) jumpTo(e.key);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${baseId}-opt-${active}` : undefined}
        aria-invalid={error || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={[
          "flex h-12 w-full items-center justify-between gap-3 rounded-xl border bg-white pl-3.5 pr-3 text-left text-body-sm outline-none transition focus:ring-4 disabled:bg-gray-100 disabled:opacity-60",
          error
            ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/15"
            : open
              ? "border-brand-500 ring-4 ring-brand-500/15"
              : "border-gray-300 hover:border-gray-400 focus:border-brand-500 focus:ring-brand-500/15",
        ].join(" ")}
      >
        <span className={selected ? "truncate text-gray-900" : "truncate text-gray-400"}>
          {selected ? selected.label : placeholder}
        </span>
        <FontAwesomeIcon
          icon={faChevronDown}
          aria-hidden
          className={`shrink-0 text-[13px] text-gray-500 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={baseId}
          tabIndex={-1}
          style={{ maxHeight: LIST_MAX_HEIGHT }}
          className={`absolute left-0 right-0 z-40 overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white py-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.22)] ${
            above ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {options.map((opt, i) => {
            const isSelected = i === selectedIndex;
            const isActive = i === active;
            return (
              <li
                key={opt.value}
                id={`${baseId}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={[
                  "flex cursor-pointer select-none items-center justify-between gap-3 px-4 py-2.5 text-body-sm",
                  isSelected ? "font-semibold text-brand-700" : "text-gray-800",
                  isActive ? "bg-gray-100" : isSelected ? "bg-brand-50" : "",
                ].join(" ")}
              >
                <span>{opt.label}</span>
                {isSelected && <FontAwesomeIcon icon={faCheck} aria-hidden className="text-[12px] text-brand-600" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
