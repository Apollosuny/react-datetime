import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type Ref, type RefObject } from "react";
import type { DateRange, DateRangePreset } from "./date-range-field";
import { DateTimePanel } from "./datetime-panel";
import { CalendarIcon, ClockIcon } from "./icons";
import { dayFirst, parseDateTime, type DateTimeProblem } from "./parse";
import { addDays, addMonths, dateOf, describeDateTime, describeRange, describeSpan, formatDateTime, formatTime, isDateTime, localNow, minuteOfDay, timeAtMinute, timeOf, type Lang, type DateTimeKind } from "./value";

type InputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max" | "step" | "name" | "form" | "lang"
>;

export type DateTimeFieldProps = InputProps & {
  kind: DateTimeKind;
  /** `YYYY-MM-DD`, `HH:mm` or `YYYY-MM-DDTHH:mm`, by `kind`. Empty means no value. */
  value: string;
  /** Called with a complete valid value, or `""` when cleared. Never called for text that cannot be read. */
  onChange: (value: string) => void;
  /** Same shape as `value`. */
  min?: string;
  max?: string;
  /** Local `YYYY-MM-DDTHH:mm` that "today" counts from. Defaults to the browser's clock. */
  now?: string;
  /** Days that cannot be chosen, such as weekends. */
  isDateDisabled?: (date: string) => boolean;
  /**
   * The start this field is the end of, in the same shape as `value`. Shows the length and shades the days between.
   * It does not limit the value, because a shift can end the next morning: set `min` for that.
   */
  from?: string;
  /** Minutes between the times offered. Any minute can be typed. */
  minuteStep?: number;
  /** Shows times as `09:30 PM`. Both clocks can always be typed, and `value` stays `HH:mm`. */
  hour12?: boolean;
  lang?: Lang;
  /** Submits the value, not the displayed text, with a plain form. */
  name?: string;
  ref?: Ref<HTMLInputElement>;
};

/** How the panel is used. By touch it opens on the calendar, and typing is one tap away. */
export type PointerMode = "mouse" | "calendar" | "keyboard";

/** What one end of a `DateRangeField` shares with the frame around it. */
export type RangeEnd = {
  side: "from" | "to";
  value: DateRange;
  /** Limit of the whole range. The end's own `min` is the start, but a click before it begins a new range. */
  min?: string;
  frame: RefObject<HTMLElement | null>;
  errorId: string;
  keepMonth: RefObject<string | null>;
  presets?: DateRangePreset[];
  /** A new number drops the text being edited. */
  reset: number;
  /** Lets the frame's button bring the calendar back. */
  showCalendar: RefObject<(() => void) | null>;
  /** The range differs from the saved one. */
  editing: boolean;
  /** Set when this end is the one still to be chosen. */
  missing: string;
  showMissing: boolean;
  mode: PointerMode;
  setMode: (mode: PointerMode) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  onError: (message: string) => void;
  onRefused: (refused: boolean) => void;
  onEnter: () => void;
  onEscape: () => void;
  onEnterField: () => void;
  onLeaveField: (target: EventTarget | null) => void;
  onPick: (day: string, month: string) => void;
  onRange: (range: DateRange) => void;
};

/** React 18 warns about a layout effect in server rendering, where none runs anyway. */
const useBrowserLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

const PLACEHOLDER: Record<DateTimeKind, string> = { date: "dd/mm/yyyy", time: "hh:mm", datetime: "dd/mm/yyyy hh:mm" };

const HINT: Record<Lang, Record<DateTimeKind, string>> = {
  en: { date: "Type next friday, or pick", time: "Type 9h30, or pick a time", datetime: "Type tomorrow 3pm, or pick" },
  vi: { date: "Gõ mai, 15/3 hoặc chọn", time: "Gõ 9h30 hoặc chọn giờ", datetime: "Gõ mai 8h tối hoặc chọn" },
};

const TOUCH_HINT: Record<Lang, Record<DateTimeKind, string>> = {
  en: { date: "Pick a date", time: "Pick a time", datetime: "Pick a date and time" },
  vi: { date: "Chọn ngày", time: "Chọn giờ", datetime: "Chọn ngày và giờ" },
};

