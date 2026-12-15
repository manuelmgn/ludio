"use client"

import { useState, useTransition } from "react"
import { Plus } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { useTransientMessage } from "@/hooks/useTransientMessage"
import { sortByNameAlphabetically } from "@/lib/game-utils"
import { Input } from "@/components/ui/Input"
import { Button } from "@/components/ui/Button"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { ConfirmDeleteInline } from "@/components/ui/ConfirmDeleteInline"
import { InsetExpandableRow } from "@/components/ui/InsetList"

export interface TagManagerItem {
  id: string
  name: string
  isDefault?: boolean
}

interface TagManagerSectionProps {
  title: string
  placeholder: string
  items: TagManagerItem[]
  onAdd: (name: string) => Promise<{ success: boolean; data?: TagManagerItem; error?: string }>
  onDelete: (id: string) => Promise<{ success: boolean; error?: string }>
}

/**
 * Single reusable tag-manager inside an InsetExpandableRow for
 * Plataformas, Tendas, and Plans de subscrición.
 */
export function TagManagerSection({
  title,
  placeholder,
  items: initialItems,
  onAdd,
  onDelete,
}: TagManagerSectionProps) {
  const { t } = useLanguage()
  const [items, setItems] = useState<TagManagerItem[]>(initialItems)
  const [input, setInput] = useState("")
  const [isPending, startTransition] = useTransition()
  const [error, setError, clearError] = useTransientMessage<string>()

  const defaultItems = sortByNameAlphabetically(items.filter((i) => i.isDefault))
  const customItems = sortByNameAlphabetically(items.filter((i) => !i.isDefault))

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) return
    clearError()
    startTransition(async () => {
      const res = await onAdd(trimmed)
      if (res.success && res.data) {
        setItems((prev) => [...prev, res.data!])
        setInput("")
      } else {
        setError(res.error || "Erro ao engadir.")
      }
    })
  }

  const handleDelete = (id: string) => {
    clearError()
    startTransition(async () => {
      const res = await onDelete(id)
      if (res.success) {
        setItems((prev) => prev.filter((i) => i.id !== id))
      } else {
        setError(res.error || "Erro ao eliminar.")
      }
    })
  }

  return (
    <InsetExpandableRow
      title={title}
      summary={<span className="font-mono">{customItems.length}</span>}
    >
      <div className="flex flex-col gap-3 pt-1">
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            maxLength={60}
            disabled={isPending}
          />
          <Button type="submit" size="sm" disabled={isPending || !input.trim()} className="shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t("add")}</span>
          </Button>
        </form>

        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        {customItems.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {customItems.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1 rounded-lg bg-fill-tertiary border border-separator pl-2.5 pr-1 py-1 text-xs text-foreground"
              >
                <span>{item.name}</span>
                <ConfirmDeleteInline
                  disabled={isPending}
                  label={`${t("delete")} ${item.name}`}
                  onConfirm={() => handleDelete(item.id)}
                />
              </span>
            ))}
          </div>
        )}

        {defaultItems.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-separator">
            {defaultItems.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center rounded-lg bg-surface-grouped px-2.5 py-1 text-xs text-muted"
              >
                {item.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </InsetExpandableRow>
  )
}
