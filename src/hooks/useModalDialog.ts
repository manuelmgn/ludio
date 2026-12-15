"use client"

import { useEffect, useRef } from "react"

interface UseModalDialogOptions {
  open: boolean
  onClose: () => void
  /** Enable light-dismiss fallback (click/tap outside) for browsers without `closedby`. */
  lightDismiss?: boolean
}

function isOutsideDialog(e: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect()
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
}

/**
 * Manages a native `<dialog>` element opened via `showModal()`:
 * - Top-layer presentation, inert background, focus containment, and Esc/back dismissal.
 * - Syncs native `close` events back to React `onClose` without double-firing on cleanup.
 * - Provides pointerdown/pointerup outside-click fallback where `closedby="any"` is unsupported.
 */
export function useModalDialog({
  open,
  onClose,
  lightDismiss = true,
}: UseModalDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return

    let closingProgrammatically = false

    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal()
    }

    const handleClose = () => {
      if (!closingProgrammatically) {
        onCloseRef.current()
      }
    }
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
        dialog.close()
      }
      pressedOutside = false
    }

    if (needsLightDismissFallback) {
      dialog.addEventListener("pointerdown", handlePointerDown)
      dialog.addEventListener("pointerup", handlePointerUp)
    }

    return () => {
      dialog.removeEventListener("close", handleClose)
      if (needsLightDismissFallback) {
        dialog.removeEventListener("pointerdown", handlePointerDown)
        dialog.removeEventListener("pointerup", handlePointerUp)
      }
      if (dialog.open) {
        closingProgrammatically = true
        dialog.close()
      }
    }
  }, [open, lightDismiss])

  return dialogRef
}