type Problem = Exclude<DateTimeProblem, "empty"> | "too-early" | "too-late" | "unavailable";
const MESSAGES: Record<Lang, Record<Problem, string>> = {
  en: {
    unreadable: "Can't read this. Try 15/3 or 9h30.", "no-such-date": "This date doesn't exist.",
    "no-such-time": "This time doesn't exist.", "need-time": "Add a time, for example 9h30.",
    "has-zone": "This has a timezone. Enter the local time.", "too-early": "Earliest is", "too-late": "Latest is",
    unavailable: "This day isn't available.",
  },
  vi: {
    unreadable: "Không đọc được. Thử 15/3 hoặc 9h30.", "no-such-date": "Ngày này không tồn tại.",
    "no-such-time": "Giờ này không tồn tại.", "need-time": "Thêm giờ, ví dụ 9h30.",
    "has-zone": "Có kèm múi giờ. Hãy nhập giờ địa phương.", "too-early": "Sớm nhất là", "too-late": "Muộn nhất là",
    unavailable: "Ngày này không chọn được.",
  },
};

const TEXT = {
  en: { toggle: "Open or close the picker", dayFirst: "Type the day first:", pickTime: "now a time", pickFrom: "Pick or type the first day", pickTo: "now the last day" },
  vi: { toggle: "Mở hoặc đóng bảng chọn", dayFirst: "Gõ ngày trước:", pickTime: "chọn giờ", pickFrom: "Chọn hoặc gõ ngày đầu", pickTo: "chọn ngày cuối" },
};

/** Start, end and step of each part of the formatted text. The time part is separate: it walks the list. */
const SEGMENTS: [number, number, (value: string, by: number) => string][] = [
  [0, 2, (v, by) => addDays(dateOf(v), by) + v.slice(10)],
  [3, 5, (v, by) => addMonths(dateOf(v), by) + v.slice(10)],
  [6, 10, (v, by) => addMonths(dateOf(v), by * 12) + v.slice(10)],
];
const TIME_PART: [number, number] = [11, 16];
const AM_PM_PART: [number, number] = [17, 19];

// React 18 does not pass `ref` as a prop.
export const DateTimeField = forwardRef<HTMLInputElement, Omit<DateTimeFieldProps, "ref">>(function DateTimeField(props, ref) {
  return <BaseField {...props} ref={ref} />;
});

