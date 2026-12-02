import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

/**
 * Crossfades an icon when it changes: the old one blurs, shrinks and fades
 * while the new one sharpens in on top of it, so the change reads as one
 * shape morphing rather than a hard swap. `swapKey` names the state
 * (e.g. 'menu' / 'close'); the child is the icon for that state.
 */
export default function IconSwap({ swapKey, children, className = '' }) {
  const reduce = useReducedMotion()
  const hidden = reduce
    ? { opacity: 0 }
    : { opacity: 0, scale: 0.5, filter: 'blur(4px)' }
  return (
    <span className={`relative inline-grid place-items-center ${className}`}>
      <AnimatePresence initial={false} mode="sync">
        <motion.span
          key={swapKey}
          className="col-start-1 row-start-1 inline-flex"
          initial={hidden}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={hidden}
          transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
