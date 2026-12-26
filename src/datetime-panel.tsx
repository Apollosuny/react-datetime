import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { RangeEnd } from "./datetime-field";
import type { DateRange } from "./date-range-field";
import { ChevronLeftIcon, ChevronRightIcon, KeyboardIcon } from "./icons";
import { addDays, addMonths, dateOf, describeLength, formatTime, minuteOfDay, timeAtMinute, timeOf, weekdayOf, type DateTimeKind, type Lang } from "./value";

type Props = {
  anchor: RefObject<HTMLElement | null>;
  /** Switches a phone to its keyboard. */
  onType?: () => void;
  /** Only the read-back: the keyboard needs the room. */
  typing: boolean;
  range?: RangeEnd;
  /** Days to shade. */
  preview: DateRange;
  onHover?: (date: string) => void;
  kind: DateTimeKind;
  lang: Lang;
  date: string;
  time: string;
  /** Start of the range this field ends, or empty. */
  from: string;
  today: string;
  min?: string;
  max?: string;
  isDateDisabled?: (date: string) => boolean;
  minuteStep: number;
  hour12: boolean;
  status: ReactNode;
  onPickDate: (date: string, month: string) => void;
  onPickTime: (time: string) => void;
  onNow: () => void;
  onClear?: () => void;
};

/** Clears the 3px focus ring. */
const GAP = 6;

const TEXT = {
  en: { today: "Today", now: "Now", clear: "Clear", type: "Type", previous: "Previous", next: "Next", nextDay: "Next day" },
  vi: { today: "Hôm nay", now: "Bây giờ", clear: "Xóa", type: "Gõ", previous: "Trước", next: "Sau", nextDay: "Hôm sau" },
};

/**
 * Pointer help for the field. Focus stays in the input, which is the keyboard path, so the buttons
 * are out of the tab order. The native popover sits above dialogs without a portal, which keeps it
 * inside a dialog's focus trap.
 */
export function DateTimePanel({ anchor, onType, typing, range, preview, onHover, kind, lang, date, time, from, today, min, max, isDateDisabled, minuteStep, hour12, status, onPickDate, onPickTime, onNow, onClear }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  /** Going from the start to the end is one visit, not a second opening. */
  const [continued] = useState(() => !!range?.keepMonth.current);

  const byTouch = !!onType;

  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    if (!node.matches(":popover-open")) node.showPopover();
    const place = () => {
      const field = anchor.current?.getBoundingClientRect();
      if (!field) return;
      const { offsetWidth: width, offsetHeight: height } = node;
      const below = field.bottom + GAP;
      const above = field.top - height - GAP;
      const lowest = window.innerHeight - height - 8;
      // With no room on either side it covers the field; the read-back still shows what is typed.
      node.style.top = `${below <= lowest ? below : above >= 8 ? above : Math.max(8, lowest)}px`;
      node.style.left = `${Math.max(8, Math.min(field.left, window.innerWidth - width - 8))}px`;
    };
    /** On a phone, moves the page so the field stays in view right above the panel. */
    const makeRoom = () => {
      const field = anchor.current?.getBoundingClientRect();
      if (!field || field.top - node.offsetHeight - GAP >= 8) return;
      const hidden = field.bottom + GAP + node.offsetHeight + 8 - window.innerHeight;
      if (hidden > 0) window.scrollBy(0, Math.min(hidden, field.top - 8));
    };
    place();
    if (byTouch) makeRoom();
    // Safari scrolls to a focused field by itself, a moment after focus. Later scrolls are the person's own.
    const opened = Date.now();
    let settled: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      place();
      if (!byTouch || Date.now() - opened > 1000) return;
      clearTimeout(settled);
      settled = setTimeout(makeRoom, 100);
    };
    const observer = new ResizeObserver(() => requestAnimationFrame(place));
    observer.observe(node);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      clearTimeout(settled);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [anchor, byTouch]);

  const outside = (day: string) => (!!min && day < min.slice(0, 10)) || (!!max && day > max.slice(0, 10));
  const fromDate = kind === "time" ? "" : from.slice(0, 10);
  const listDate = date || fromDate || today;
  const unavailable = (day: string) => outside(day) || !!isDateDisabled?.(day);
  return (
    <div ref={panel} popover="manual" data-datetime-panel="" data-continued={continued ? "" : undefined} onMouseDown={(event) => event.preventDefault()}>
      <div data-datetime-status="">
        {status}
        {onType ? <button type="button" tabIndex={-1} data-datetime-type="" onClick={onType}><KeyboardIcon />{TEXT[lang].type}</button> : null}
      </div>
      {typing ? null : (
        <>
          <div data-datetime-body="">
            {range?.presets?.length ? (
              <div data-datetime-presets="">
                {range.presets.map(({ label, ...preset }) => (
                  <button key={label} type="button" tabIndex={-1} aria-pressed={preset.from === range.value.from && preset.to === range.value.to} onClick={() => range.onRange(preset)}>{label}</button>
                ))}
              </div>
            ) : null}
            {kind !== "time" ? <Calendar lang={lang} selected={date} from={fromDate} range={range} preview={preview} max={max} today={today} unavailable={unavailable} onHover={onHover} onPick={onPickDate} /> : null}
            {kind !== "date" ? (
              <Times
                lang={lang}
                selected={time}
                from={from && (kind === "time" || dateOf(from) === listDate) ? timeOf(from) : ""}
                wraps={kind === "time"}
                step={minuteStep}
                hour12={hour12}
                allowed={(next) => {
                  const whole = kind === "time" ? next : `${listDate}T${next}`;
                  return (!min || whole >= min) && (!max || whole <= max);
                }}
                onPick={onPickTime}
              />
            ) : null}
          </div>
          <div data-datetime-footer="">
            {kind === "time" ? (
              <button type="button" tabIndex={-1} onClick={onNow}>{TEXT[lang].now}</button>
            ) : (
              <button type="button" tabIndex={-1} disabled={unavailable(today)} onClick={() => onPickDate(today, today.slice(0, 7))}>{TEXT[lang].today}</button>
            )}
            {onClear ? <button type="button" tabIndex={-1} data-datetime-clear="" onClick={onClear}>{TEXT[lang].clear}</button> : null}
          </div>
        </>
      )}
    </div>
  );
}

