"use client"

import { useCallback, useEffect, useRef, useState } from "react"

interface UseModalDialogOptions {
  open: boolean
  onClose: () => void
  /** Enable light-dismiss fallback (click/tap outside) for browsers without `closedby`. */
  lightDismiss?: boolean
}

const EXIT_TIMEOUT_MS = 450

function isOutsideDialog(e: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect()
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
}

async function waitForDialogExit(dialog: HTMLDialogElement): Promise<void> {
  if (typeof dialog.getAnimations !== "function") return
  // Force a style flush so transitions triggered by `data-closing` are registered
  dialog.getBoundingClientRect()
  // Only await animations on the dialog itself and its ::backdrop (ignore descendant spinners)
  const animations = dialog
    .getAnimations({ subtree: true })
    .filter((a) => (a.effect as KeyframeEffect | null)?.target === dialog)
  if (animations.length === 0) return

  await Promise.race([
    Promise.allSettled(animations.map((a) => a.finished)),
    new Promise((resolve) => window.setTimeout(resolve, EXIT_TIMEOUT_MS)),
  ])
}

/**
 * Manages a native `<dialog>` element opened via `showModal()`:
 * - Top-layer presentation, inert background, focus containment, and Esc/back dismissal.
 * - Coordinates smooth entry (`@starting-style`) and exit (`data-closing` + `getAnimations`)
 *   transitions across Chromium, Safari, and Firefox before closing/unmounting.
 * - Provides pointerdown/pointerup outside-click fallback where `closedby="any"` is unsupported.
 */
export function useModalDialog({
  open,
  onClose,
  lightDismiss = true,
}: UseModalDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)
  const closingRef = useRef(false)
  const [rendered, setRendered] = useState(open)

  // Keep mounted while open; defer unmount until exit animation finishes
  if (open && !rendered) {
    setRendered(true)
  }

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  const finishClose = useCallback(async (notifyParent: boolean) => {
    const dialog = dialogRef.current
    if (!dialog || !dialog.open) {
      closingRef.current = false
      if (!notifyParent) setRendered(false)
      return
    }
    if (closingRef.current) return
    closingRef.current = true

    dialog.setAttribute("data-closing", "")
    await waitForDialogExit(dialog)

    // Unmounted or re-opened mid-exit: abort closing
    if (!dialog.isConnected || !dialog.hasAttribute("data-closing")) {
      closingRef.current = false
      return
    }

    dialog.removeAttribute("data-closing")
    dialog.removeAttribute("data-entered")
    dialog.close()
    closingRef.current = false

    if (notifyParent) {
      onCloseRef.current()
    } else {
      setRendered(false)
    }
  }, [])

  const requestClose = useCallback(() => {
    void finishClose(true)
  }, [finishClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!rendered || !dialog) return

    if (open) {
      // Cancel any in-progress exit transition if reopened
      dialog.removeAttribute("data-closing")
      closingRef.current = false

      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal()
      }

      // Flush closed styles and wait a full paint before promoting to `data-entered`
      // so Safari/WebKit never coalesces the initial opacity:0 frame with the open state.
      dialog.getBoundingClientRect()
      let innerRafId = 0
      const rafId = window.requestAnimationFrame(() => {
        innerRafId = window.requestAnimationFrame(() => {
          if (dialog.isConnected && dialog.open && !dialog.hasAttribute("data-closing")) {
            dialog.setAttribute("data-entered", "")
          }
        })
      })

      return () => {
        window.cancelAnimationFrame(rafId)
        window.cancelAnimationFrame(innerRafId)
      }
    } else if (dialog.open) {
      void finishClose(false)
    } else {
      setRendered(false)
    }
  }, [open, rendered, finishClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!rendered || !dialog) return

    const handleCancel = (e: Event) => {
      e.preventDefault()
      void finishClose(true)
    }

    const handleClose = () => {
      // Only notify if closed externally without going through finishClose
      if (!closingRef.current && open) {
        onCloseRef.current()
      }
    }

    dialog.addEventListener("cancel", handleCancel)
    dialog.addEventListener("close", handleClose)

    // Fallback for browsers without native `closedby` (e.g. Safari)
    const needsLightDismissFallback =
      lightDismiss &&
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)

    let pressedOutside = false
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutsideDialog(e, dialog)
    }
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutsideDialog(e, dialog)) {
        void finishClose(true)
      }
      pressedOutside = false
    }

    if (needsLightDismissFallback) {
      dialog.addEventListener("pointerdown", handlePointerDown)
      dialog.addEventListener("pointerup", handlePointerUp)
    }

    return () => {
      dialog.removeEventListener("cancel", handleCancel)
      dialog.removeEventListener("close", handleClose)
      if (needsLightDismissFallback) {
        dialog.removeEventListener("pointerdown", handlePointerDown)
        dialog.removeEventListener("pointerup", handlePointerUp)
      }
    }
  }, [rendered, open, lightDismiss, finishClose])

  return { dialogRef, rendered, requestClose }
}
