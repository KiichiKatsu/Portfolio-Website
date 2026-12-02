import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { UI_CONFIG } from '../ui-config.js'

const INK = '#0b0b0d'
const W = UI_CONFIG.wipe
const C = UI_CONFIG.curtain
const Q = UI_CONFIG.quick
const CURTAIN = { duration: C.durationMs / 1000, ease: C.ease }
// frequency of use: after the first jump(s), a plain slide + a faster split
const QUICK_WIPE = { keyframes: ['100%', '0%'], transition: { duration: Q.wipeMs / 1000, ease: Q.ease } }
const QUICK_CURTAIN = { duration: Q.curtainMs / 1000, ease: Q.ease }

// Phase 1: build the heavy-but-flowing wipe from the tuning config.
// x (translateX of the sheet) runs 100% → 0% (covering) as:
//   100 --burst--> (s1 - overshoot) --spring--> s1 --drift--> s1+d
//       --haul--> (s2 - overshoot) --spring--> s2 --drift--> s2+d --flow--> 0
// where sN = 100 - stopN. The overshoot + spring-back is the bounce.
function buildWipe() {
  const s1 = 100 - W.stop1Pct
  const s2 = 100 - W.stop2Pct
  const o = W.overshootPct
  const d = W.settleDriftPct

  const segMs = [
    W.burstMs,
    W.bounceMs,
    W.pause1Ms,
    W.dragMs,
    W.bounceMs,
    W.pause2Ms,
    W.finalMs,
  ]
  const total = segMs.reduce((a, b) => a + b, 0)
  const times = [0]
  let acc = 0
  for (const ms of segMs) {
    acc += ms
    times.push(acc / total)
  }

  return {
    keyframes: [
      '100%',
      `${s1 - o}%`,
      `${s1}%`,
      `${s1 + d}%`,
      `${s2 - o}%`,
      `${s2}%`,
      `${s2 + d}%`,
      '0%',
    ],
    transition: {
      duration: total / 1000,
      times,
      ease: [
        W.easeBurst,
        W.easeBounce,
        W.easeRelax,
        W.easeDrag,
        W.easeBounce,
        W.easeRelax,
        W.easeFinal,
      ],
    },
  }
}
const WIPE = buildWipe()

// Where an in-page jump should land. Sections opening with a PressPin release
// are fully covered in ink for their first screen(s), so land just past it.
function targetTop(id) {
  if (!id) return 0
  const el = document.getElementById(id)
  if (!el) return null
  const pin = el.closest('[data-pin-release]')
  if (pin) {
    return pin.getBoundingClientRect().top + window.scrollY + parseFloat(pin.dataset.pinRelease) * window.innerHeight
  }
  return el.getBoundingClientRect().top + window.scrollY
}

// In-page jumps further than this (in screens) get the full wipe + curtain;
// shorter ones just scroll smoothly.
const FAR_SCREENS = 1.2

const Ctx = createContext(null)
export const usePageTransition = () => useContext(Ctx)

/**
 * Drives a two-phase transition — between pages, and for long jumps within
 * the page (more than FAR_SCREENS away):
 *   1. WIPE    — one ink-black sheet is dragged in from the right with visible
 *                effort (bursts, stalls, hauls, stalls, pulls home).
 *   2. CURTAIN — once covered (route swapped underneath), it splits at the
 *                exact centre and opens out to both edges.
 */
export function PageTransitionProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [phase, setPhase] = useState('idle') // idle | wipe | cover | curtain
  const pending = useRef(null)
  const coveredRef = useRef(false)
  const uses = useRef(0) // jumps run so far this visit
  const [quick, setQuick] = useState(false)
  const reduce = useReducedMotion()

  // reduced motion: no sheet at all — just go there
  const jumpNow = (to, scrollTo) => {
    if (to) navigate(to)
    requestAnimationFrame(() =>
      window.scrollTo({ top: targetTop(scrollTo) ?? 0, behavior: 'instant' }),
    )
  }
  const start = (next) => {
    pending.current = next
    coveredRef.current = false
    setQuick(uses.current >= Q.fullUses)
    uses.current += 1
    setPhase('wipe')
  }

  const go = useCallback(
    (to, scrollTo) => {
      if (phase !== 'idle') return
      const samePath = (location.pathname || '/') === to
      if (samePath) {
        const top = targetTop(scrollTo)
        if (top === null) return
        const far = Math.abs(top - window.scrollY) > window.innerHeight * FAR_SCREENS
        if (!far) {
          window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' })
          return
        }
        if (reduce) return jumpNow(null, scrollTo)
        // a long jump on the same page: cover with the wipe, jump underneath,
        // then open the curtain on the destination
        start({ to: null, scrollTo })
        return
      }
      if (reduce) return jumpNow(to, scrollTo)
      start({ to, scrollTo })
    },
    [phase, location.pathname, reduce],
  )

  // Fired when the wipe sheet has fully covered the screen.
  const handleCovered = () => {
    if (coveredRef.current) return
    coveredRef.current = true
    const next = pending.current
    pending.current = null
    setPhase('cover')
    if (next?.to) navigate(next.to)
    window.setTimeout(() => {
      // 'instant' — the stylesheet's smooth scrolling would otherwise crawl
      // the page along under the cover
      window.scrollTo({ top: targetTop(next?.scrollTo) ?? 0, behavior: 'instant' })
      setPhase('curtain')
    }, quick ? Q.holdMs : C.holdMs)
  }

  const handleRevealed = () => setPhase('idle')

  return (
    <Ctx.Provider value={{ go, transitioning: phase !== 'idle' }}>
      {children}

      {phase !== 'idle' && (
        <div
          aria-hidden="true"
          className="pointer-events-auto fixed inset-0 z-[200] overflow-hidden"
        >
          {/* wipe sheet — carries both curtain halves in as one solid cover */}
          <motion.div
            className="absolute inset-0"
            initial={{ x: '100%' }}
            animate={{ x: (quick ? QUICK_WIPE : WIPE).keyframes }}
            transition={(quick ? QUICK_WIPE : WIPE).transition}
            onAnimationComplete={handleCovered}
          >
            <motion.div
              className="absolute inset-y-0 left-0 w-[51%]"
              style={{ background: INK }}
              initial={{ x: '0%' }}
              animate={{ x: phase === 'curtain' ? '-101%' : '0%' }}
              transition={quick ? QUICK_CURTAIN : CURTAIN}
            />
            <motion.div
              className="absolute inset-y-0 right-0 w-[51%]"
              style={{ background: INK }}
              initial={{ x: '0%' }}
              animate={{ x: phase === 'curtain' ? '101%' : '0%' }}
              transition={quick ? QUICK_CURTAIN : CURTAIN}
              onAnimationComplete={() => {
                if (phase === 'curtain') handleRevealed()
              }}
            />
          </motion.div>
        </div>
      )}
    </Ctx.Provider>
  )
}

/**
 * Drop-in replacement for <Link>. Nearby same-page targets scroll smoothly;
 * far ones (and cross-page targets) run the cinematic wipe + curtain.
 * `scrollTo` is the id of the section to land on.
 */
export function TransitionLink({
  to,
  scrollTo,
  onNavigate,
  className,
  children,
  ...rest
}) {
  const { go } = usePageTransition()

  const onClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
    e.preventDefault()
    onNavigate?.()
    go(to, scrollTo)
  }

  return (
    <a href={`#${to}`} onClick={onClick} className={className} {...rest}>
      {children}
    </a>
  )
}
