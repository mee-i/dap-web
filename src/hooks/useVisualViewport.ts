import { useEffect, useRef, useState } from 'react'

export interface VisualViewportState {
  isMobile: boolean
  height: number | null
  offsetTop: number
  keyboardInset: number
  isKeyboardOpen: boolean
}

const MOBILE_BREAKPOINT = 1024

export function useVisualViewport(): VisualViewportState {
  const maxHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 0,
  )
  const lastWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 0,
  )

  const [state, setState] = useState<VisualViewportState>(() => {
    if (typeof window === 'undefined') {
      return {
        isMobile: false,
        height: null,
        offsetTop: 0,
        keyboardInset: 0,
        isKeyboardOpen: false,
      }
    }
    const vv = window.visualViewport
    return {
      isMobile: window.innerWidth < MOBILE_BREAKPOINT,
      height: vv ? Math.round(vv.height) : window.innerHeight,
      offsetTop: vv ? Math.round(vv.offsetTop) : 0,
      keyboardInset: 0,
      isKeyboardOpen: false,
    }
  })

  useEffect(() => {
    if (typeof window === 'undefined') return

    const update = () => {
      const w = window.innerWidth
      const isMobile = w < MOBILE_BREAKPOINT
      const vv = window.visualViewport
      const visibleHeight = vv ? Math.round(vv.height) : window.innerHeight
      const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0

      // Reset baseline max height on orientation / width change
      if (Math.abs(w - lastWidthRef.current) > 40) {
        lastWidthRef.current = w
        maxHeightRef.current = Math.max(window.innerHeight, visibleHeight)
      } else {
        maxHeightRef.current = Math.max(maxHeightRef.current, window.innerHeight, visibleHeight)
      }

      // Overlay inset (iOS Safari / browsers that don't shrink layout viewport)
      const overlayInset = vv
        ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
        : 0

      // Keyboard detection works for BOTH resizes-content (innerHeight shrinks) and resizes-visual (vv.height shrinks)
      const shrinkFromMax = Math.max(0, maxHeightRef.current - visibleHeight)
      const isKeyboardOpen = isMobile && (overlayInset > 100 || shrinkFromMax > 130)

      setState((prev) => {
        if (
          prev.isMobile === isMobile &&
          prev.height === visibleHeight &&
          prev.offsetTop === offsetTop &&
          prev.keyboardInset === overlayInset &&
          prev.isKeyboardOpen === isKeyboardOpen
        ) {
          return prev
        }
        return {
          isMobile,
          height: visibleHeight,
          offsetTop,
          keyboardInset: overlayInset,
          isKeyboardOpen,
        }
      })
    }

    update()

    const vv = window.visualViewport
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)

    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
    }
  }, [])

  return state
}
