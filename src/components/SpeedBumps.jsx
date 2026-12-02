import { useEffect } from 'react'
import { animate } from 'framer-motion'

/* ═══════════════════════════════════════════════════════════════════════════
   SPEED BUMPS — a rubber band between the free-scrolling sections.
   CSS scroll-snap can't do this: inside a free (oversized) snap area every
   position is a valid resting place, so a CSS stop either halts every flick
   (snap-stop: always) or does nothing. So: once scrolling has fully come to
   rest — momentum included — the page springs to a section's landing (its
   heading just under the top of the screen):
     · resting in a section with less than HANDOFF of it scrolled off the
       top → springs back to that section's landing
     · more than HANDOFF scrolled off → springs on to the next section's
     · just short of the first landing (within CAPTURE) → pulled onto it
   A flick only counts once it has stopped, and any new input cancels the
   spring at once.
   ═══════════════════════════════════════════════════════════════════════════ */
const CAPTURE = 0.22 //     how close (in screens) a resting point above the first landing must be to be pulled onto it
const SETTLE_MS = 140 //    quiet time after the last scroll event before we call it "at rest"
const GLIDE = { type: 'spring', stiffness: 170, damping: 26, mass: 1 } // the spring onto a landing
const HANDOFF = 0.5 //      fraction of a section scrolled off the top before it hands on to the next
const HEAD_ROOM = 0.0225 // breathing room (in screens) left above a section's kicker + hairline when it lands

// A section's landing in page coordinates — its header just under the top of
// the screen, kicker and hairline in view — and the section's height.
function landingOf(id) {
  const el = document.getElementById(id)
  if (!el) return null
  const vh = window.innerHeight
  // a section revealed by a PressPin release stays pinned until the release
  // has played, and only starts moving after that — see Transitions.jsx
  const pin = el.closest('[data-pin-release]')
  const top = pin
    ? pin.getBoundingClientRect().top + window.scrollY + parseFloat(pin.dataset.pinRelease) * vh
    : el.getBoundingClientRect().top + window.scrollY
  // frame the header, not the section box, whatever its padding or centring
  const head = el.querySelector('header')
  const headTop = head ? head.getBoundingClientRect().top - el.getBoundingClientRect().top : 0
  const room = Math.min(24, Math.max(12, vh * HEAD_ROOM))
  return { at: top + headTop - room, height: el.offsetHeight }
}

// where a page resting at y should spring to, or null to leave it be
function targetFor(y, ids) {
  const lands = ids.map(landingOf).filter(Boolean)
  if (!lands.length) return null
  const first = lands[0]
  if (y < first.at) return first.at - y < window.innerHeight * CAPTURE ? first.at : null
  for (let i = 0; i < lands.length; i++) {
    const { at, height } = lands[i]
    const next = lands[i + 1]
    if (next && y >= next.at) continue // further down the page
    const past = (y - at) / height
    if (past < HANDOFF) return at // rubber band back onto this section
    // past halfway: on to the next section; the last one hands over to the
    // paged run after it (CSS snap), so leave that be
    return next ? next.at : null
  }
  return null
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
      if (root.style.overflow === 'hidden') return // cards / a lightbox open: page is locked
      if (document.querySelector('.z-\\[200\\]')) return // a page transition is running
      const y = window.scrollY
      const to = targetFor(y, ids)
      if (to === null || Math.abs(to - y) < 2) return
      glide = animate(y, to, {
        ...GLIDE,
        restDelta: 0.5,
        onUpdate: (v) => window.scrollTo({ top: v, behavior: 'instant' }),
        onComplete: () => (glide = null),
      })
    }
    const onScroll = () => {
      if (glide) return // our own spring — don't re-trigger
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_MS)
    }
    // input from you takes over immediately. A trackpad's momentum tail sends
    // a trickle of tiny wheel deltas — those don't count as taking over.
    const interrupt = (e) => {
      if (!glide) return
      if (e.type === 'wheel' && Math.abs(e.deltaY) < 4) return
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
