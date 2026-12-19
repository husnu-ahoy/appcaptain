/**
 * Toolbar edits for the blog body textarea. Each function takes the text and the
 * selection and returns one replacement (value[start..end] → text) plus the
 * selection to set afterwards, so the editor can apply it as a single undoable step.
 */

export interface TextEdit {
  start: number;
  end: number;
  text: string;
  /** Selection after the edit, in the new text. */
  selStart: number;
  selEnd: number;
}

/** **bold** / *italic*: wraps the selection (or a placeholder); a second press unwraps it. */
export function wrapInline(value: string, s: number, e: number, mark: string, placeholder: string): TextEdit {
  const before = value.slice(0, s);
  const after = value.slice(e);
  const selected = value.slice(s, e);
  const isWrapped =
    before.endsWith(mark) &&
    after.startsWith(mark) &&
    // A single * next to ** is bold, not italic.
    (mark.length > 1 || !(before.endsWith("**") && after.startsWith("**")) || (before.endsWith("***") && after.startsWith("***")));
  if (selected && isWrapped) {
    return { start: s - mark.length, end: e + mark.length, text: selected, selStart: s - mark.length, selEnd: e - mark.length };
  }
  // Marks must touch the words: keep spaces around the selection outside them.
  const lead = /^\s*/.exec(selected)![0];
  const trail = /\s*$/.exec(selected.slice(lead.length))![0];
  const inner = selected.slice(lead.length, selected.length - trail.length) || placeholder;
  const text = `${lead}${mark}${inner}${mark}${trail}`;
  const innerStart = s + lead.length + mark.length;
  return { start: s, end: e, text, selStart: innerStart, selEnd: innerStart + inner.length };
}

/** [text](https://…): selects the address so it can be typed or pasted over. */
export function insertLink(value: string, s: number, e: number): TextEdit {
  const selected = value.slice(s, e).trim();
  if (/^(https?:\/\/|\/|mailto:|tel:)\S*$/i.test(selected)) {
    const label = "bağlantı metni";
    return { start: s, end: e, text: `[${label}](${selected})`, selStart: s + 1, selEnd: s + 1 + label.length };
  }
  const label = selected || "bağlantı metni";
  const url = "https://";
  const text = `[${label}](${url})`;
  const urlStart = s + label.length + 3;
  return { start: s, end: e, text, selStart: urlStart, selEnd: urlStart + url.length };
}

/** The full lines the selection touches. */
function lineRange(value: string, s: number, e: number): { start: number; end: number } {
  const start = value.lastIndexOf("\n", s - 1) + 1;
  // A selection that ends at the very start of a line does not include that line.
  const stop = e > s && value[e - 1] === "\n" ? e - 1 : e;
  const nl = value.indexOf("\n", stop);
  return { start, end: nl === -1 ? value.length : nl };
}

export type LineStyle = "h2" | "h3" | "bullet" | "ordered" | "quote";

const HEADING_MARK = /^\s{0,3}#{1,6}\s+/;
const LIST_MARK = /^\s*(?:[-*+]|\d{1,3}[.)])\s+/;
const QUOTE_MARK = /^\s*>\s?/;

const PLACEHOLDER: Record<LineStyle, string> = {
  h2: "Bölüm başlığı",
  h3: "Ara başlık",
  bullet: "Madde",
  ordered: "Madde",
  quote: "Alıntı",
};

/** Headings, lists and quotes: sets (or, when every line already has it, removes) the line mark. */
export function styleLines(value: string, s: number, e: number, style: LineStyle): TextEdit {
  const range = lineRange(value, s, e);
  const lines = value.slice(range.start, range.end).split("\n");
  const filled = lines.filter((l) => l.trim());

  if (filled.length === 0) {
    const mark = style === "h2" ? "## " : style === "h3" ? "### " : style === "bullet" ? "- " : style === "ordered" ? "1. " : "> ";
    const placeholder = PLACEHOLDER[style];
    const text = `${mark}${placeholder}`;
    const at = range.start + mark.length;
    return { start: range.start, end: range.end, text, selStart: at, selEnd: at + placeholder.length };
  }

  const has = (l: string): boolean => {
    if (style === "h2") return /^\s{0,3}##\s+/.test(l) && !/^\s{0,3}###/.test(l);
    if (style === "h3") return /^\s{0,3}###\s+/.test(l) && !/^\s{0,3}####/.test(l);
    if (style === "bullet") return /^\s*[-*+]\s+/.test(l);
    if (style === "ordered") return /^\s*\d{1,3}[.)]\s+/.test(l);
    return QUOTE_MARK.test(l);
  };
  const remove = filled.every(has);

  let n = 0;
  const out = lines.map((line) => {
    if (style === "quote") {
      if (remove) return line.replace(QUOTE_MARK, "");
      return line.trim() ? `> ${line}` : ">";
    }
    if (!line.trim()) return line;
    const bare = line.replace(style === "h2" || style === "h3" ? HEADING_MARK : LIST_MARK, "").replace(HEADING_MARK, "");
    if (remove) return bare;
    if (style === "h2") return `## ${bare}`;
    if (style === "h3") return `### ${bare}`;
    if (style === "bullet") return `- ${bare}`;
    n += 1;
    return `${n}. ${bare}`;
  });
  const text = out.join("\n");
  const single = lines.length === 1;
  return {
    start: range.start,
    end: range.end,
    text,
    selStart: single ? range.start + text.length : range.start,
    selEnd: range.start + text.length,
  };
}

/** Puts a block on its own lines, with a blank line before and after it. */
export function insertBlock(value: string, s: number, e: number, block: string, select?: { from: number; length: number }): TextEdit {
  const before = value.slice(0, s);
  const after = value.slice(e);
  const pre = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const post = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const text = `${pre}${block}${post}`;
  const blockStart = s + pre.length;
  if (select) return { start: s, end: e, text, selStart: blockStart + select.from, selEnd: blockStart + select.from + select.length };
  const caret = s + text.length;
  return { start: s, end: e, text, selStart: caret, selEnd: caret };
}

/** > [!not] Title / > text. The selected lines become the note's text; the title is selected. */
export function insertNote(value: string, s: number, e: number): TextEdit {
  const title = "Başlık";
  const range = e > s ? lineRange(value, s, e) : { start: s, end: e };
  const body = e > s ? value.slice(range.start, range.end).split("\n").map((l) => (l.trim() ? `> ${l.replace(QUOTE_MARK, "")}` : ">")) : ["> Notun metni"];
  const head = "> [!not] ";
  return insertBlock(value, range.start, range.end, `${head}${title}\n${body.join("\n")}`, { from: head.length, length: title.length });
}

/** ![alt](url) on its own line; the alt text is selected so it can be rewritten. */
export function insertImage(value: string, s: number, e: number, url: string, alt: string): TextEdit {
  return insertBlock(value, s, e, `![${alt}](${url})`, { from: 2, length: alt.length });
}

/** "gocek_koyu-2.jpg" → "gocek koyu 2": a starting point for the alt text. */
export function altFromFileName(name: string): string {
  const stem = name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return stem.replace(/[[\]()]/g, "") || "Görsel";
}
