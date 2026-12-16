"use client"

import React, { useState } from "react"
import { cn } from "@/components/ui/GlassPanel"
import { ImageLightbox } from "@/components/ui/ImageLightbox"
import { useLanguage } from "@/contexts/LanguageContext"
import { parseMarkdownBlocks } from "@/lib/markdown-blocks"

const SAFE_URL = /^(https?:\/\/|\/)/

const INLINE = /(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)/g

function renderInline(
  text: string,
  keyPrefix: string,
  onOpenImage: ((src: string, alt: string) => void) | null,
  isPreview: boolean
): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    const index = m.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    const key = `${keyPrefix}-${i++}`
    if (m[1]) {
      const alt = m[2] || ""
      const src = m[3]
      if (!SAFE_URL.test(src)) {
        nodes.push(m[0])
      } else if (isPreview || !onOpenImage) {
        nodes.push(
          <span
            key={key}
            className="block my-1.5 rounded-lg overflow-hidden border border-separator w-fit"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} loading="lazy" className="max-h-28 object-contain" />
          </span>
        )
      } else {
        nodes.push(
          <button
            key={key}
            type="button"
            onClick={() => onOpenImage(src, alt)}
            className="block my-2 rounded-xl overflow-hidden border border-separator hover:border-separator-strong transition-colors cursor-zoom-in"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} loading="lazy" className="max-h-96 object-contain" />
          </button>
        )
      }
    } else if (m[4]) {
      if (!SAFE_URL.test(m[6])) {
        nodes.push(m[5])
      } else if (isPreview) {
        nodes.push(
          <span key={key} className="text-primary-text underline underline-offset-2">
            {m[5]}
          </span>
        )
      } else {
        nodes.push(
          <a key={key} href={m[6]} target="_blank" rel="noopener noreferrer" className="text-primary-text underline underline-offset-2">
            {m[5]}
          </a>
        )
      }
    } else if (m[7]) {
      nodes.push(
        <strong key={key} className={isPreview ? "font-semibold text-foreground" : undefined}>
          {m[8]}
        </strong>
      )
    } else if (m[9]) {
      nodes.push(<em key={key}>{m[10]}</em>)
    }
    last = index + m[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

interface MarkdownRendererProps {
  source: string
  /** "preview" renders compact, non-interactive reading mode safe to nest inside links/cards. */
  variant?: "default" | "preview"
  className?: string
}

/** Safe, dependency-free renderer for the basic Markdown subset Dex supports (no raw HTML). */
export function MarkdownRenderer({ source, variant = "default", className }: MarkdownRendererProps) {
  const { t } = useLanguage()
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null)
  const isPreview = variant === "preview"
  const openImage = isPreview ? null : (src: string, alt: string) => setLightbox({ src, alt })
  const blocks = parseMarkdownBlocks(source)

  return (
    <>
      <div
        className={cn(
          isPreview
            ? "text-sm leading-relaxed text-muted space-y-2 break-words"
            : "text-[15px] leading-relaxed text-foreground space-y-3 break-words",
          className
        )}
      >
        {blocks.map((b, i) => {
          const key = `b${i}`
          switch (b.type) {
            case "h1":
              return isPreview ? (
                <p key={key} className="font-display text-base font-bold text-foreground">
                  {renderInline(b.text, key, openImage, true)}
                </p>
              ) : (
                <h2 key={key} className="font-display text-2xl font-bold mt-2.5 text-foreground">
                  {renderInline(b.text, key, openImage, false)}
                </h2>
              )
            case "h2":
              return isPreview ? (
                <p key={key} className="font-display text-[15px] font-bold text-foreground">
                  {renderInline(b.text, key, openImage, true)}
                </p>
              ) : (
                <h3 key={key} className="font-display text-xl font-bold mt-2 text-foreground">
                  {renderInline(b.text, key, openImage, false)}
                </h3>
              )
            case "h3":
              return isPreview ? (
                <p key={key} className="font-display text-sm font-bold text-foreground">
                  {renderInline(b.text, key, openImage, true)}
                </p>
              ) : (
                <h4 key={key} className="font-display text-base font-bold mt-1.5 text-foreground">
                  {renderInline(b.text, key, openImage, false)}
                </h4>
              )
            case "h4":
              return isPreview ? (
                <p key={key} className="font-display text-[13px] font-semibold text-foreground/90">
                  {renderInline(b.text, key, openImage, true)}
                </p>
              ) : (
                <h5 key={key} className="font-display text-sm font-semibold text-foreground/90 mt-1">
                  {renderInline(b.text, key, openImage, false)}
                </h5>
              )
            case "ul":
              return (
                <ul key={key} className={cn("list-disc", isPreview ? "pl-4 space-y-0.5" : "pl-5 space-y-1")}>
                  {b.items.map((it, j) => (
                    <li key={j}>{renderInline(it, `${key}-${j}`, openImage, isPreview)}</li>
                  ))}
                </ul>
              )
            case "quote":
              return (
                <blockquote
                  key={key}
                  className={cn("border-l-2 border-primary-border text-muted italic", isPreview ? "pl-2.5" : "pl-3")}
                >
                  {renderInline(b.lines.join(" "), key, openImage, isPreview)}
                </blockquote>
              )
            default:
              return <p key={key}>{renderInline(b.lines.join("\n"), key, openImage, isPreview)}</p>
          }
        })}
      </div>
      {!isPreview && lightbox && (
        <ImageLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          ariaLabel={t("gallery_lightbox_aria")}
          closeLabel={t("close")}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  )
}
