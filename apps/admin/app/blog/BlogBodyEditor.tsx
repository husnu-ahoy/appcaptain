"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BLOG_LIMITS, blogPlainText, blogReadingMinutes, safeBlogImageSrc } from "@ahoy/shared";
import { cn } from "@ahoy/ui";
import {
  altFromFileName,
  insertBlock,
  insertImage,
  insertLink,
  insertNote,
  styleLines,
  wrapInline,
  type LineStyle,
  type TextEdit,
} from "./markdown-edit";

export type BodyMode = "write" | "preview" | "split";

const ACCEPTED_IMAGES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const nf = new Intl.NumberFormat("tr-TR");

/** An image line, as packages/shared parseBlogMarkdown reads it. */
const IMAGE_LINE = /^!\[[^\]]*\]\(\s*(\S+?)(?:\s+"[^"]*")?\s*\)$/;

const HELP: { code: string; text: string }[] = [
  { code: "## Başlık", text: "Bölüm başlığı; yazının içindekiler listesinde görünür" },
  { code: "### Ara başlık", text: "Bir bölümün içinde küçük başlık" },
  { code: "**kalın**", text: "Kalın yazı" },
  { code: "*italik*", text: "İtalik yazı" },
  { code: "[metin](https://…)", text: "Bağlantı. Site içi için /tekne-kiralama/gocek gibi yalnızca yolu yaz" },
  { code: "- madde", text: "Madde listesi; her madde ayrı satırda" },
  { code: "1. madde", text: "Numaralı liste" },
  { code: "> alıntı\n> — Ad Soyad", text: "Alıntı; son satır “— ” ile başlarsa sözün sahibi olur" },
  { code: "> [!not] Başlık\n> metin", text: "Not kutusu: öne çıkan bir ipucu ya da uyarı" },
  { code: "![açıklama](https://… \"alt yazı\")", text: "Görsel, kendi satırında. Adres https:// ile başlamalı; alt yazı isteğe bağlı" },
  { code: "---", text: "Ayraç: bölümler arasına ince bir çizgi" },
];

interface BlogBodyEditorProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Uploads one image into the post and returns its public URL; null until the post has been saved once. */
  uploadImage: ((file: File) => Promise<string>) | null;
  /** The rendered preview (title, cover and body), drawn by the parent. */
  preview: ReactNode;
  mode: BodyMode;
  onModeChange: (mode: BodyMode) => void;
}

