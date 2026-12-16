export type HeadingLevel = 1 | 2 | 3 | 4
export type MarkdownAction = "h1" | "h2" | "h3" | "h4" | "heading" | "bold" | "italic" | "list" | "quote"

export interface TextEdit {
  value: string
  selectionStart: number
  selectionEnd: number
}

function wrap(value: string, start: number, end: number, mark: string): TextEdit {
  const selected = value.slice(start, end)
  const hasMarks =
    selected.length >= mark.length * 2 && selected.startsWith(mark) && selected.endsWith(mark)
  if (hasMarks) {
    const inner = selected.slice(mark.length, selected.length - mark.length)
    return {
      value: value.slice(0, start) + inner + value.slice(end),
      selectionStart: start,
      selectionEnd: start + inner.length,
    }
  }
  const body = selected || ""
  return {
    value: value.slice(0, start) + mark + body + mark + value.slice(end),
    selectionStart: start + mark.length,
    selectionEnd: start + mark.length + body.length,
  }
}

function prefixLines(value: string, start: number, end: number, prefix: string): TextEdit {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1
  const nextBreak = value.indexOf("\n", end)
  const lineEnd = nextBreak === -1 ? value.length : nextBreak
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split("\n")
  const allPrefixed = lines.every((l) => l.startsWith(prefix))
  const next = lines.map((l) => (allPrefixed ? l.slice(prefix.length) : prefix + l)).join("\n")
  return {
    value: value.slice(0, lineStart) + next + value.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + next.length,
  }
}

const HEADING_PREFIX_RE = /^#{1,6}\s+/

function applyHeading(value: string, start: number, end: number, level: HeadingLevel): TextEdit {
  const prefix = `${"#".repeat(level)} `
  const lineStart = value.lastIndexOf("\n", start - 1) + 1
  const nextBreak = value.indexOf("\n", end)
  const lineEnd = nextBreak === -1 ? value.length : nextBreak
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split("\n")
  const allTarget = lines.every((l) => l.startsWith(prefix))
  const next = lines
    .map((l) => (allTarget ? l.slice(prefix.length) : prefix + l.replace(HEADING_PREFIX_RE, "")))
    .join("\n")
  return {
    value: value.slice(0, lineStart) + next + value.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + next.length,
  }
}

/** Pure text transformation behind the Bear-style toolbar (testable without a DOM). */
export function applyMarkdownAction(
  action: MarkdownAction,
  value: string,
  selectionStart: number,
  selectionEnd: number
): TextEdit {
  switch (action) {
    case "bold":
      return wrap(value, selectionStart, selectionEnd, "**")
    case "italic":
      return wrap(value, selectionStart, selectionEnd, "*")
    case "h1":
      return applyHeading(value, selectionStart, selectionEnd, 1)
    case "h2":
    case "heading":
      return applyHeading(value, selectionStart, selectionEnd, 2)
    case "h3":
      return applyHeading(value, selectionStart, selectionEnd, 3)
    case "h4":
      return applyHeading(value, selectionStart, selectionEnd, 4)
    case "list":
      return prefixLines(value, selectionStart, selectionEnd, "- ")
    case "quote":
      return prefixLines(value, selectionStart, selectionEnd, "> ")
  }
}

/** Inserts text (e.g. an image reference) at the cursor on its own paragraph. */
export function insertAtCursor(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string
): TextEdit {
  const before = value.slice(0, selectionStart)
  const after = value.slice(selectionEnd)
  const lead = before && !before.endsWith("\n") ? "\n\n" : ""
  const trail = after && !after.startsWith("\n") ? "\n\n" : ""
  const inserted = lead + snippet + trail
  const caret = before.length + inserted.length
  return { value: before + inserted + after, selectionStart: caret, selectionEnd: caret }
}
