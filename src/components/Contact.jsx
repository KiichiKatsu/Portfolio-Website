import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import IconSwap from './IconSwap.jsx'
import { pulse } from './pulse.js'
import { EASE, Reveal } from './Section.jsx'
import RingLine from './RingLine.jsx'
import { RESUME_URL } from './Nav.jsx'
import { profile } from '../data/content.js'

const links = [
  { label: 'Résumé', href: RESUME_URL },
  { label: 'LinkedIn', href: profile.links.linkedin },
  { label: 'ORCID', href: profile.links.orcid },
]

// Closing screen: one big line and a way to reach me, mirroring the hero.
// "TOUCH" buzzes now and then (and on hover) like a phone on a desk.
// Copies the address. A mailto: link does nothing for anyone without a mail
// app set up, so this is the reliable way to take it. Confirms with a pulse
// and the copy icon crossfading (with a blur) into a tick for a moment.
function CopyEmail() {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const onClick = async (e) => {
    const el = e.currentTarget
    try {
      await navigator.clipboard.writeText(profile.links.email)
    } catch {
      return // clipboard blocked: no false confirmation
    }
    // ink, not currentColor: on hover the icon is white on ink
    pulse(el, { color: '#2b2b30' })
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1600)
  }
  return (
    <>
    <button
      type="button"
      onClick={onClick}
      data-haptic
      aria-label={copied ? 'Email address copied' : 'Copy email address'}
      title="Copy email address"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-ink ring-1 ring-ink/20 ring-inset transition-[background-color,color,transform] duration-200 hover:bg-ink hover:text-white active:scale-[0.94]"
    >
      <IconSwap swapKey={copied ? 'done' : 'copy'}>
        {copied ? <Check className="h-[18px] w-[18px]" strokeWidth={2.25} /> : <Copy className="h-[18px] w-[18px]" />}
      </IconSwap>
    </button>
    <span role="status" className="sr-only">
      {copied ? 'Email address copied' : ''}
    </span>
    </>
  )
}

export default function Contact() {
  // the buzz only starts once "TOUCH" has actually been seen
  const [buzz, setBuzz] = useState(false)
  return (
    <section id="contact" className="flex min-h-[100svh] flex-col justify-end pb-10 pt-24 sm:px-1 lg:px-4">
      <div className="@container mx-auto w-full max-w-[96rem] px-2.5">
        <Reveal className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          Contact
        </Reveal>
        <RingLine className="mt-3 text-ink/20" />

        {/* the heading cues its words (a word pushed down inside its own mask
            never counts as visible, so it can't trigger itself) */}
        <motion.h2
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true }}
          onViewportEnter={() => setBuzz(true)}
          className="mt-8 font-serif font-semibold leading-[0.88] text-ink"
        >
          {['Keep', 'in', 'TOUCH'].map((word, i) => (
            <span key={word} className="mr-[0.3em] inline-block overflow-hidden pb-[0.06em] align-bottom last:mr-0">
              <motion.span
                variants={{
                  hidden: { y: '110%' },
                  shown: { y: 0, transition: { duration: 1.1, ease: EASE, delay: 0.1 + i * 0.08 } },
                }}
                className="inline-block text-[15cqw] tracking-[-0.05em] md:text-[12.5cqw]"
              >
                {/* the buzz lives on an inner span: a CSS animation on the
                    motion span would override framer's slide-up transform */}
                {word === 'TOUCH' ? <span className={`inline-block ${buzz ? 'touch-buzz-wrap' : ''}`}>{word}</span> : word}
              </motion.span>
            </span>
          ))}
        </motion.h2>

        <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <Reveal delay={0.2} className="max-w-sm text-[17px] font-medium leading-snug">
            Open to collaborations, studies, and good conversations about touch.
          </Reveal>
          <Reveal delay={0.3} className="flex flex-col items-start gap-5 md:items-end">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <a
              href={`mailto:${profile.links.email}`}
              data-haptic data-haptic-axis="x"
              className="group inline-flex min-h-11 items-center gap-2 font-serif text-xl font-semibold tracking-[-0.03em] sm:text-2xl"
            >
              <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-1 transition-[background-size] duration-500 group-hover:bg-[length:100%_1px]">
                {profile.links.email}
              </span>
              <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
            <CopyEmail />
            </div>
            <div className="flex gap-2">
              {links.map(({ label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  data-haptic data-haptic-axis="x"
                  className="flex h-11 items-center rounded-[6px] px-4 text-[13px] font-semibold ring-1 ring-ink/20 ring-inset transition-[background-color,color,transform] duration-200 hover:bg-ink hover:text-white active:scale-[0.97]"
                >
                  {label}
                </a>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
