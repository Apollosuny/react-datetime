# @apollosuny/react-datetime

[![npm version](https://img.shields.io/npm/v/@apollosuny/react-datetime)](https://www.npmjs.com/package/@apollosuny/react-datetime)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@apollosuny/react-datetime)](https://bundlephobia.com/package/@apollosuny/react-datetime)
[![license](https://img.shields.io/npm/l/@apollosuny/react-datetime)](./LICENSE)
[![react](https://img.shields.io/badge/react-18%20%7C%2019-blue)](https://react.dev)

[![Typing "next friday 9am" into a field: the panel reads it back as a full date, and Enter saves it. Then a date range is picked with two clicks, and the field shows its length.](./docs/demo.gif)](https://react-datetime.vercel.app/)

Date, time, datetime and date range fields for React 18 and 19 that you can type into. Strings in, strings out.

**[Live demo & playground →](https://react-datetime.vercel.app/)**

---

## Features

- **Reads what people type** — `15/3 9h30`, `150320260930`, `tomorrow at 3pm`, `next friday 9am`, `in 2 hours`, `sáng mai 9h`, `t6 tuần sau 3pm`, `3 ngày nữa`, `Mar 15, 2026`, pasted ISO. Always day before month
- **Shows what it understood** — the full date with its weekday, before anything is saved
- **Never guesses past a mistake** — `31/2` stays in the field, marked invalid, and your value does not change
- **Plain local strings** — `2026-03-15T09:30`. No `Date` objects, no timezones
- **Ranges** — a date range in one field, and end times that show how long it takes
- **Keyboard first** — focus stays in the input; the calendar and the time list are pointer help
- **Works in dialogs and on phones** — the native popover sits above a dialog without a portal, and by touch the calendar opens first, with **Type** to bring up the keyboard
- **shadcn look** — one stylesheet that reads your theme's tokens. Tailwind is not required
- **Zero dependencies** — only a `react` peer
- **RSC-ready** — ships a `"use client"` directive
- **English and Vietnamese**, 24-hour and 12-hour clocks

---

## Installation

```bash
npm install @apollosuny/react-datetime
# or
pnpm add @apollosuny/react-datetime
# or
yarn add @apollosuny/react-datetime
```

**Peer dependency:** `react@^18 || ^19`

Import the stylesheet once:

```tsx
import "@apollosuny/react-datetime/style.css";
```

---

## Quick start

```tsx
import { useState } from "react";
import { DateTimeField } from "@apollosuny/react-datetime";

export function Meeting() {
  const [value, setValue] = useState(""); // "2026-03-15T09:30"
  return (
    <label>
      Meeting
      <DateTimeField kind="datetime" value={value} onChange={setValue} />
    </label>
  );
}
```

`onChange` fires on Enter, on blur or on a pick, not on each key.

### Date range

```tsx
import { DateRangeField, type DateRange } from "@apollosuny/react-datetime";

const [range, setRange] = useState<DateRange>({ from: "", to: "" });

<DateRangeField
  aria-label="Report period"
  value={range}
  onChange={setRange}
  presets={[{ label: "Last 7 days", from: "2026-12-20", to: "2026-12-26" }]}
/>
```

The first click is the start, the second the end; a click before the start begins again. The panel shows the length, and so does the field once the panel closes, if there is room.

`onChange` fires once per edit, with both ends set, or both empty when cleared. Picking a new start drops the old end, Esc brings the saved range back, and leaving with one end missing says so and blocks a native submit.

### Time range

```tsx
<DateTimeField kind="time" value={start} onChange={setStart} />
<DateTimeField kind="time" value={end} onChange={setEnd} from={start} />
```

`from` makes a field the end of a range: its list begins after the start and shows each length (`6h 30m, next day`). It works for `date` and `datetime` too. It does not refuse an earlier end, because a shift can end the next morning; add `min` for that.

### Days that can't be chosen

```tsx
const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());

<DateTimeField kind="date" value={value} onChange={setValue} isDateDisabled={isWeekend} />
```

`date` is `YYYY-MM-DD`, which `Date` reads as UTC, so use the `getUTC…` methods. Lengths leave disabled days out.

---

## API

### `<DateTimeField>`

| Prop | Type | Default | Description |
|---|---|---|---|
| `kind` | `"date" \| "time" \| "datetime"` | **required** | |
| `value` | `string` | **required** | `YYYY-MM-DD`, `HH:mm` or `YYYY-MM-DDTHH:mm`, by `kind`. Empty means no value |
| `onChange` | `(value: string) => void` | **required** | A complete valid value, or `""` when cleared |
| `min`, `max` | `string` | — | Same shape as `value` |
| `isDateDisabled` | `(date: string) => boolean` | — | Days that can't be chosen |
| `from` | `string` | — | The start this field is the end of, in the same shape as `value` |
| `minuteStep` | `number` | `30` | Minutes between the times offered. Any minute can be typed |
| `hour12` | `boolean` | `false` | Shows `09:30 PM`. `value` stays `HH:mm` |
| `lang` | `"en" \| "vi"` | `"en"` | Language of the panel and messages. Both languages can always be typed |
| `now` | `string` | browser clock | Local `YYYY-MM-DDTHH:mm` that "today" counts from |
| `name` | `string` | — | Submits `value`, not the displayed text, with a plain form |

Also accepts `ref` and `<input>` props. A `className` replaces the default input style.

Both clocks can always be typed. A time without am or pm is read on the 24-hour clock, so `3:30` is 3:30 AM even with `hour12`.

### `<DateRangeField>`

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `{ from: string; to: string }` | **required** | `YYYY-MM-DD` on both sides, or empty. Both ends are included |
| `onChange` | `(value: DateRange) => void` | **required** | Called once per edit, with both ends or with both empty |
| `min`, `max` | `string` | — | `YYYY-MM-DD` |
| `maxDays` | `number` | — | Longest range, counting both ends and every day between |
| `isDateDisabled` | `(date: string) => boolean` | — | Days that can't be an end. A range may still cross them |
| `presets` | `{ label, from, to }[]` | — | Ranges offered beside the calendar. Not checked against the limits |
| `lang`, `now` | | | As above |
| `nameFrom`, `nameTo` | `string` | — | Submit each end with a plain form |

Also accepts `required`, `disabled`, `className` (replaces the default frame style), `aria-label` and `aria-labelledby`.

### Relative words

| Typed | Means |
|---|---|
| `friday`, `this friday`, `thứ 6` | The first Friday from today on, today included |
| `thứ 6 tới` | The first Friday after today |
| `next friday`, `friday next week`, `thứ 6 tuần sau` | Friday of next week. Weeks start on Monday |
| `next week`, `next month`, `tuần sau`, `tháng sau` | The same day, a week or a month from today |
| `in 3 days`, `3 days ago`, `3 ngày nữa`, `2 tuần trước` | Counted from today. A datetime still needs a time |
| `in 2 hours`, `30 phút nữa` | Counted from this minute, date and time together |

What could mean two things is refused: `tomorrow at 3`, `in 3m`, `tonight 3am`, or `thu 6 toi` without its marks.

### Functions

| Function | Returns |
|---|---|
| `parseDateTime(text, kind, { now, current? })` | `{ ok: true, value }` or `{ ok: false, problem }` |
| `formatDateTime(value, kind, hour12?)` | `15/03/2026 09:30` |
| `describeDateTime(value, kind, lang, hour12?)` | The full date with its weekday |

---

## Keyboard

| Key | Does |
|---|---|
| ↑ ↓ on a date | Next or previous day, month or year, by where the caret is |
| ↑ ↓ on a time | Move through the list: ↓ is later |
| Page Up / Page Down | Previous or next month |
| Alt + ↓ / Alt + ↑ | Open or close the panel |
| Enter / Esc | Save / undo |

---

## Styling

The stylesheet reads shadcn's tokens: `--popover`, `--primary`, `--accent`, `--muted-foreground`, `--destructive`, `--border`, `--input`, `--ring`, their `-foreground` pairs and `--radius`. Without them it falls back to shadcn's light neutral theme, so **dark mode needs the tokens**.

Tokens must hold whole colors, as in shadcn for Tailwind 4 (`oklch(…)`). Bare channels from older setups (`0 0% 100%`) need wrapping in `hsl()`.

To go further, target the `data-datetime-*` attributes.

---

## Comparison

Measured in December 2026 on the latest version of each package: JavaScript, minified and gzipped, without React and without CSS.

| Package | Size | Runtime deps | Other peers besides React | Reads `tomorrow 3pm` |
|---|---|---|---|---|
| **@apollosuny/react-datetime** | 11.6 KB | 0 | none | yes |
| `react-date-picker` (date only) | 16.3 KB | 7 | none | no |
| `react-day-picker` (calendar only, no input) | 20.6 KB | 2 | none | no |
| `react-datetime` | 29.8 KB with `moment` | 1 | `moment` | no |
| `react-datepicker` | 46.4 KB | 3 | `date-fns-tz` | no |
| `@mui/x-date-pickers` (`DateTimePicker`) | 136.1 KB with `dayjs` | 7 | Material UI, Emotion and a date library | no |

shadcn/ui's docs have a [natural language example](https://ui.shadcn.com/docs/components/date-picker) made of `react-day-picker` and `chrono-node`, 34.1 KB for the two. It is code you copy and own, for a date without a time. `chrono-node` reads more English than this package. This one adds times and ranges, reads `15/3 9h30`, `150320260930` and `mai 8h tối`, and refuses what it isn't sure of.

`react-datetime`, without the scope, is a different package by other authors.

Choose another one if you need month-first dates, other languages, timezones, or a calendar that is always visible. Choose this one for forms where people know the date and want to type it.

---

## Limitations

- **Day before month only.** `3/15/2026` is refused, not turned around.
- **English and Vietnamese only**, and weeks start on Monday.
- **No seconds, and no timezones.** Pasted text with an offset is refused. Pass `now` when "today" is not the browser's day.
- **No single field for a time range.** Use two fields with `from`.
- **The limits guide people, they don't secure anything.** Validate again on the server.
- **Not yet tried with screen readers.** It is checked in Chromium, Firefox and WebKit, on an iPhone and in the Android emulator. Reports are welcome.

---

## Browser support

Needs the [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API): Chrome and Edge ≥ 114, Safari ≥ 17, Firefox ≥ 125.

---

## Contributing

`pnpm dev` opens the demo. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT © [apollosuny](https://github.com/apollosuny)
