import Hero from '../components/Hero.jsx'
import Statements from '../components/Statements.jsx'
import Projects from '../components/Projects.jsx'
import Research from '../components/Research.jsx'
import Experience from '../components/Experience.jsx'
import Awards from '../components/Awards.jsx'
import Contact from '../components/Contact.jsx'
import { PressPin } from '../components/Transitions.jsx'
import SpeedBumps from '../components/SpeedBumps.jsx'

// soft detents: rest near one of these sections' edges and it frames itself
const BUMPED = ['projects', 'design', 'research']

// The whole site is one cinematic scroll:
//   hero ▸ press ▸ pinned statements (dark) ▸ release ▸ projects ▸ research
//   ▸ press ▸ pinned experience (dark) ▸ release ▸ awards ▸ contact
//
// Scrolling alternates between PAGED runs and FREE runs (see index.css):
//   paged: top ▸ statement 1 ▸ 2 ▸ 3 ▸ Projects revealed
//   free:  Projects … Research (until its press begins)
//   paged: Experience role 1 ▸ 2 ▸ … ▸ Awards revealed
//   free:  Awards … footer
// A free run is one oversized snap area. Its scroll margins trim it so it
// covers exactly the light, settled stretch — a press or a release in
// progress is never a place you can stop.
export default function HomePage() {
  return (
    <>
      <SpeedBumps ids={BUMPED} />
      {/* the bar isn't on screen yet: the circle sweeps in from the bottom-right
          corner instead, with a longer run-up */}
      {/* normal stacking: the statements (hidden until the press completes)
          sit above the hero once revealed, so the first statement shows at once */}
      <PressPin origin="corner" length={1.4}>
        <Hero />
      </PressPin>
      <Statements />

      {/* FREE: starts at the last statement's rest point (Projects is tucked
          one screen up under it); the -100svh top margin moves its stop to
          where the Projects reveal has finished. The -140svh bottom margin
          ends it where the Research press begins (its pin holds 1.4 screens). */}
      <div className="snap-free" style={{ scrollMarginTop: '-100svh', scrollMarginBottom: '-140svh' }}>
        <Projects />
        {/* same as the hero: swept in from the bottom-right corner, longer run-up */}
        <PressPin origin="corner" length={1.4}>
          <Research />
        </PressPin>
      </div>

      {/* PAGED: one role per page, like the statements */}
      <Experience />

      {/* FREE again, from where the Awards reveal has finished to the bottom.
          Awards is tucked under the end of Experience: it starts as Experience
          ends. */}
      <div className="snap-free" style={{ scrollMarginTop: '-100svh' }}>
        <PressPin mode="release" origin="awards" tuck>
          <Awards />
        </PressPin>
        <Contact />
      </div>
    </>
  )
}
