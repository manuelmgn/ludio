export type MarkdownBlock =
  | { type: "p" | "quote"; lines: string[] }
  | { type: "h1" | "h2" | "h3" | "h4"; text: string }
  | { type: "ul"; items: string[] }

/** Parses the basic Markdown block subset supported by Dex (including headings H1–H4). */
export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = []
  let current: MarkdownBlock | null = null
  const flush = () => {
    if (current) blocks.push(current)
    current = null
  }
  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      flush()
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      const level = Math.min(heading[1].length, 4) as 1 | 2 | 3 | 4
      blocks.push({ type: `h${level}`, text: heading[2] })
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      const item = line.replace(/^[-*]\s+/, "")
      if (current && current.type === "ul") current.items.push(item)
      else {
        flush()
        current = { type: "ul", items: [item] }
      }
      continue
    }
    if (line.startsWith(">")) {
      const text = line.replace(/^>\s?/, "")
      if (current && current.type === "quote") current.lines.push(text)
      else {
        flush()
        current = { type: "quote", lines: [text] }
      }
      continue
    }
    if (current && current.type === "p") current.lines.push(line)
    else {
      flush()
      current = { type: "p", lines: [line] }
    }
  }
  flush()
  return blocks
}