export function BlogBodyEditor({ value, onChange, error, uploadImage, preview, mode, onModeChange }: BlogBodyEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageMessage, setImageMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  const stats = useMemo(() => {
    const plain = blogPlainText(value);
    return {
      words: plain ? plain.split(" ").filter(Boolean).length : 0,
      chars: plain.length,
      minutes: blogReadingMinutes(value),
    };
  }, [value]);

  // The textarea grows with the text, so the page (not a small box) scrolls while writing.
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta || mode === "preview") return;
    // Shrinking to "auto" for a moment can make the page shorter and move the scroll position.
    const y = window.scrollY;
    ta.style.height = "auto";
    ta.style.height = `${Math.max(ta.scrollHeight + 2, 420)}px`;
    if (window.scrollY !== y) window.scrollTo({ top: y });
  }, [value, mode]);

  /** Applies one edit as a single step the browser can undo (Ctrl/Cmd+Z). */
  function apply(edit: TextEdit) {
    const ta = ref.current;
    if (!ta) return;
    ta.focus();
    const current = ta.value;
    ta.setSelectionRange(edit.start, edit.end);
    const expected = current.slice(0, edit.start) + edit.text + current.slice(edit.end);
    let done = false;
    try {
      done = document.execCommand("insertText", false, edit.text) && ta.value === expected;
    } catch {
      done = false;
    }
    if (!done) {
      ta.value = expected;
      onChange(expected);
    }
    ta.setSelectionRange(edit.selStart, edit.selEnd);
  }

  function run(make: (v: string, s: number, e: number) => TextEdit) {
    const ta = ref.current;
    if (!ta) return;
    apply(make(ta.value, ta.selectionStart, ta.selectionEnd));
  }

  const lineStyle = (style: LineStyle) => () => run((v, s, e) => styleLines(v, s, e, style));

  async function addImage(file: File) {
    if (!uploadImage) return;
    if (!ACCEPTED_IMAGES.includes(file.type)) {
      setImageMessage({ tone: "error", text: "Görsel için JPG, PNG ya da WebP seç." });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageMessage({ tone: "error", text: "Görsel en fazla 8 MB olabilir." });
      return;
    }
    // Remember where the cursor was: the upload takes a moment and focus may move.
    const ta = ref.current;
    const at = ta ? { s: ta.selectionStart, e: ta.selectionEnd } : { s: value.length, e: value.length };
    setImageBusy(true);
    setImageMessage({ tone: "info", text: "Görsel yükleniyor…" });
    try {
      const url = await uploadImage(file);
      const current = ref.current?.value ?? value;
      apply(insertImage(current, Math.min(at.s, current.length), Math.min(at.e, current.length), url, altFromFileName(file.name)));
      setImageMessage({ tone: "info", text: "Görsel eklendi. Köşeli parantezdeki seçili metni, görseli anlatan kısa bir cümleyle değiştir." });
    } catch (err) {
      setImageMessage({ tone: "error", text: err instanceof Error && err.message ? err.message : "Görsel yüklenemedi." });
    } finally {
      setImageBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
    const key = e.key.toLowerCase();
    if (key === "b") run((v, s, en) => wrapInline(v, s, en, "**", "kalın metin"));
    else if (key === "i") run((v, s, en) => wrapInline(v, s, en, "*", "italik metin"));
    else if (key === "k") run(insertLink);
    else return;
    e.preventDefault();
  }

  type Tool = { label: ReactNode; title: string; onClick: () => void; disabled?: boolean };
  const groups: Tool[][] = [
    [
      { label: "Başlık", title: "Bölüm başlığı (##)", onClick: lineStyle("h2") },
      { label: "Ara başlık", title: "Ara başlık (###)", onClick: lineStyle("h3") },
    ],
    [
      { label: <b>Kalın</b>, title: "Kalın (Ctrl/Cmd+B)", onClick: () => run((v, s, e) => wrapInline(v, s, e, "**", "kalın metin")) },
      { label: <i>İtalik</i>, title: "İtalik (Ctrl/Cmd+I)", onClick: () => run((v, s, e) => wrapInline(v, s, e, "*", "italik metin")) },
      { label: "Bağlantı", title: "Bağlantı (Ctrl/Cmd+K)", onClick: () => run(insertLink) },
    ],
    [
      { label: "Madde listesi", title: "Madde listesi (-)", onClick: lineStyle("bullet") },
      { label: "Numaralı liste", title: "Numaralı liste (1.)", onClick: lineStyle("ordered") },
      { label: "Alıntı", title: "Alıntı (>)", onClick: lineStyle("quote") },
      { label: "Not kutusu", title: "Not kutusu (> [!not])", onClick: () => run(insertNote) },
    ],
    [
      {
        label: imageBusy ? "Yükleniyor…" : "Görsel ekle",
        title: uploadImage ? "Bir görsel yükle ve imlecin olduğu yere ekle" : "Görsel eklemek için önce taslağı kaydet",
        onClick: () => fileRef.current?.click(),
        disabled: !uploadImage || imageBusy,
      },
      { label: "Ayraç", title: "Ayraç (---)", onClick: () => run((v, s, e) => insertBlock(v, s, e, "---")) },
    ],
  ];

  // Image lines the website will leave out (the address must be https:// or a site path).
  const droppedImages = useMemo(
    () =>
      value.split("\n").filter((line) => {
        const m = IMAGE_LINE.exec(line.trim());
        return m && !safeBlogImageSrc(m[1]!);
      }).length,
    [value]
  );

  const tooLong = value.length > BLOG_LIMITS.body;
  const writing = mode !== "preview";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-700">Yazı</h2>
        <div className="inline-flex rounded-full border border-gray-200 bg-white p-1" role="tablist" aria-label="Görünüm">
          {(
            [
              ["write", "Yaz", ""],
              ["preview", "Önizle", ""],
              ["split", "Yan yana", "hidden min-[1200px]:inline-flex"],
            ] as const
          ).map(([m, label, extra]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setImageMessage(null);
                onModeChange(m);
              }}
              className={cn(
                "items-center rounded-full px-4 py-1.5 text-sm font-semibold",
                extra || "inline-flex",
                mode === m ? "bg-brand-500 text-white" : "text-gray-600 hover:bg-gray-50"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {writing ? (
        <div className="sticky top-[68px] z-20 -mx-5 mt-3 border-y border-gray-200/70 bg-white/95 px-5 py-2 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Biçimlendirme araçları">
            {groups.map((group, g) => (
              <div key={g} className="flex items-center gap-0.5 border-r border-gray-200 pr-1.5 last-of-type:border-r-0">
                {group.map((tool, i) => (
                  <button
                    key={i}
                    type="button"
                    title={tool.title}
                    disabled={tool.disabled}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={tool.onClick}
                    className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-gray-700 transition hover:bg-gray-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              aria-expanded={helpOpen}
              onClick={() => setHelpOpen((v) => !v)}
              className="ml-auto rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-brand-600 hover:bg-brand-50"
            >
              Biçimlendirme {helpOpen ? "▴" : "▾"}
            </button>
          </div>
          {!uploadImage ? <p className="px-2.5 pb-0.5 text-xs text-gray-500">Görsel eklemek için önce taslağı kaydet.</p> : null}
        </div>
      ) : null}

      {writing && helpOpen ? (
        <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
          <p className="mb-2 text-gray-600">Paragrafları boş bir satırla ayır. Araç çubuğu bu işaretleri senin yerine koyar; elle de yazabilirsin.</p>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,270px)_1fr]">
            {HELP.map((h) => (
              <div key={h.code} className="contents">
                <dt>
                  <code className="whitespace-pre-wrap rounded-md bg-white px-1.5 py-0.5 font-mono text-[12.5px] text-ink ring-1 ring-gray-200">{h.code}</code>
                </dt>
                <dd className="text-gray-600">{h.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {writing && imageMessage ? (
        <p className={cn("mt-3 text-sm", imageMessage.tone === "error" ? "text-danger-600" : "text-gray-600")} role="status">
          {imageMessage.text}
        </p>
      ) : null}

      <div className={cn("mt-3", mode === "split" && "grid gap-5 min-[1200px]:grid-cols-2")}>
        {writing ? (
          <textarea
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Yazının metni"
            aria-invalid={!!error || tooLong || undefined}
            spellCheck
            lang="tr"
            placeholder={"Giriş paragrafıyla başla.\n\n## İlk bölümün başlığı\n\nParagrafları boş bir satırla ayır."}
            className={cn(
              "block min-h-[420px] w-full resize-none overflow-hidden rounded-xl border bg-white px-4 py-3 text-[15.5px] leading-7 text-gray-900 outline-none transition placeholder:text-gray-400 focus:ring-4",
              error || tooLong
                ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/15"
                : "border-gray-300 hover:border-gray-400 focus:border-brand-500 focus:ring-brand-500/15"
            )}
          />
        ) : null}
        {mode !== "write" ? (
          <div className={cn("rounded-xl border border-gray-200 bg-white px-5 py-6 sm:px-8", mode === "split" && "max-h-[80vh] overflow-y-auto")} aria-label="Önizleme">
            {preview}
          </div>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPTED_IMAGES.join(",")}
        aria-label="Yazıya eklenecek görsel"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && void addImage(e.target.files[0])}
      />

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-gray-500">
        <span aria-live="polite">
          {nf.format(stats.words)} kelime · yaklaşık {stats.minutes} dk okuma
          {stats.chars < BLOG_LIMITS.minBodyToPublish ? ` · yayın için en az ${BLOG_LIMITS.minBodyToPublish} karakter (${nf.format(stats.chars)})` : ""}
        </span>
        {droppedImages > 0 ? (
          <span className="font-medium text-amber-700">
            {droppedImages} görsel sitede görünmeyecek: adresi https:// ile başlamalı.
          </span>
        ) : null}
        {error || tooLong ? (
          <span className="font-medium text-danger-600">{error || `Yazı çok uzun: en fazla ${nf.format(BLOG_LIMITS.body)} karakter.`}</span>
        ) : value.length > BLOG_LIMITS.body * 0.9 ? (
          <span>
            {nf.format(value.length)}/{nf.format(BLOG_LIMITS.body)} karakter
          </span>
        ) : null}
      </div>
    </div>
  );
}
