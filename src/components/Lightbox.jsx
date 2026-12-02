import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

const EASE = [0.22, 1, 0.36, 1]
// the image grows out of the carousel panel: quick enough to stay under the
// Doherty threshold, with just enough spring to read as the same object moving
export const EXPAND = { type: 'spring', stiffness: 300, damping: 32, mass: 0.9 }

// Until an item has real images, a few placeholder frames stand in so the
// slideshow still reads. Swap them by giving the item `images: [...]` in
// data/content.js.
const PLACEHOLDERS = [null, null, null]
const TINTS = [
  'from-[#e9e7f3] via-[#eef1f6] to-[#e6f2ea]',
  'from-[#efe9ee] via-[#f2eff4] to-[#e8ecf5]',
  'from-[#e5ecf2] via-[#eef0f4] to-[#efebe4]',
]
export const slidesOf = (item) => (item.images?.length ? item.images : PLACEHOLDERS)

/** One frame of an item's images, crossfading (through a soft blur) to the
 *  next whenever `index` changes. Fills its positioned parent. */
export function Slides({ item, index, sizes }) {
  const reduce = useReducedMotion()
  const slides = slidesOf(item)
  const src = slides[index % slides.length]
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={index}
        className="absolute inset-0"
        initial={{ opacity: 0, filter: 'blur(6px)' }}
        animate={{ opacity: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, filter: 'blur(6px)' }}
        transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
      >
        {src ? (
          <img
            src={src}
            alt={`${item.title} — image ${index + 1} of ${slides.length}`}
            sizes={sizes}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div
            className={`flex h-full w-full select-none items-center justify-center bg-gradient-to-br text-[11px] uppercase tracking-[0.25em] text-ink/25 ${TINTS[index % TINTS.length]}`}
          >
            Image {index + 1}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

/** Slide position: one short tick per image; the current one stretches out
 *  (it expands rather than swapping colour). */
export function SlideTicks({ count, index, onPick, light = false, className = '' }) {
  if (count < 2) return null
  return (
    <div className={`flex items-center ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const tick = (
          <span
            className={`block h-[3px] rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              i === index ? `w-6 ${light ? 'bg-white' : 'bg-ink/70'}` : `w-2 ${light ? 'bg-white/50' : 'bg-ink/20'}`
            }`}
          />
        )
        return onPick ? (
          // 44px-tall hit area around a 3px mark (Fitts)
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            aria-label={`Image ${i + 1}`}
            aria-current={i === index}
            className="flex h-11 items-center px-1"
          >
            {tick}
          </button>
        ) : (
          <span key={i} className="px-[3px]">
            {tick}
          </span>
        )
      })}
    </div>
  )
}

/**
 * A focused, expanded view of one carousel item. The image is the same
 * element as the carousel's panel (shared `layoutId`): it grows out of the
 * page, while the page behind blurs and dims like the business cards.
 *   · swipe / drag the image to move through it — it rubber-bands at the ends
 *   · ← → keys, the arrows, or the ticks also move through it
 *   · Esc, the ✕, or a click on the dimmed page closes it
 */
export default function Lightbox({ item, open, layoutId, kicker, index, onIndex, onClose }) {
  const reduce = useReducedMotion()
  const closeBtn = useRef(null)
  const slides = item ? slidesOf(item) : []
  const count = slides.length
  const go = (i) => onIndex(Math.max(0, Math.min(count - 1, i)))

  // staged focus is real: the page behind can't scroll or take focus
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const app = document.getElementById('root')
    const prevFocus = document.activeElement
    root.style.overflow = 'hidden'
    root.style.scrollbarGutter = 'stable'
    if (app) app.inert = true
    closeBtn.current?.focus({ preventScroll: true })
    return () => {
      root.style.overflow = ''
      root.style.scrollbarGutter = ''
      if (app) app.inert = false
      prevFocus?.focus?.({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const fade = (delay) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE, delay } },
          exit: { opacity: 0, y: 8, transition: { duration: 0.15 } },
        }

  return createPortal(
    <AnimatePresence>
      {open && item && (
        <motion.div key="lightbox" data-haptic-scope className="fixed inset-0 z-[150]" exit={{ opacity: 1 }} transition={{ duration: 0.35 }}>
          {/* the page behind: blurred and dimmed, and a click on it closes */}
          <motion.div
            className="absolute inset-0 bg-ink/30 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={onClose}
          />

          <div className="pointer-events-none absolute inset-0 overflow-y-auto overscroll-contain">
            <div className="flex min-h-full items-center justify-center px-4 py-20 sm:px-8">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="lightbox-title"
                className="pointer-events-auto grid w-full max-w-6xl items-center gap-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-6"
              >
                {/* ── the image, grown out of the carousel panel ─────────── */}
                <motion.div
                  layoutId={reduce ? undefined : layoutId}
                  transition={EXPAND}
                  style={{ borderRadius: 14 }}
                  {...(reduce ? fade(0) : {})}
                  className="relative aspect-[4/3] overflow-hidden bg-[#eceaf2] shadow-[0_40px_80px_-30px_rgba(20,20,30,0.5)]"
                >
                  <motion.div
                    className="absolute inset-0 cursor-grab active:cursor-grabbing"
                    drag={count > 1 ? 'x' : false}
                    // past the first or last image it stretches and springs back
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.35}
                    dragSnapToOrigin
                    onDragEnd={(_, { offset, velocity }) => {
                      const swipe = offset.x + velocity.x * 0.2
                      if (swipe < -80) go(index + 1)
                      else if (swipe > 80) go(index - 1)
                    }}
                  >
                    <Slides item={item} index={index} sizes="(min-width: 768px) 60vw, 100vw" />
                  </motion.div>

                  {count > 1 && (
                    <>
                      <motion.div {...fade(0.15)} className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
                        {[
                          { dir: -1, Icon: ChevronLeft, label: 'Previous image', off: index === 0 },
                          { dir: 1, Icon: ChevronRight, label: 'Next image', off: index === count - 1 },
                        ].map(({ dir, Icon, label, off }) => (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => go(index + dir)}
                            disabled={off}
                            aria-label={label}
                            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/70 text-ink shadow-sm ring-1 ring-white/70 backdrop-blur-md transition-opacity duration-300 disabled:opacity-0"
                          >
                            <Icon className="h-5 w-5" strokeWidth={1.75} />
                          </button>
                        ))}
                      </motion.div>
                      <motion.div {...fade(0.2)} className="absolute bottom-1 left-1/2 -translate-x-1/2">
                        <SlideTicks count={count} index={index} onPick={go} />
                      </motion.div>
                    </>
                  )}
                </motion.div>

                {/* ── the detail: rises in once the image has landed ─────── */}
                <motion.div
                  {...fade(0.12)}
                  className="rounded-[14px] bg-white/85 p-6 ring-1 ring-white/70 backdrop-blur-xl sm:p-8"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{kicker}</p>
                  <h3
                    id="lightbox-title"
                    className="mt-4 font-serif text-[clamp(1.8rem,3.2vw,2.6rem)] font-semibold leading-[1.02] text-ink"
                  >
                    {/* mask-wipe entrance, like the section titles */}
                    {item.title.split(' ').map((word, i) => (
                      <span key={i} className="mr-[0.28em] inline-block overflow-hidden pb-[0.08em] align-bottom last:mr-0">
                        <motion.span
                          className="inline-block"
                          initial={reduce ? false : { y: '110%' }}
                          animate={{ y: 0 }}
                          transition={{ duration: 0.7, ease: EASE, delay: 0.18 + i * 0.05 }}
                        >
                          {word}
                        </motion.span>
                      </span>
                    ))}
                  </h3>
                  {item.subtitle && (
                    <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">{item.subtitle}</p>
                  )}
                  {item.tags?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-[4px] bg-ink/[0.06] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-ink/80">
                    {(item.details ?? [item.blurb]).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                  {item.meta?.length > 0 && (
                    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-5 text-sm">
                      {item.meta.map(({ label, value }) => (
                        <div key={label}>
                          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{label}</dt>
                          <dd className="mt-1 text-ink">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {item.links?.length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {item.links.map(({ label, href }) => (
                        <a
                          key={href}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-11 items-center rounded-[8px] bg-ink px-4 text-sm font-medium text-white"
                        >
                          {label}
                        </a>
                      ))}
                    </div>
                  )}
                </motion.div>
              </div>
            </div>
          </div>

          {/* close: a big, fixed corner target (Fitts) */}
          <motion.button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            aria-label="Close"
            {...fade(0.1)}
            className="fixed right-4 top-4 z-[1] flex h-12 w-12 outline-none focus-visible:ring-2 focus-visible:ring-white/70 items-center justify-center rounded-[10px] bg-ink/80 text-white shadow-lg ring-1 ring-white/10 backdrop-blur-md sm:right-6 sm:top-6"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
