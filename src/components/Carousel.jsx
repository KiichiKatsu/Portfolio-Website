import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { Maximize2 } from 'lucide-react'
import Lightbox, { EXPAND, SlideTicks, Slides, slidesOf } from './Lightbox.jsx'

// How long each item stays active before auto-advancing (ms).
const DWELL_MS = 6000
// How long each of an item's images shows in the panel's mini slideshow (ms).
// Slow and soft on purpose: it's ambient, seen every time you pass by.
const SLIDE_MS = 3200
const EASE = [0.22, 1, 0.36, 1]

/**
 * "Reads between the tabs" carousel (after diabrowser.com):
 *   - left:  numbered list; only the active item expands to show its blurb,
 *            with a thin progress line that fills, then advances to the next.
 *   - right: one large media panel that crossfades to the active item.
 * Click / focus an item to jump to it — that also hands control to you and
 * stops the autoplay for good. Hovering the section pauses the timer (the
 * progress line freezes in place). Arrow keys move between items.
 * Autoplay is off when the user prefers reduced motion.
 */
export default function Carousel({ items, label, kicker, dark = false }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  // once you pick an item yourself, the carousel stops choosing for you —
  // it won't yank your selection away six seconds later (touch has no hover
  // to pause it)
  const [userDriven, setUserDriven] = useState(false)
  const reduceMotion = useReducedMotion()
  const tabRefs = useRef([])
  const panelId = useId() // unique per carousel — there are two on the Projects page
  // the panel's mini slideshow, and the focused (expanded) view of an item
  const [slide, setSlide] = useState(0)
  const [open, setOpen] = useState(false)
  const panelRef = useRef(null)
  const inView = useInView(panelRef, { amount: 0.4 })

  const count = items.length
  const go = useCallback((i) => setActive(((i % count) + count) % count), [count])

  // Reset when the item set changes (route change between carousel pages).
  useEffect(() => setActive(0), [items])
  // each item's slideshow starts from its first image
  useEffect(() => setSlide(0), [active])

  const onKeyDown = (e) => {
    const next =
      e.key === 'ArrowDown' || e.key === 'ArrowRight' ? active + 1
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? active - 1
      : e.key === 'Home' ? 0
      : e.key === 'End' ? count - 1
      : null
    if (next === null) return
    e.preventDefault()
    const i = ((next % count) + count) % count
    setUserDriven(true)
    go(i)
    tabRefs.current[i]?.focus()
  }

  const current = items[active]
  const autoplay = !reduceMotion && count > 1 && !userDriven && !open
  const slideCount = slidesOf(current).length

  // the mini slideshow: only while the panel is on screen and not expanded
  useEffect(() => {
    if (reduceMotion || open || !inView || slideCount < 2) return
    const t = setInterval(() => setSlide((s) => (s + 1) % slideCount), SLIDE_MS)
    return () => clearInterval(t)
  }, [reduceMotion, open, inView, slideCount, active])

  const expand = () => {
    setUserDriven(true) // you've picked this one — the carousel stops choosing
    setOpen(true)
  }
  const layoutId = `${panelId}-media-${active}`

  return (
    <div
      className="grid items-center gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
        {/* ── Media panel ─────────────────────────────────────────────── */}
        <div className="md:order-2">
          {/* the panel is the section's centrepiece: it makes its entrance with
              a mask wipe (bottom → top) the first time it scrolls into view */}
          <motion.div
            ref={panelRef}
            id={panelId}
            initial={reduceMotion ? false : { clipPath: 'inset(100% 0% 0% 0% round 10px)' }}
            // the clip is released afterwards, or it would cut off the shadow
            // (and the image, as it grows out into the expanded view)
            whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 10px)', transitionEnd: { clipPath: 'none' } }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.75, ease: EASE }}
            role="tabpanel"
            aria-label={current.title}
            className={`relative aspect-[4/3] rounded-[10px] border ${dark ? 'border-white/10' : 'border-white/60'} bg-gradient-to-br from-[#e9e7f3] via-[#eef1f6] to-[#e6f2ea] shadow-[0_1px_2px_rgba(30,30,40,0.04),0_28px_60px_-24px_rgba(30,30,40,0.28)]`}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={active}
                className="absolute inset-0"
                // crossfade through a soft blur so the swap reads as one image
                // resolving into the next, not a cut
                initial={{ opacity: 0, filter: 'blur(8px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(8px)' }}
                transition={{ duration: reduceMotion ? 0 : 0.6, ease: EASE }}
              >
                {/* the whole image is the target (Fitts): it opens the item */}
                <button
                  type="button"
                  onClick={expand}
                  aria-label={`Open ${current.title}`}
                  aria-haspopup="dialog"
                  data-haptic="plain"
                  className="group absolute inset-0 cursor-zoom-in rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
                >
                  {/* the same element as the expanded view's image: it grows
                      out of here, and settles back on close */}
                  {!open && (
                    <motion.div
                      layoutId={reduceMotion ? undefined : layoutId}
                      transition={EXPAND}
                      style={{ borderRadius: 10 }}
                      className="absolute inset-0 overflow-hidden"
                    >
                      <Slides item={current} index={slide} sizes="(min-width: 768px) 55vw, 100vw" />
                    </motion.div>
                  )}
                  {!open && (
                    <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-[6px] bg-white/60 px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/70 opacity-0 ring-1 ring-white/60 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 sm:bottom-4 sm:right-4">
                      <Maximize2 className="h-3 w-3" strokeWidth={2} />
                      View
                    </span>
                  )}
                </button>

                {!open && (
                  <SlideTicks
                    count={slideCount}
                    index={slide}
                    light={dark}
                    className="pointer-events-none absolute bottom-4 left-4 sm:bottom-5 sm:left-5"
                  />
                )}

                {current.tags?.length > 0 && (
                  <div className="pointer-events-none absolute right-3 top-3 flex flex-wrap justify-end gap-1.5 sm:right-4 sm:top-4">
                    {current.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-[4px] bg-white/55 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/70 ring-1 ring-white/60 backdrop-blur-md"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <Lightbox
            item={current}
            open={open}
            layoutId={layoutId}
            kicker={kicker ?? label}
            index={slide}
            onIndex={setSlide}
            onClose={() => setOpen(false)}
          />
        </div>

        {/* ── Numbered list ───────────────────────────────────────────── */}
        <div
          role="tablist"
          aria-label={label}
          aria-orientation="vertical"
          onKeyDown={onKeyDown}
          className="md:order-1"
        >
          {items.map((item, i) => {
            const isActive = i === active
            return (
              <div key={item.title}>
                <button
                  ref={(el) => (tabRefs.current[i] = el)}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={panelId}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => {
                    setUserDriven(true)
                    go(i)
                  }}
                  // sucks the cursor in like the buttons; "plain" = no ring, the
                  // title's marker is its highlight (see .carousel-title in index.css)
                  data-haptic="plain"
                  className={`group flex w-full items-baseline gap-4 py-4 text-left outline-none transition-colors duration-300 focus-visible:ring-2 ${dark ? 'focus-visible:ring-white/40' : 'focus-visible:ring-ink/30'} ${
                    isActive
                      ? dark ? 'text-white' : 'text-ink'
                      : dark ? 'text-white/35' : 'text-ink/35'
                  }`}
                >
                  <span className="w-6 shrink-0 font-mono text-xs tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="font-serif text-lg leading-snug sm:text-xl">
                    {/* digital-highlight marker: black when current, grey when hovered/held */}
                    <span className={`carousel-title ${dark ? 'carousel-title--dark' : ''}`}>{item.title}</span>
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isActive && (
                    <motion.div
                      key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.45, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <div className="pb-4 pl-10">
                        {item.subtitle && (
                          <p className={`text-[11px] font-medium uppercase tracking-[0.18em] ${dark ? 'text-white/50' : 'text-muted'}`}>
                            {item.subtitle}
                          </p>
                        )}
                        <p className={`mt-1.5 text-sm leading-relaxed ${dark ? 'text-white/65' : 'text-muted'}`}>
                          {item.blurb}
                        </p>
                        <button
                          type="button"
                          onClick={expand}
                          aria-haspopup="dialog"
                          className={`-mx-1 mt-1 inline-flex h-11 items-center gap-1.5 px-1 text-[11px] font-medium uppercase tracking-[0.14em] underline-offset-4 hover:underline ${dark ? 'text-white/80' : 'text-ink/75'}`}
                        >
                          More detail <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* progress line — its animationend drives auto-advance */}
                <div className={`relative h-px overflow-hidden ${dark ? 'bg-white/15' : 'bg-line'}`}>
                  {isActive && autoplay && (
                    <span
                      key={active}
                      className={`carousel-progress absolute inset-0 origin-left ${dark ? 'bg-white' : 'bg-ink'}`}
                      style={{
                        animationDuration: `${DWELL_MS}ms`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }}
                      onAnimationEnd={() => go(active + 1)}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
    </div>
  )
}
