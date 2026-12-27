import { useState } from 'react'
import { DateTimeField, describeDateTime, parseDateTime, type DateTimeProblem } from '../src'
import { CodeBlock } from './code-block'
import { Playground } from './playground'

const GITHUB = 'https://github.com/Apollosuny/react-datetime'
const NPM = 'https://www.npmjs.com/package/@apollosuny/react-datetime'

/** Fixed, so the server and the browser print the same table. */
const NOW = '2026-12-26T09:00'
const TYPED = ['15/3 9h30', 'tomorrow at 3pm', 'next friday 9am', 'in 2 hours', 'sáng mai 9h', '150320260930', '31/2 9:00', '2026-03-15T09:30Z', '3/15/2026 9:30']
const REFUSED: Partial<Record<DateTimeProblem, string>> = {
  'no-such-date': 'Refused: no such date',
  'has-zone': 'Refused: it has a timezone',
}

function Reading({ text }: { text: string }) {
  const read = parseDateTime(text, 'datetime', { now: NOW })
  return (
    <tr>
      <th scope="row">
        <code>{text}</code>
      </th>
      {read.ok ? <td>{describeDateTime(read.value, 'datetime', 'en')}</td> : <td className="refused">{REFUSED[read.problem] ?? 'Refused'}</td>}
    </tr>
  )
}

function Shift() {
  const [start, setStart] = useState('18:30')
  const [end, setEnd] = useState('')
  return (
    <div className="pair">
      <label className="field">
        <span>Shift starts</span>
        <DateTimeField kind="time" value={start} onChange={setStart} />
      </label>
      <label className="field">
        <span>Shift ends</span>
        <DateTimeField kind="time" value={end} onChange={setEnd} from={start} />
      </label>
    </div>
  )
}

export function App() {
  return (
    <>
      <header>
        <span className="name">@apollosuny/react-datetime</span>
        <nav aria-label="Project">
          <a href={NPM}>npm</a>
          <a href={GITHUB}>GitHub</a>
        </nav>
      </header>

      <main>
        <div className="intro">
          <h1>Date and time fields for React that you can type into</h1>
          <div>
            <p>
              Type a date the way you would write it, check what the field understood, and press
              Enter. The calendar is there when you want it.
            </p>
            <CodeBlock code="npm i @apollosuny/react-datetime" label="Copy install command" />
          </div>
        </div>

        <Playground />

        <section aria-labelledby="reads-title">
          <h2 id="reads-title">It reads what people type, and refuses to guess</h2>
          <p className="lead">
            The day always comes before the month. Text it can’t read stays in the field, marked
            invalid, and your value doesn’t change.
          </p>
          <table>
            <caption>Read as if today were {describeDateTime(NOW.slice(0, 10), 'date', 'en')}</caption>
            <thead>
              <tr>
                <th scope="col">Typed</th>
                <th scope="col">Understood</th>
              </tr>
            </thead>
            <tbody>
              {TYPED.map((text) => (
                <Reading key={text} text={text} />
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="shift-title">
          <h2 id="shift-title">End times show how long it takes</h2>
          <p className="lead">
            Give the second field the start, and its list begins after it, with the length beside
            each time. A shift can end the next morning.
          </p>
          <Shift />
        </section>

        <section aria-labelledby="details-title">
          <h2 id="details-title">What you get</h2>
          <dl>
            <div>
              <dt>Plain strings</dt>
              <dd>
                <code>2026-03-15T09:30</code> in and out. No Date objects, and no timezone to shift
                the day.
              </dd>
            </div>
            <div>
              <dt>No dependencies</dt>
              <dd>React 18 or 19 is the only peer. No date library to install.</dd>
            </div>
            <div>
              <dt>Looks like shadcn</dt>
              <dd>One stylesheet that reads your theme’s tokens. Tailwind is not required.</dd>
            </div>
            <div>
              <dt>Works in dialogs and on phones</dt>
              <dd>
                The panel opens above a dialog without a portal. By touch the calendar comes
                first, and typing is one tap away.
              </dd>
            </div>
          </dl>
        </section>
      </main>

      <footer>
        <a href={`${GITHUB}#api`}>API reference</a>
        <a href={`${GITHUB}/issues`}>Report an issue</a>
        <span>MIT license</span>
      </footer>
    </>
  )
}
