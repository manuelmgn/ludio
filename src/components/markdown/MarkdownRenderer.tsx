import React from "react"
import { cn } from "@/components/ui/GlassPanel"

const SAFE_URL = /^(https?:\/\/|\/)/

const INLINE = /(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)/g

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    const index = m.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    const key = `${keyPrefix}-${i++}`
    if (m[1]) {
      nodes.push(
        SAFE_URL.test(m[3]) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={key} src={m[3]} alt={m[2]} loading="lazy" className="my-2 max-h-96 rounded-xl border border-separator" />
        ) : (
          m[0]
        )
      )
    } else if (m[4]) {
      nodes.push(
        SAFE_URL.test(m[6]) ? (
          <a key={key} href={m[6]} target="_blank" rel="noopener noreferrer" className="text-primary-text underline underline-offset-2">
            {m[5]}
          </a>
        ) : (
          m[5]
        )
      )
    } else if (m[7]) {
      nodes.push(<strong key={key}>{m[8]}</strong>)
    } else if (m[9]) {
      nodes.push(<em key={key}>{m[10]}</em>)
    }
    last = index + m[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

type Block =
  | { type: "p" | "quote"; lines: string[] }
  | { type: "h2" | "h3"; text: string }
  | { type: "ul"; items: string[] }

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = []
  let current: Block | null = null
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
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      blocks.push({ type: heading[1].length === 1 ? "h2" : heading[1].length === 2 ? "h2" : "h3", text: heading[2] })
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      const item = line.replace(/^[-*]\s+/, "")
      if (current && (current as Block).type === "ul") (current as { items: string[] }).items.push(item)
      else {
        flush()
        current = { type: "ul", items: [item] }
      }
      continue
    }
    if (line.startsWith(">")) {
      const text = line.replace(/^>\s?/, "")
      if (current && (current as Block).type === "quote") (current as { lines: string[] }).lines.push(text)
      else {
        flush()
        current = { type: "quote", lines: [text] }
      }
      continue
    }
    if (current && (current as Block).type === "p") (current as { lines: string[] }).lines.push(line)
    else {
      flush()
      current = { type: "p", lines: [line] }
    }
  }
  flush()
  return blocks
}

/** Safe, dependency-free renderer for the basic Markdown subset Dex supports (no raw HTML). */
export function MarkdownRenderer({ source, className }: { source: string; className?: string }) {
  const blocks = parseBlocks(source)
  return (
    <div className={cn("text-[15px] leading-relaxed text-foreground space-y-3 break-words", className)}>
      {blocks.map((b, i) => {
        const key = `b${i}`
        switch (b.type) {
          case "h2":
            return <h3 key={key} className="font-display text-xl font-bold mt-2">{renderInline(b.text, key)}</h3>
          case "h3":
            return <h4 key={key} className="font-display text-base font-bold mt-1">{renderInline(b.text, key)}</h4>
          case "ul":
            return (
              <ul key={key} className="list-disc pl-5 space-y-1">
                {b.items.map((it, j) => <li key={j}>{renderInline(it, `${key}-${j}`)}</li>)}
              </ul>
            )
          case "quote":
            return (
              <blockquote key={key} className="border-l-2 border-primary-border pl-3 text-muted italic">
                {renderInline(b.lines.join(" "), key)}
              </blockquote>
            )
          default:
            return <p key={key}>{renderInline(b.lines.join("\n"), key)}</p>
        }
      })}
    </div>
  )
}