type CalendarProps = {
  lang: Lang;
  selected: string;
  from: string;
  /** Shows two months when set. */
  range?: RangeEnd;
  preview: DateRange;
  max?: string;
  today: string;
  unavailable: (date: string) => boolean;
  onHover?: (date: string) => void;
  onPick: (date: string, month: string) => void;
};

/** Matches the breakpoint in style.css that hides the second month. */
const showsTwoMonths = () => window.matchMedia("(min-width: 640px)").matches;

/** Leftmost month: the start's, moved so that the date being edited shows too, and never leaving the right one past the limit. */
function firstMonth({ selected, from, range, max, today }: CalendarProps): string {
  if (!range) return (selected || from || today).slice(0, 7);
  if (range.keepMonth.current) return range.keepMonth.current;
  if (!showsTwoMonths()) return (selected || range.value.from || today).slice(0, 7);
  const before = (date: string) => addMonths(`${date.slice(0, 7)}-01`, -1).slice(0, 7);
  const month = (range.value.from || selected || today).slice(0, 7);
  if (selected && before(selected) > month) return before(selected);
  const nothingBefore = !!range.min && range.min.slice(0, 7) >= month;
  return max && !nothingBefore && before(max) < month ? before(max) : month;
}

/** Days, with the months and the years one and two clicks up, so a distant date is not a walk through every month. */
function Calendar(props: CalendarProps) {
  const { lang, selected, range, today } = props;
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const [month, setMonth] = useState(() => firstMonth(props));
  // Typing a date turns the calendar to it.
  const [seen, setSeen] = useState(selected);
  if (seen !== selected) {
    setSeen(selected);
    if (selected) {
      const next = selected.slice(0, 7);
      const visible = range && (next === month || (showsTwoMonths() && next === addMonths(`${month}-01`, 1).slice(0, 7)));
      if (!visible) setMonth(next);
      setView("days");
    }
  }

  const keepMonth = range?.keepMonth;
  useEffect(() => {
    if (keepMonth) keepMonth.current = null;
  }, [keepMonth]);

  const first = `${month}-01`;
  const second = addMonths(first, 1);
  const year = Number(month.slice(0, 4));
  const firstYear = year - (year % 12);
  const locale = lang === "vi" ? "vi-VN" : "en-GB";
  const label = (options: Intl.DateTimeFormatOptions, date: string) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const turn = (by: number) => setMonth(addMonths(first, by * { days: 1, months: 12, years: 144 }[view]).slice(0, 7));
  const title = { days: label({ month: "long", year: "numeric" }, first), months: String(year), years: `${firstYear} – ${firstYear + 11}` }[view];

  const next = <button type="button" tabIndex={-1} aria-label={TEXT[lang].next} onClick={() => turn(1)}><ChevronRightIcon /></button>;
  const main = (
    <div data-datetime-month="" data-first={range && view === "days" ? "" : undefined}>
      <div data-datetime-nav="">
        <button type="button" tabIndex={-1} aria-label={TEXT[lang].previous} onClick={() => turn(-1)}><ChevronLeftIcon /></button>
        <button type="button" tabIndex={-1} data-datetime-title="" disabled={view === "years"} onClick={() => setView(view === "days" ? "months" : "years")}>{title}</button>
        {next}
      </div>
      {view === "days" ? (
        <Days {...props} first={first} label={label} onPick={(day) => props.onPick(day, month)} />
      ) : (
        <div data-datetime-jump="">
          {Array.from({ length: 12 }, (_, i) => {
            const target = view === "months" ? `${month.slice(0, 5)}${String(i + 1).padStart(2, "0")}` : `${firstYear + i}${month.slice(4)}`;
            const size = view === "months" ? 7 : 4;
            return (
              <button
                key={target}
                type="button"
                tabIndex={-1}
                aria-pressed={!!selected && selected.slice(0, size) === target.slice(0, size)}
                data-today={today.slice(0, size) === target.slice(0, size) ? "" : undefined}
                onClick={() => {
                  setMonth(target);
                  setView(view === "years" ? "months" : "days");
                }}
              >
                {view === "months" ? label({ month: "short" }, `${target}-01`) : firstYear + i}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
  if (!range) return main;
  return (
    <>
      {main}
      <div data-datetime-month="" data-second="">
        <div data-datetime-nav="">
          <span />
          <span data-datetime-title="">{label({ month: "long", year: "numeric" }, second)}</span>
          {view === "days" ? next : <span />}
        </div>
        <Days {...props} first={second} label={label} onPick={(day) => props.onPick(day, month)} />
      </div>
    </>
  );
}

type DaysProps = Omit<CalendarProps, "onPick"> & { first: string; label: (options: Intl.DateTimeFormatOptions, date: string) => string; onPick: (date: string) => void };

function Days({ first, label, lang, selected, range, preview, today, unavailable, onHover, onPick }: DaysProps) {
  const start = addDays(first, -weekdayOf(first));
  // Always six weeks: nothing under the pointer moves while turning months.
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const shaded = (day: string) => {
    const { from, to } = preview;
    if (!from || !to || from >= to || day < from || day > to) return undefined;
    return day === from ? "start" : day === to ? "end" : "middle";
  };
  return (
    <div data-datetime-grid="" onPointerLeave={onHover && (() => onHover(""))}>
      {days.slice(0, 7).map((day) => (
        <span key={day} data-datetime-weekday="">{lang === "vi" ? label({ weekday: "narrow" }, day) : label({ weekday: "short" }, day).slice(0, 2)}</span>
      ))}
      {days.map((day) => (
        <button
          key={day}
          type="button"
          tabIndex={-1}
          aria-label={label({ dateStyle: "full" }, day)}
          aria-pressed={day === selected || (!!range && (day === range.value.from || day === range.value.to))}
          data-today={day === today ? "" : undefined}
          data-outside={day.slice(0, 7) !== first.slice(0, 7) ? "" : undefined}
          data-range={shaded(day)}
          // Not on a touch: there it comes together with the tap.
          onPointerEnter={onHover && ((event) => event.pointerType !== "touch" && onHover(unavailable(day) ? "" : day))}
          disabled={unavailable(day)}
          onClick={() => onPick(day)}
        >
          {Number(day.slice(8))}
        </button>
      ))}
    </div>
  );
}

type TimesProps = {
  lang: Lang;
  selected: string;
  /** Start time, when the list is for an end. */
  from: string;
  /** An end time at or before its start belongs to the next day. */
  wraps: boolean;
  step: number;
  hour12: boolean;
  allowed: (time: string) => boolean;
  onPick: (time: string) => void;
};

/** One list, already scrolled to where it matters. For an end, it starts after the start and shows how long each choice is. */
function Times({ lang, selected, from, wraps, step, hour12, allowed, onPick }: TimesProps) {
  const list = useRef<HTMLDivElement>(null);
  const origin = from ? minuteOfDay(from) : 0;
  const end = wraps && from ? origin + 1440 : 1440;
  const minutes: number[] = [];
  for (let minute = from ? origin + step : 0; minute < end; minute += step) minutes.push(minute);
  // A typed 18:29 takes its place among the round times.
  if (selected) {
    const exact = minuteOfDay(selected) + (wraps && from && selected <= from ? 1440 : 0);
    if (!minutes.includes(exact) && exact > (from ? origin : -1)) minutes.push(exact);
  }
  const items = minutes.sort((a, b) => a - b).map((minute) => ({ minute, time: timeAtMinute(minute) })).filter(({ time }) => allowed(time));
  const target = selected || (from ? "" : "09:00");

  // Not a layout effect: those run before the panel's own, while the popover is still hidden.
  useEffect(() => {
    const node = list.current;
    const item = node?.querySelector<HTMLElement>(`[data-time="${target}"]`);
    if (node) node.scrollTop = item ? item.offsetTop - (node.clientHeight - item.offsetHeight) / 2 : 0;
  }, [target, from]);

  return (
    <div ref={list} data-datetime-times="" data-hour12={hour12 ? "" : undefined} data-lengths={from ? "" : undefined}>
      {items.map(({ minute, time }, i) => (
        <Fragment key={minute}>
          {minute >= 1440 && (items[i - 1]?.minute ?? 0) < 1440 ? <span>{TEXT[lang].nextDay}</span> : null}
          <button type="button" tabIndex={-1} data-time={time} aria-pressed={time === selected} onClick={() => onPick(time)}>
            {formatTime(time, hour12)}
            {from ? <small>{describeLength(minute - origin, lang)}</small> : null}
          </button>
        </Fragment>
      ))}
    </div>
  );
}
