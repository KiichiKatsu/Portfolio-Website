import Section, { Reveal } from './Section.jsx'
import Prompter from './Prompter.jsx'
import { experience } from '../data/content.js'

/**
 * Dark chapter, played like the statements: one role at a time on the ink.
 * Each role's title lights up line by line; its dates sit above and its
 * description below, riding in and out with it. The chapter heading stays
 * pinned at the top, and roles you've moved past collapse into a bullet list
 * under it — so by the last role you're looking at the whole history.
 */
export default function Experience() {
  return (
    <Prompter
      id="experience"
      label="Experience"
      // about half a screen per role, so each step is short and quick. Every
      // role stays a hard stop: without one, the browser snaps to the NEAREST
      // role rather than the next, and a mouse-wheel notch just bounces back.
      slot={0.55}
      // a closer: after the last role, the whole list gathers in the centre
      // for one page before Awards
      overview
      header={
        <header className="mx-auto w-full max-w-[96rem] px-2.5 pt-20 sm:px-1 sm:pt-24 lg:px-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/55">Experience</p>
          <div className="mt-3 h-px w-full bg-white/25" />
          <h2 className="mt-5 font-serif text-[clamp(1.6rem,3.2vw,2.6rem)] font-semibold leading-[0.95] tracking-[-0.04em]">
            Where I&rsquo;ve worked
          </h2>
        </header>
      }
      items={experience.map((item) => ({
        key: item.title,
        text: item.title,
        // once you've moved past it, the role tucks into the list under the title
        crumb: (
          <p className="flex items-baseline gap-3 py-1">
            <span className="mt-[0.45em] h-1 w-1 shrink-0 self-start rounded-full bg-white/50" />
            <span className="font-serif text-[15px] font-semibold tracking-[-0.02em] text-white/85 sm:text-base">
              {item.title}
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.08em] text-white/45 sm:inline">
              {item.subtitle}
            </span>
          </p>
        ),
        lead: (
          <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.08em] text-white/50">{item.subtitle}</p>
        ),
        body: (
          <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-white/65">{item.blurb}</p>
        ),
      }))}
      textClass="font-serif text-[clamp(1.6rem,4vw,3.2rem)] font-semibold leading-[1.08] tracking-[-0.03em]"
      // reduced motion: the plain dark chapter, no pinning or paging
      fallback={
        <Section id="experience" kicker="Experience" title="Where I've worked" tone="dark">
          <ol className="border-t border-white/10">
            {experience.map((item, i) => (
              <Reveal
                as="li"
                key={item.title}
                delay={i * 0.08}
                className="grid gap-2 border-b border-white/10 py-7 sm:grid-cols-[180px_1fr] sm:gap-8 sm:py-9"
              >
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/50">{item.subtitle}</p>
                <div>
                  <h3 className="font-serif text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{item.title}</h3>
                  <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/65">{item.blurb}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </Section>
      }
    />
  )
}
