import { useLayoutEffect, useRef } from 'react'
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useInkMask } from './Transitions.jsx'

/* ═══════════════════════════════════════════════════════════════════════════
   PROMPTER — the teleprompter behind the statements and Experience.
   tuning
   Each PASSAGE is BISTABLE, like the buttons and the press circle: scroll past
   its ON threshold and the whole statement commits — its lines then light up
   one after another on their own clock, each left to right at a reading pace.
   Scroll back below the (lower) OFF threshold and it dims again. Where you
   stop scrolling never leaves a passage half-lit.
   ═══════════════════════════════════════════════════════════════════════════ */
const READ_S = 1.1 //        seconds for one line to light up, left to right
const NEXT_AT = 0.85 //      a line starts once the one before is this far lit (overlap)
const DIM_S = 0.6 //         seconds to dim a passage again (all lines together)
const ON = 0.06 //           slot progress that commits a passage
const OFF = 0.01 //          …and that it must fall back below to dim
const DIM = 0.14 //          opacity of a letter that hasn't lit yet

/* STAGE (opt-in, `stage`) — a vertical reel instead of one passage at a time:
   the current passage is spotlit in the centre; the next waits underneath as
   a preview (feed-forward) and the previous sits above, both smaller, blurred
   and greyed out. Each step pushes the whole reel up one place. */
const STAGE_SCALE = 0.5 //   size of the passages either side of the current one
const STAGE_BLUR = 5 //      px of blur on them
const STAGE_FADE = 0.3 //    their opacity (greyed out on the ink)
const STAGE_SPACE = 44 //    px of air between the current passage and its neighbours

/* PAGES — each statement has a rest point where it's fully lit, and each rest
   point is a scroll-snap stop, so the statements page like slides. */
const SLOT = 1 //            screens of scrolling per passage (default; see `slot`)
const HOLD = 0.68 //         where in its slot each statement rests
// The section is tucked under the end of a press (and a release under its
// end): the first passage rests exactly where the press finishes, and the
// exit starts the moment you leave the last one. Between rest points there's
// one SLOT of scrolling; nothing dead before or after.

// Paging is on (html.statement-snap) while any prompter is mounted.
let snapUsers = 0

/**
 * A dark section several screens tall whose inner frame sticks to the
 * viewport while its passages play through one at a time, paged by scroll
 * snapping. Each passage's `text` lights up line by line; its optional `lead`
 * (above) and `body` (below) ride along with it. `header` stays put at the
 * top of the frame.
 *
 * Lines are measured from the real layout (and re-measured on resize), each
 * letter's opacity reads its line's CSS variable (--l0, --l1, …), and one rAF
 * loop ramps those variables — so nothing re-renders.
 */
