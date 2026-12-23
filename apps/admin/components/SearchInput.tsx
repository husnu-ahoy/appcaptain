"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@ahoy/ui/panel";

/** Yazmayı bırakınca arar; her tuşta istek gitmez. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  list,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
  /** <datalist> kimliği: öneriler. */
  list?: string;
}) {
  const [text, setText] = useState(value);
  const save = useRef(onChange);
  save.current = onChange;

  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => save.current(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <div className="cp-admin-search">
      <Icon name="search" />
      <input
        type="search"
        value={text}
        list={list}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save.current(text.trim())}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className="cp-input"
      />
    </div>
  );
}
