import Prompter from './Prompter.jsx'
import { statements } from '../data/content.js'

// The manifesto: three statements, one per page, on the ink.
export default function Statements() {
  return (
    <Prompter
      label="Statements"
      // the reel: next statement previewed underneath, previous one above,
      // both out of focus — the current one spotlit in the middle
      stage
      items={statements.map((text) => ({ key: text, text }))}
      textClass="font-serif text-[clamp(1.75rem,4.6vw,3.6rem)] font-semibold leading-[1.08] tracking-[-0.03em]"
      fallback={
        <section className="bg-ink px-5 py-32 text-white sm:px-8">
          <div className="mx-auto max-w-4xl space-y-16">
            {statements.map((s) => (
              <p key={s} className="font-serif text-3xl font-semibold leading-tight sm:text-5xl">{s}</p>
            ))}
          </div>
        </section>
      }
    />
  )
}
