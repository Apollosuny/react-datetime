import { useState } from 'react'
import { DateRangeField, DateTimeField, type DateRange, type Lang } from '../src'
import { addDays, dateOf, localNow } from '../src/value'
import { CodeBlock } from './code-block'

type Kind = 'datetime' | 'date' | 'time' | 'range'

const KINDS: { id: Kind; label: string; heading: string; examples: Record<Lang, string[]> }[] = [
  { id: 'datetime', label: 'Date and time', heading: 'Meeting', examples: { en: ['tomorrow 3pm', 'next friday 9am', '15/3 9h30', 'in 2 hours'], vi: ['sáng mai 9h', 't6 tuần sau 3pm', '15/3 9h30', '2 tiếng nữa'] } },
  { id: 'date', label: 'Date', heading: 'Due date', examples: { en: ['next friday', '15/3', 'in 2 weeks'], vi: ['thứ 6 tới', '15/3', '3 ngày nữa'] } },
  { id: 'time', label: 'Time', heading: 'Reminder', examples: { en: ['930', '9h', '7:15 pm'], vi: ['930', '9 giờ rưỡi', '7h tối'] } },
  { id: 'range', label: 'Date range', heading: 'Report period', examples: { en: ['1/12', 'yesterday', 'next friday'], vi: ['1/12', 'hôm qua', 'thứ 6 tới'] } },
]

/** Counted on render, which only shows once the panel is open, so server and browser agree. */
function presets(lang: Lang) {
  const today = dateOf(localNow())
  const vi = lang === 'vi'
  return [
    { label: vi ? '7 ngày qua' : 'Last 7 days', from: addDays(today, -6), to: today },
    { label: vi ? '30 ngày qua' : 'Last 30 days', from: addDays(today, -29), to: today },
    { label: vi ? 'Tháng này' : 'This month', from: `${today.slice(0, 7)}-01`, to: today },
  ]
}

function snippet(kind: Kind, lang: Lang, hour12: boolean) {
  const options = (kind !== 'range' && kind !== 'date' && hour12 ? ' hour12' : '') + (lang === 'vi' ? ' lang="vi"' : '')
  return kind === 'range'
    ? `const [value, setValue] = useState<DateRange>({ from: "", to: "" });

<DateRangeField value={value} onChange={setValue} presets={presets}${options} />`
    : `const [value, setValue] = useState("");

<DateTimeField kind="${kind}" value={value} onChange={setValue}${options} />`
}

function Choice<T extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; options: { id: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      {options.map(({ id, label }) => (
        <label key={id}>
          <input type="radio" name={name} value={id} checked={id === value} onChange={() => onChange(id)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function Playground() {
  const [kind, setKind] = useState<Kind>('datetime')
  const [lang, setLang] = useState<Lang>('en')
  const [clock, setClock] = useState<'24' | '12'>('24')
  const [values, setValues] = useState({ datetime: '', date: '', time: '' })
  const [range, setRange] = useState<DateRange>({ from: '', to: '' })
  const { heading, examples } = KINDS.find(({ id }) => id === kind)!
  const hour12 = clock === '12'

  return (
    <section className="playground" aria-label="Playground">
      <div className="controls">
        <Choice name="kind" legend="Field" options={KINDS} value={kind} onChange={setKind} />
        <Choice name="lang" legend="Language" options={[{ id: 'en', label: 'English' }, { id: 'vi', label: 'Tiếng Việt' }]} value={lang} onChange={setLang} />
        <Choice name="clock" legend="Clock" options={[{ id: '24', label: '24h' }, { id: '12', label: '12h' }]} value={clock} onChange={setClock} />
      </div>

      <div className="stage">
        <div className="field">
          <span id="playground-field">{heading}</span>
          {kind === 'range' ? (
            <DateRangeField aria-labelledby="playground-field" lang={lang} value={range} onChange={setRange} presets={presets(lang)} />
          ) : (
            <DateTimeField
              key={kind}
              aria-labelledby="playground-field"
              kind={kind}
              lang={lang}
              hour12={hour12}
              value={values[kind]}
              onChange={(value) => setValues((all) => ({ ...all, [kind]: value }))}
            />
          )}
        </div>
        <p className="saved">
          Saved value: <code>{JSON.stringify(kind === 'range' ? range : values[kind])}</code>
        </p>
        <p className="hint">
          Try typing{' '}
          {examples[lang].map((example) => (
            <span key={example}>
              <kbd>{example}</kbd>{' '}
            </span>
          ))}
          and press Enter.
        </p>
      </div>

      <CodeBlock code={snippet(kind, lang, hour12)} label="Copy code" />
    </section>
  )
}