/** `range` is set when the field is one end of a `DateRangeField`. */
export const BaseField = forwardRef<HTMLInputElement, Omit<DateTimeFieldProps, "ref"> & { range?: RangeEnd }>(function BaseField({
  kind, value, onChange, min, max, now: nowProp, isDateDisabled, from, minuteStep = 30, hour12 = false, lang = "en", name,
  className, disabled, readOnly, onFocus, onBlur, onKeyDown, onClick, onPointerDown, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, range, ...rest
}, ref) {
  const input = useRef<HTMLInputElement | null>(null);
  const selection = useRef<[number, number] | null>(null);
  /** Whether the pointer landed on a field that was already being edited. */
  const editing = useRef(false);
  /** Focus is leaving because the draft was just replaced, so leaving must not save it. */
  const replaced = useRef(false);
  const ownId = useId();
  const messageId = range?.errorId ?? ownId;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = range ? range.open : ownOpen;
  const setOpen = range ? range.setOpen : setOwnOpen;
  /** Day under the pointer, to show the range it would make. */
  const [hover, setHover] = useState("");
  const [ownMode, setOwnMode] = useState<PointerMode>("mouse");
  const mode = range ? range.mode : ownMode;
  const setMode = (next: PointerMode) => {
    if (range) return range.setMode(next);
    setOwnMode(next);
    if (input.current) input.current.inputMode = next === "calendar" ? "none" : "text";
  };
  const touch = mode !== "mouse";
  /** Focus leaves and returns at once, which is what makes a phone show or hide its keyboard. */
  const refocusing = useRef(false);
  const [focused, setFocused] = useState(false);
  /** Text being edited. Null shows `value`. */
  const [draft, setDraft] = useState<string | null>(null);
  /** The draft was refused on Enter or on leaving, so stop treating it as half typed. */
  const [rejected, setRejected] = useState(false);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(null);
  }
  const reset = range?.reset ?? 0;
  const [seenReset, setSeenReset] = useState(reset);
  if (seenReset !== reset) {
    setSeenReset(reset);
    setDraft(null);
    setRejected(false);
  }

  const now = nowProp ?? localNow();
  const current = isDateTime(value, kind) ? value : "";
  const text = draft ?? formatDateTime(value, kind, hour12);

  const check = (next: string): Problem | null => {
    if (min && next < min) return "too-early";
    if (max && next > max) return "too-late";
    return kind !== "time" && isDateDisabled?.(dateOf(next)) ? "unavailable" : null;
  };
  const read = (source: string): { value: string; problem: Problem | null } => {
    const parsed = parseDateTime(source, kind, { now, current });
    if (parsed.ok) return { value: parsed.value, problem: check(parsed.value) };
    return { value: "", problem: parsed.problem === "empty" ? null : parsed.problem };
  };
  // A saved value is checked too: moving the start can leave the end before it.
  const { value: shown, problem } = draft === null ? { value: current, problem: current ? check(current) : null } : read(draft);
  /** A datetime still missing its time already has a day to show. */
  const dateOnly = problem === "need-time" ? parseDateTime(text, "date", { now }) : null;
  const shownDate = kind === "time" ? "" : shown ? dateOf(shown) : dateOnly?.ok ? dateOnly.value : "";

  const limit = problem === "too-early" ? min : problem === "too-late" ? max : undefined;
  /** Examples use the clock on display. */
  const example = (copy: string) => (hour12 ? copy.replace("9h30", "9:30 am") : copy);
  const swapped = problem === "no-such-date" ? dayFirst(text, kind, { now, current }) : null;
  const message = swapped ? `${TEXT[lang].dayFirst} ${formatDateTime(swapped, kind, hour12)}.` : problem ? `${example(MESSAGES[lang][problem])}${limit ? ` ${formatDateTime(limit, kind, hour12)}.` : ""}` : "";
  const placeholder = PLACEHOLDER[kind] + (hour12 && kind !== "date" ? " AM/PM" : "");
  /** `15/` is on its way to a date, not a mistake yet. */
  const halfTyped = focused && !rejected && (problem === "unreadable" || problem === "need-time");
  const invalid = (problem !== null && (rejected || !focused || draft === null)) || (!!range?.missing && range.showMissing);

  // The range as it is, with the typed text and then the hovered day standing in for the end being edited.
  const start = range ? range.value.from : from && kind !== "time" ? dateOf(from) : "";
  const previewRange: DateRange =
    range?.side === "from"
      ? { from: hover || shownDate, to: range.value.to }
      : hover && (!start || hover < start) && range
        ? { from: hover, to: "" }
        : { from: start, to: hover > start ? hover : shownDate };

  const describe = () => {
    if (problem && !halfTyped) return message;
    if (range) {
      const { from: start, to: end } = previewRange;
      if (!start) return TEXT[lang].pickFrom;
      if (!end || end < start) return `${describeRange(start, "", lang)} · ${TEXT[lang].pickTo}`;
      return `${describeRange(start, end, lang)} · ${describeSpan(start, end, "date", lang, isDateDisabled)}`;
    }
    if (!shown) return shownDate ? `${describeDateTime(shownDate, "date", lang)} · ${TEXT[lang].pickTime}` : mode === "calendar" ? TOUCH_HINT[lang][kind] : example(HINT[lang][kind]);
    const span = from ? describeSpan(from, shown, kind, lang, isDateDisabled) : "";
    return describeDateTime(shown, kind, lang, hour12) + (span && ` (${span})`);
  };

  const edit = (next: string | null) => {
    setDraft(next);
    setRejected(false);
  };

  /** Refused text stays in the field, marked invalid, so nothing typed is lost. */
  const commit = (source: string) => {
    const next = read(source);
    range?.onRefused(next.problem !== null);
    if (next.problem) {
      setDraft(source);
      setRejected(true);
      return;
    }
    edit(null);
    if (next.value !== value) onChange(next.value);
  };

  const missing = range?.missing ?? "";
  // Blocks a native submit while the text and the value disagree.
  useEffect(() => input.current?.setCustomValidity(message || missing), [message, missing]);

  // Moving the start can make a refused end valid. Save it then, or the field shows a date nobody has.
  useEffect(() => {
    if (range && rejected && !problem && draft !== null) commit(draft);
  });

  // Tapping blank page does not always take focus away on a phone. A scroll cancels the pointer, so it keeps the panel.
  useEffect(() => {
    if (!open || !touch) return;
    const leave = (event: PointerEvent) => {
      const field = input.current?.closest("[data-datetime-field][data-kind=range]") ?? input.current?.closest("[data-datetime-field]");
      if (event.pointerType === "touch" && !event.composedPath().includes(field as EventTarget)) input.current?.blur();
    };
    document.addEventListener("pointerup", leave);
    return () => document.removeEventListener("pointerup", leave);
  }, [open, touch]);

  const onError = range?.onError;
  const error = invalid && problem ? message : "";
  useEffect(() => onError?.(error), [onError, error]);

  useBrowserLayoutEffect(() => {
    if (!selection.current) return;
    input.current?.setSelectionRange(...selection.current);
    selection.current = null;
  });

  const step = (by: 1 | -1, segment?: number) => {
    const blank = kind === "date" ? start || dateOf(now) : kind === "time" ? timeOf(now) : now;
    const base = shown || blank;
    const canonical = formatDateTime(base, kind, hour12) === text;
    const offset = kind === "time" ? 11 : 0;
    const caret = canonical ? (input.current?.selectionStart ?? 0) + offset : offset;
    const index = segment ?? SEGMENTS.findIndex(([, segmentEnd]) => caret <= segmentEnd);
    const date = SEGMENTS[index];
    const part = date ?? (caret <= TIME_PART[1] ? TIME_PART : AM_PM_PART);
    const move = () => {
      if (date) return date[2](base, by);
      const minute = minuteOfDay(timeOf(base));
      if (part === AM_PM_PART) return base.slice(0, -5) + timeAtMinute(minute + 720);
      // Down goes down the list, to a later time. An odd time lands on the next one offered.
      const origin = kind === "time" && from ? minuteOfDay(from) % minuteStep : 0;
      const slot = (minute - origin) / minuteStep;
      return base.slice(0, -5) + timeAtMinute(origin + minuteStep * (by === 1 ? Math.ceil(slot) - 1 : Math.floor(slot) + 1));
    };
    // The first press on an empty field shows where counting starts from.
    edit(formatDateTime(shown ? move() : base, kind, hour12));
    selection.current = [part[0] - offset, part[1] - offset];
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    // Vietnamese input methods use Enter and the arrows while composing a word.
    if (event.defaultPrevented || event.nativeEvent.isComposing || readOnly) return;
    const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
    if (vertical && event.altKey) {
      event.preventDefault();
      setOpen(event.key === "ArrowDown");
    } else if (vertical) {
      event.preventDefault();
      setOpen(true);
      step(event.key === "ArrowUp" ? 1 : -1);
    } else if ((event.key === "PageUp" || event.key === "PageDown") && kind !== "time") {
      event.preventDefault();
      setOpen(true);
      step(event.key === "PageDown" ? 1 : -1, 1);
    } else if (event.key === "Enter" && (draft !== null || range?.editing)) {
      event.preventDefault();
      if (draft !== null) commit(draft);
      if (problem) return;
      if (!range) return setOpen(false);
      replaced.current = true;
      range.onEnter();
      replaced.current = false;
    } else if (event.key === "Escape" && (open || draft !== null || range?.editing)) {
      // Keeps a surrounding dialog open: the first Escape belongs to the field.
      event.preventDefault();
      event.stopPropagation();
      edit(null);
      range?.onEscape();
      setOpen(false);
    }
  };

  const pick = (next: string, done: boolean) => {
    // A day without its time is half way, not a mistake.
    if (read(next).problem === "need-time") edit(next);
    else commit(next);
    if (done) {
      setOpen(false);
      selection.current = [0, next.length];
    }
    input.current?.focus();
  };

  const pickDay = (day: string, month: string) => {
    setHover("");
    if (range) {
      edit(null);
      replaced.current = true;
      range.onPick(day, month);
      replaced.current = false;
    } else if (kind === "date") pick(formatDateTime(day, "date"), true);
    else pick(withTime(day, shownTime), false);
  };

  /** By touch the panel is the way in, and the on-screen keyboard would cover it. Set before focus arrives. */
  const adaptTo = (pointerType: string) => setMode(pointerType !== "touch" ? "mouse" : mode === "keyboard" ? mode : "calendar");
  const switchTo = (next: "calendar" | "keyboard") => {
    setMode(next);
    refocusing.current = true;
    input.current?.blur();
    input.current?.focus();
    refocusing.current = false;
    if (next === "keyboard") input.current?.select();
  };

  useEffect(() => {
    if (range && open) range.showCalendar.current = () => switchTo("calendar");
  });

  const withTime = (date: string, time: string) => `${formatDateTime(date, "date")} ${time && formatTime(time, hour12)}`;
  const shownTime = kind !== "date" && shown ? timeOf(shown) : "";

  return (
    <span data-datetime-field="" data-kind={kind}>
      <span data-datetime-control="">
        <input
          data-datetime-input={className || range ? undefined : ""}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          {...rest}
          ref={(node) => {
            input.current = node;
            if (typeof ref === "function") return ref(node);
            if (ref) ref.current = node;
          }}
          type="text"
          className={className}
          disabled={disabled}
          readOnly={readOnly}
          value={text}
          aria-invalid={invalid || ariaInvalid}
          aria-describedby={[describedBy, invalid || open ? messageId : null].filter(Boolean).join(" ") || undefined}
          onChange={(event) => {
            edit(event.target.value);
            setOpen(true);
          }}
          onFocus={(event) => {
            setFocused(true);
            range?.onEnterField();
            onFocus?.(event);
          }}
          onPointerDown={(event) => {
            editing.current = event.currentTarget === document.activeElement;
            adaptTo(event.pointerType);
            onPointerDown?.(event);
          }}
          onClick={(event) => {
            const field = event.currentTarget;
            // The click that opens the panel selects everything, so typing replaces the old value. The next one places the caret.
            if ((!editing.current || !open) && field.inputMode !== "none" && field.selectionStart === field.selectionEnd) field.select();
            editing.current = true;
            if (!readOnly) setOpen(true);
            onClick?.(event);
          }}
          onBlur={(event) => {
            if (refocusing.current) return;
            setFocused(false);
            editing.current = false;
            setHover("");
            setOpen(false);
            if (draft !== null && !replaced.current) commit(draft);
            if (range) range.onLeaveField(event.relatedTarget);
            else if (mode === "keyboard") setMode("calendar");
            onBlur?.(event);
          }}
          onKeyDown={handleKeyDown}
        />
        {range ? null : (
          <button
            type="button"
            tabIndex={-1}
            data-datetime-toggle=""
            aria-label={TEXT[lang].toggle}
            disabled={disabled || readOnly}
            onPointerDown={(event) => adaptTo(event.pointerType)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              input.current?.focus();
              if (mode === "keyboard" && open) switchTo("calendar");
            else setOpen(!open);
            }}
          >
            {kind === "time" ? <ClockIcon /> : <CalendarIcon />}
          </button>
        )}
      </span>
      {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
      {open && !disabled ? (
        <DateTimePanel
          anchor={range?.frame ?? input}
          onType={mode === "calendar" ? () => switchTo("keyboard") : undefined}
          typing={mode === "keyboard"}
          range={range}
          preview={previewRange}
          onHover={start || range ? setHover : undefined}
          kind={kind}
          lang={lang}
          date={shownDate}
          time={shownTime}
          from={from && isDateTime(from, kind) ? from : ""}
          today={dateOf(now)}
          min={range ? range.min : min}
          max={max}
          isDateDisabled={isDateDisabled}
          minuteStep={minuteStep}
          hour12={hour12}
          status={
            <span id={messageId} role="status" data-state={problem && !halfTyped ? "problem" : shown || shownDate || previewRange.from ? "value" : "hint"}>
              {describe()}
            </span>
          }
          onPickDate={pickDay}
          onPickTime={(time) => {
            if (kind === "time") return pick(formatTime(time, hour12), true);
            // Without a day yet it stays open, so the one filled in is seen.
            pick(withTime(shownDate || (from && dateOf(from)) || dateOf(now), time), shownDate !== "");
          }}
          onNow={() => pick(formatTime(timeOf(now), hour12), true)}
          onClear={
            range
              ? range.value.from || range.value.to || text
                ? () => {
                    edit(null);
                    range.onRange({ from: "", to: "" });
                  }
                : undefined
              : current || text
                ? () => pick("", true)
                : undefined
          }
        />
      ) : null}
      {invalid && !open && !range ? <span id={messageId} role="alert" data-datetime-error="">{message}</span> : null}
    </span>
  );
});
