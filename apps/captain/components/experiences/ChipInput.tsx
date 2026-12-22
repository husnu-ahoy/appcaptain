"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Icon, Label } from "../ds";

interface ChipInputProps {
  label: string;
  description?: string;
  placeholder?: string;
  value: string[];
  onChange: (chips: string[]) => void;
  required?: boolean;
  suggestions?: string[];
}

/**
 * Tag/chip input: type + Enter (or comma) adds a chip, × removes one, Backspace
 * on an empty field removes the last. Values are a `string[]`, matching the API
 * payload shape for experience list fields (included, notIncluded, etc.).
 */
export function ChipInput({
  label,
  description,
  placeholder,
  value,
  onChange,
  required,
  suggestions = [],
}: ChipInputProps) {
  const [input, setInput] = useState("");
  const inputId = useId();

  const addChip = (text: string) => {
    const trimmed = text.trim();
    if (trimmed && !value.includes(trimmed)) {
      onChange([...value, trimmed]);
    }
    setInput("");
  };

  const removeChip = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addChip(input);
    } else if (e.key === "Backspace" && !input && value.length > 0) {
      removeChip(value.length - 1);
    }
  };

  const remainingSuggestions = suggestions.filter((s) => !value.includes(s));

  return (
    <div>
      <Label required={required}>{label}</Label>
      {description ? <p className="cp-exp-help">{description}</p> : null}

      <div className="cp-exp-chipbox" onClick={() => document.getElementById(inputId)?.focus()}>
        {value.map((chip, i) => (
          <span key={chip} className="cp-exp-tagchip">
            {chip}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeChip(i);
              }}
              aria-label={`${chip} kaldır`}
            >
              <Icon name="x" />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (input.trim()) addChip(input);
          }}
          placeholder={value.length === 0 ? placeholder ?? "Yaz ve Enter'a bas…" : ""}
        />
      </div>

      <p className="cp-hint">{`Her madde için Enter'a bas · ${value.length} madde eklendi`}</p>

      {remainingSuggestions.length > 0 ? (
        <div className="cp-exp-suggest mt-4">
          <p className="cp-exp-help">Hızlı ekle:</p>
          <div className="cp-chips">
            {remainingSuggestions.map((s) => (
              <button key={s} type="button" onClick={() => addChip(s)} className="cp-chip">
                <Icon name="plus" />
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
