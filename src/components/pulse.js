/**
 * A one-shot confirmation pulse: a ring the shape of `el` swells out of it
 * and fades, saying "got it" without moving anything. It's drawn on its own
 * fixed layer (appended to <body>), so it never fights the haptic cursor's
 * inline translate/scale on the element, and it outlives the element (e.g.
 * the bin that leaves right after a card lands in it).
 *
 * Reduced motion: a brief static outline instead of a swell.
 */
export function pulse(el, { color, radius, z = 1000, scale = 1.35 } = {}) {
  if (!el || typeof document === 'undefined') return
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return
  const cs = getComputedStyle(el)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const ring = document.createElement('span')
  ring.setAttribute('aria-hidden', 'true')
  Object.assign(ring.style, {
    position: 'fixed',
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    borderRadius: radius ?? cs.borderRadius,
    border: `1.5px solid ${color ?? cs.color}`,
    pointerEvents: 'none',
    zIndex: String(z),
  })
  document.body.appendChild(ring)

  const frames = reduce
    ? [{ opacity: 0.6 }, { opacity: 0 }]
    : [
        { transform: 'scale(1)', opacity: 0.75 },
        { transform: `scale(${scale})`, opacity: 0 },
      ]
  const anim = ring.animate?.(frames, {
    duration: reduce ? 300 : 560,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  })
  if (anim) anim.onfinish = () => ring.remove()
  else ring.remove()
}
