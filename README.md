# @apollosuny/react-datetime

A date, time and datetime field for React 19 that you can type into. Strings in, strings out.

```tsx
import { DateTimeField } from "@apollosuny/react-datetime";
import "@apollosuny/react-datetime/style.css";

<DateTimeField kind="datetime" value={value} onChange={setValue} />; // "2026-03-15T09:30"
```

- **Reads what people type:** `15/3 9h30`, `150320260930`, `mai 8h tối`, `t6 tuần sau 3pm`, `Mar 15, 2026`, pasted ISO. Always day before month.
- **Shows what it understood** with the weekday, before anything is saved.
- **Never guesses past a mistake:** `31/2` stays in the field, marked invalid, and `value` does not change.
- **No timezones.** Values are local. Pasted text with an offset is refused. Pass `now` when "today" is not the browser's day.

`onChange` fires on Enter, blur or a pick, not on each key.

## Date range

```tsx
const [range, setRange] = useState<DateRange>({ from: "", to: "" });

<DateRangeField value={range} onChange={setRange} max={today} presets={[{ label: "Last 7 days", from: "2026-12-20", to: "2026-12-26" }]} />
```

Two typed dates in one frame and one calendar. The first click is the start, the second the end; a click before the start begins again. The panel shows the length, without disabled days, and so does the field once the panel closes, if there is room. `onChange` fires for each end, so `to` is empty until the end is chosen.

Props: `value`, `onChange`, `min`, `max`, `maxDays` (counts every day, both ends included), `isDateDisabled`, `presets`, `now`, `lang`, `nameFrom`, `nameTo`, `required`, `disabled`, `className`, `aria-label`, `aria-labelledby`. Presets are not checked against the limits.

## Time range

```tsx
<DateTimeField kind="time" value={start} onChange={setStart} />
<DateTimeField kind="time" value={end} onChange={setEnd} from={start} />
```

`from` makes a field the end of a range and shows the length (`6h 30m, next day`). It works for `datetime` too. It does not refuse an earlier end, because a shift can end the next morning; add `min` for that.

## Keys and options

| Key | Does |
| --- | --- |
| ↑ ↓ on a date | Next or previous day, month or year, by where the caret is |
| ↑ ↓ on a time | Move through the list: ↓ is later |
| Page Up / Page Down | Previous or next month |
| Alt + ↓ / Alt + ↑ | Open or close the panel |
| Enter / Esc | Save / undo |

The time list goes in steps of `minuteStep` (30). Type any other minute. With `from` it starts after the start time and shows the length of each choice.

By touch the panel opens without the on-screen keyboard.

`hour12` shows `09:30 PM` instead of `21:30`. Both can be typed either way, and `value` is always `HH:mm`. A time typed without am or pm is read on the 24-hour clock, so `3:30` is 3:30 AM.

`DateTimeField` props: `kind`, `value`, `onChange`, `min`, `max`, `from`, `isDateDisabled`, `now`, `minuteStep`, `hour12`, `lang` (`en`, `vi`), `name`, plus input attributes.

Not included: one field holding a time range, seconds, month-first dates.

`pnpm dev` opens the demo.
