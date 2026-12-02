import { useEffect } from 'react'
import { animate } from 'framer-motion'

/* ═══════════════════════════════════════════════════════════════════════════
   SPEED BUMPS — soft detents for the free-scrolling stretches.
   CSS scroll-snap can't do this: inside a free (oversized) snap area every
   position is a valid resting place, so a CSS stop either halts every flick
   (snap-stop: always) or does nothing. So: once scrolling has fully come to
   rest — momentum included — and the screen is within CAPTURE of a section
   edge, the page eases onto that edge, framing the section. A fast flick that
   ends somewhere else is left alone, and any new input cancels the ease.
   ═══════════════════════════════════════════════════════════════════════════ */
const CAPTURE = 0.22 //     how close (in screens) a resting point must be to an edge to be pulled onto it
const SETTLE_MS = 140 //    quiet time after the last scroll event before we call it "at rest"
const GLIDE = { type: 'spring', stiffness: 110, damping: 22, mass: 1 } // the ease onto the edge
const HEAD_ROOM = 0.09 //   breathing room (in screens) left above a section's kicker + hairline when it lands

// A section's edges in page coordinates: its top at the top of the screen,
// and — if it's taller than the screen — its bottom at the bottom.
function edgesOf(id) {
  const el = document.getElementById(id)
  if (!el) return []
  const vh = window.innerHeight
  // a section revealed by a PressPin release only arrives once the reveal has
  // played (it's pinned under the ink until then) — see PageTransition.jsx
  const pin = el.closest('[data-pin-release]')
  const top = pin
    ? pin.getBoundingClientRect().top + window.scrollY + parseFloat(pin.dataset.pinRelease) * vh
    : el.getBoundingClientRect().top + window.scrollY
  // frame the header, not the section box: the kicker sits HEAD_ROOM below
  // the top of the screen, whatever padding or centring the section has
  const head = el.querySelector('header')
  const headTop = head ? head.getBoundingClientRect().top - el.getBoundingClientRect().top : 0
  const room = Math.min(96, Math.max(48, vh * HEAD_ROOM))
  const edges = [top + headTop - room]
  if (el.offsetHeight > vh + 40) edges.push(top + el.offsetHeight - vh)
  return edges
}

export default function SpeedBumps({ ids }) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    let glide = null
    const stop = () => {
      glide?.stop()
      glide = null
    }
    const settle = () => {
      if (glide) return
      const root = document.documentElement
      if (root.style.overflow === 'hidden') return // cards open: page is locked
      if (document.querySelector('.z-\\[200\\]')) return // a page transition is running
      const y = window.scrollY
      const reach = window.innerHeight * CAPTURE
      let best = null
      for (const id of ids) {
        for (const edge of edgesOf(id)) {
          const d = Math.abs(edge - y)
          if (d < reach && (best === null || d < Math.abs(best - y))) best = edge
        }
      }
      if (best === null || Math.abs(best - y) < 2) return
      glide = animate(y, best, {
        ...GLIDE,
        onUpdate: (v) => window.scrollTo({ top: v, behavior: 'instant' }),
        onComplete: () => (glide = null),
      })
    }
    const onScroll = () => {
      if (glide) return // our own ease — don't re-trigger
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_MS)
    }
    // any input from you takes over immediately
    const interrupt = () => {
      if (!glide) return
      stop()
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_MS)
    }
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown']
    window.addEventListener('scroll', onScroll, { passive: true })
    inputs.forEach((ev) => window.addEventListener(ev, interrupt, { passive: true }))
    return () => {
      stop()
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
      inputs.forEach((ev) => window.removeEventListener(ev, interrupt))
    }
  }, [ids])
  return null
}