export default function Prompter({
  id,
  label,
  items: passages,
  header,
  textClass,
  fallback,
  slot = SLOT, //      screens of scrolling per passage — shorter = quicker to flick through
  overview = false, // one closing page after the last passage: the whole list, centred
  stage = false, //    previous/next passages stay visible either side, out of focus (see STAGE)
}) {
  const gap = useRef(0) // stage: centre-to-centre distance between neighbours
  const crumbs = useRef([])
  const crumbList = useRef(null)
  const stageRef = useRef(null) // the box the passages are centred in
  const hasCrumbs = passages.some((s) => s.crumb)
  const ref = useRef(null)
  const frame = useRef(null)
  const items = useRef([])
  const ticks = useRef([])
  const lines = useRef([]) // per statement: [{ v }] — each line's lit amount
  const lit = useRef([]) // per statement: committed?
  const reduce = useReducedMotion()
  const n = passages.length
  // pages in the sequence: every passage, plus the closing overview
  const steps = n + (overview ? 1 : 0)
  // no black box of its own: white text on the shared ink circle, shown only
  // inside it (see Transitions.jsx)
  useInkMask(frame, true, !reduce)

  // measure each statement's visual lines and wire its letters to them
  useLayoutEffect(() => {
    if (reduce) return
    const measure = () => {
      items.current.forEach((p, k) => {
        if (!p) return
        const spans = [...p.querySelectorAll('[data-c]')]
        const rows = []
        let lastTop = null
        for (const s of spans) {
          const top = Math.round(s.offsetTop)
          if (lastTop === null || Math.abs(top - lastTop) > 4) rows.push([])
          rows[rows.length - 1].push(s)
          lastTop = top
        }
        rows.forEach((row, j) => {
          row.forEach((s, i) => {
            // letters stagger across the line as its variable runs 0 → 1
            const at = (i / row.length).toFixed(3)
            // --dim is the floor: DIM normally; raised to 1 on staged
            // neighbours so they read as whole (greyed) lines, not dim letters
            s.style.opacity = `clamp(var(--dim, ${DIM}), calc((var(--l${j}, 0) * 1.25 - ${at}) * 6), 1)`
          })
        })
        const prev = lines.current[k] || []
        lines.current[k] = rows.map((_, j) => ({ v: prev[j]?.v ?? 0 }))
      })
      // stage spacing: half the tallest passage, plus half of it shrunk, plus air
      const maxH = Math.max(0, ...items.current.map((el) => el?.offsetHeight ?? 0))
      gap.current = maxH * (1 + STAGE_SCALE) * 0.5 + STAGE_SPACE
    }
    measure()
    document.fonts?.ready.then(measure)
    const ro = new ResizeObserver(measure)
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [reduce])

  // one loop ramps every line toward its committed state at reading pace
  useLayoutEffect(() => {
    if (reduce) return
    let raf = 0
    let last = performance.now()
    const step = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      lines.current.forEach((ls, k) => {
        const p = items.current[k]
        if (!p || !ls) return
        const on = lit.current[k]
        ls.forEach((line, j) => {
          // lighting: in sequence — a line waits for the one before it
          // dimming: every line together, a little quicker
          const ready = !on || j === 0 || ls[j - 1].v >= NEXT_AT
          const target = on && ready ? 1 : on ? line.v : 0
          if (line.v === target) return
          const d = dt / (on ? READ_S : DIM_S)
          line.v = target > line.v ? Math.min(target, line.v + d) : Math.max(target, line.v - d)
          p.style.setProperty(`--l${j}`, line.v.toFixed(4))
        })
      })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [reduce])

  // Paging: the hero and each statement are scroll-snap points (mandatory,
  // snap-stop: always — see index.css), so one gesture moves exactly one
  // step and can never skip a statement or stop between two. The browser does
  // the snapping natively, momentum included. Only on while this section is
  // the animated version; everything after the last statement scrolls freely.
  useLayoutEffect(() => {
    if (reduce) return
    const root = document.documentElement
    snapUsers += 1
    root.classList.add('statement-snap')
    return () => {
      snapUsers -= 1
      if (!snapUsers) root.classList.remove('statement-snap')
    }
  }, [reduce])

  // Everything below runs off the PAGE scroll position. (Section-relative
  // progress reads 0 both before the section arrives and on arrival, so it
  // can't tell "hidden under the hero" from "just revealed".)
  const { scrollY } = useScroll()
  const prevP = useRef(0)
  const shown = useRef(false)

  const resetAll = () => {
    items.current.forEach((el, k) => {
      lit.current[k] = false
      ;(lines.current[k] || []).forEach((line, j) => {
        line.v = 0
        el?.style.setProperty(`--l${j}`, '0')
      })
    })
  }

  // The closing overview: the finished list glides from under the header to
  // the centre of the screen and grows a little. Measured from its final
  // size (rows still expanding report their full height), so it lands
  // exactly centred.
  const placeList = (centre) => {
    const ol = crumbList.current
    const fr = frame.current
    if (!ol || !fr) return
    if (!centre) {
      ol.style.translate = '0px 0px'
      ol.style.scale = '1'
      return
    }
    // layout positions (offset*), relative to the sticky frame — unaffected by
    // the glide itself, so this is right even mid-animation. Transformed
    // rows count as offset parents, so walk the chain up to the frame.
    const leftInFrame = (el) => {
      let x = 0
      for (let e = el; e && e !== fr; e = e.offsetParent) x += e.offsetLeft
      return x
    }
    let minL = Infinity
    let maxR = -Infinity
    let h = 0
    crumbs.current.forEach((li) => {
      const row = li?.firstElementChild
      if (!row) return
      h += row.scrollHeight // full height, even while the row is still expanding
      for (const el of row.firstElementChild?.children ?? []) {
        if (!el.offsetWidth) continue // e.g. dates hidden on small screens
        const x = leftInFrame(el)
        minL = Math.min(minL, x)
        maxR = Math.max(maxR, x + el.offsetWidth)
      }
    })
    if (!isFinite(minL)) return
    const w = maxR - minL
    const cx = (minL + maxR) / 2
    const cy = ol.offsetTop + h / 2
    ol.style.transformOrigin = `${cx - ol.offsetLeft}px ${h / 2}px`
    ol.style.scale = String(Math.min(1.3, (fr.clientWidth - 48) / Math.max(1, w)))
    ol.style.translate = `${fr.clientWidth / 2 - cx}px ${fr.clientHeight / 2 - cy}px`
  }

  // Passages are centred on the screen, not in the space under the header.
  // When the collapsed list under the header grows far enough to reach the
  // current passage, the passage steps down just enough to clear it.
  const clearList = (current, atOverview) => {
    const st = stageRef.current
    const ol = crumbList.current
    const el = items.current[Math.min(current, n - 1)]
    if (!st || !ol || !el || atOverview) {
      if (st) st.style.translate = '0px 0px'
      return
    }
    let listH = 0
    crumbs.current.forEach((li, k) => {
      if (li && k < current) listH += li.firstElementChild?.scrollHeight ?? 0
    })
    const listBottom = ol.offsetTop + listH
    const itemTop = st.clientHeight / 2 - el.offsetHeight / 2
    st.style.translate = `0px ${Math.max(0, listBottom + 32 - itemTop)}px`
  }

  useMotionValueEvent(scrollY, 'change', () => {
    const sec = ref.current
    if (!sec) return
    const rect = sec.getBoundingClientRect()

    // only shown once it has reached the top (the press has covered the
    // screen); hidden again above that — and reset, so arriving always plays
    // the first statement from the start
    const visible = rect.top <= 1
    if (visible !== shown.current) {
      shown.current = visible
      sec.style.visibility = visible ? 'visible' : 'hidden'
      if (!visible) resetAll()
    }
    if (!visible) return

    const range = Math.max(1, sec.offsetHeight - window.innerHeight)
    const p = Math.min(1, Math.max(0, -rect.top / range))
    const jumped = Math.abs(p - prevP.current) > 0.3 // e.g. a menu link under the curtain
    prevP.current = p

    items.current.forEach((el, k) => {
      if (!el) return
      // this statement's local progress across its slot; = HOLD at its rest point
      const lp = (steps > 1 ? p * (steps - 1) : 0) + HOLD - k
      // the very last page keeps its passage on screen as you leave; with an
      // overview, that page is the overview, so every passage moves on
      const lastSlot = k === steps - 1
      if (stage) {
        // d: where this passage sits on the reel — 0 centre, 1 next, -1 previous
        const d = k - (steps > 1 ? p * (steps - 1) : 0)
        const a = Math.min(1, Math.abs(d)) //            0 = in focus … 1 = a neighbour
        const beyond = Math.min(1, Math.max(0, Math.abs(d) - 1)) // fades past the neighbours
        el.style.opacity = String((1 - (1 - STAGE_FADE) * a) * (1 - beyond))
        el.style.transform = `translateY(${d * gap.current}px) scale(${1 - (1 - STAGE_SCALE) * a})`
        el.style.filter = a > 0.01 ? `blur(${(a * STAGE_BLUR).toFixed(2)}px)` : ''
        el.style.setProperty('--dim', (DIM + (1 - DIM) * a).toFixed(3))
      }
      const fadeIn = Math.min(1, Math.max(0, (lp + 0.08) * 12))
      const fadeOut = lastSlot ? 1 : Math.min(1, Math.max(0, (1 - lp) * 8))
      if (!stage) {
        el.style.opacity = String(Math.min(fadeIn, fadeOut))
        el.style.transform = `translateY(${(1 - fadeIn) * 24 - (1 - fadeOut) * 24}px)`
      }
      // fully out of view (either direction): reset, so coming back to this
      // passage replays its line-by-line highlight from the start
      const gone = lp <= -0.08 || (!lastSlot && lp >= 1)
      if (gone) {
        lit.current[k] = false
        ;(lines.current[k] || []).forEach((line, j) => {
          if (line.v !== 0) {
            line.v = 0
            el.style.setProperty(`--l${j}`, '0')
          }
        })
        return
      }
      // one threshold per passage (with hysteresis)
      lit.current[k] = lit.current[k] ? lp > OFF : lp > ON
      if (jumped) {
        ;(lines.current[k] || []).forEach((line, j) => {
          line.v = lit.current[k] ? 1 : 0
          el.style.setProperty(`--l${j}`, String(line.v))
        })
      }
    })
    const current = Math.min(steps - 1, Math.max(0, Math.round(steps > 1 ? p * (steps - 1) : 0)))
    const atOverview = overview && current === n
    // passages you've moved past collapse into the list under the header
    crumbs.current.forEach((el, k) => {
      if (!el) return
      const on = k < current
      el.style.gridTemplateRows = on ? '1fr' : '0fr'
      el.style.opacity = on ? '1' : '0'
      el.style.translate = on ? '0 0' : '0 14px'
    })
    placeList(atOverview)
    clearList(current, atOverview)
    ticks.current.forEach((el, k) => {
      // on the overview every tick lights: you've seen them all
      if (el) el.style.opacity = atOverview || k === current ? '1' : '0.25'
    })
  })

  if (reduce) return fallback

  return (
    // tucked one screen up under the press before it (marginTop) and stacked
    // above the release that's tucked under its end (z-[2]); hidden until it
    // reaches the top, so nothing shows before the press has covered the screen
    <section
      ref={ref}
      id={id}
      aria-label={label}
      className="relative z-[2] text-white"
      style={{ height: `${((steps - 1) * slot + 1) * 100}svh`, marginTop: '-100svh', visibility: 'hidden' }}
    >
      {/* the snap stops: one per page (each passage, then the overview) */}
      {Array.from({ length: steps }, (_, k) => (
        <div
          key={k}
          aria-hidden="true"
          className="snap-page pointer-events-none absolute inset-x-0 h-px"
          style={{ top: `${k * slot * 100}svh` }}
        />
      ))}
      <div ref={frame} className="sticky top-0 flex h-[100svh] flex-col overflow-hidden px-5 sm:px-8">
        {header}
        {hasCrumbs && (
          <ol
            ref={crumbList}
            aria-hidden="true"
            className="mx-auto mt-4 w-full max-w-[96rem] px-2.5 transition-[translate,scale] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-1 lg:px-4"
          >
            {passages.map((s, k) => (
              <li
                key={s.key}
                ref={(el) => (crumbs.current[k] = el)}
                className="grid transition-[grid-template-rows,opacity,translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ gridTemplateRows: '0fr', opacity: 0, translate: '0 14px' }}
              >
                <div className="overflow-hidden">{s.crumb}</div>
              </li>
            ))}
          </ol>
        )}
        {/* slot indicator: which passage you're on */}
        <div className="absolute left-5 top-1/2 hidden -translate-y-1/2 flex-col gap-2 sm:left-8 md:flex">
          {passages.map((s, k) => (
            <span
              key={s.key}
              ref={(el) => (ticks.current[k] = el)}
              className="h-6 w-px bg-white transition-opacity duration-300"
              style={{ opacity: k === 0 ? 1 : 0.25 }}
            />
          ))}
        </div>

        <div
          ref={stageRef}
          className="pointer-events-none absolute inset-0 mx-auto w-full max-w-4xl px-5 transition-[translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-8"
        >
          {passages.map((s, k) => (
            <div
              key={s.key}
              ref={(el) => (items.current[k] = el)}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center"
              style={{ opacity: k === 0 ? 1 : 0 }}
            >
              {s.lead}
              <p aria-label={s.text} className={textClass}>
                {[...s.text].map((c, i) => (
                  <span key={i} data-c aria-hidden="true" style={{ opacity: DIM }}>
                    {c}
                  </span>
                ))}
              </p>
              {s.body}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
