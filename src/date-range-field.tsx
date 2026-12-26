import { useCallback, useId, useRef, useState } from "react";
import { BaseField, type PointerMode } from "./datetime-field";
import { CalendarIcon } from "./icons";
import { addDays, describeSpan, isDateTime, type Lang } from "./value";

/** Both ends are included. An empty end is not chosen yet. */
export type DateRange = { from: string; to: string };
export type DateRangePreset = DateRange & { label: string };

export type DateRangeFieldProps = {
  /** `YYYY-MM-DD` on both sides, or empty. */
  value: DateRange;
  /** Called once per edit, with both ends, or with both empty when cleared. */
  onChange: (value: DateRange) => void;
  min?: string;
  max?: string;
  /** Longest range, counting both ends and every day between them. */
  maxDays?: number;
  isDateDisabled?: (date: string) => boolean;
  /** Ranges offered beside the calendar, such as the last 7 days. */
  presets?: DateRangePreset[];
  now?: string;
  lang?: Lang;
  nameFrom?: string;
  nameTo?: string;
  required?: boolean;
  disabled?: boolean;
  /** Styles the frame around both dates, in place of the default look. */
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

const TEXT = {
  en: { from: "Start date", to: "End date", toggle: "Open or close the calendar", missing: { from: "Add the first day.", to: "Add the last day." } },
  vi: { from: "Từ ngày", to: "Đến ngày", toggle: "Mở hoặc đóng lịch", missing: { from: "Chọn thêm ngày đầu.", to: "Chọn thêm ngày cuối." } },
};

type Side = "from" | "to";
type Pending = { base: string; range: DateRange };

/** Two typed dates in one frame and one calendar: the first click is the start, the second the end. */
export function DateRangeField({
  value, onChange, min, max, maxDays, isDateDisabled, presets, now, lang = "en", nameFrom, nameTo, required, disabled, className, ...aria
}: DateRangeFieldProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const inputs = { from: useRef<HTMLInputElement>(null), to: useRef<HTMLInputElement>(null) };
  /** Month on screen when the start was picked, so the calendar stays put for the end. */
  const keepMonth = useRef<string | null>(null);
  const showCalendar = useRef<(() => void) | null>(null);
  const errorId = useId();
  const [open, setOpen] = useState<Side | null>(null);
  const [inside, setInside] = useState(false);
  const [mode, setModeState] = useState<PointerMode>("mouse");
  const [errors, setErrors] = useState({ from: "", to: "" });
  const reportFrom = useCallback((message: string) => setErrors((all) => (all.from === message ? all : { ...all, from: message })), []);
  const reportTo = useCallback((message: string) => setErrors((all) => (all.to === message ? all : { ...all, to: message })), []);

  /**
   * The range being edited. It reaches `onChange` once, when both ends are settled: a new start beside
   * the old end is a range nobody asked for. The ref is for leaving, which follows a change in the same event.
   */
  const base = `${value.from}/${value.to}`;
  const [, setPendingState] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  /** Ends holding text that was refused. */
  const refused = useRef({ from: false, to: false });
  /** Counts up to make both inputs drop their text. */
  const [reset, setReset] = useState(0);
  // A new value from outside replaces what was being edited.
  const getPending = () => (pendingRef.current?.base === base ? pendingRef.current.range : null);
  const setPending = (range: DateRange | null) => {
    pendingRef.current = range && { base, range };
    setPendingState(pendingRef.current);
  };
  const dropText = () => {
    refused.current = { from: false, to: false };
    setReset((count) => count + 1);
  };

  const pending = getPending();
  const { from, to } = pending ?? value;
  const missing: Side | null = pending && !from !== !to ? (from ? "to" : "from") : null;

  const lastDay = (start: string) => {
    const longest = maxDays && start ? addDays(start, maxDays - 1) : "";
    return longest && (!max || longest < max) ? longest : max;
  };
  /** A typed start keeps the end if it still fits. */
  const startAt = (day: string) => {
    const last = lastDay(day);
    setPending({ from: day, to: day && to && (to < day || (last && to > last)) ? "" : to });
  };
  const save = (range: DateRange) => {
    setPending(null);
    if (range.from !== value.from || range.to !== value.to) onChange(range);
  };
  const goTo = (side: Side) => {
    setOpen(side);
    inputs[side].current?.focus();
    inputs[side].current?.select();
  };
  /** Saves when both ends are there, or both are cleared. */
  const settle = () => {
    const range = getPending();
    if (range && !range.from === !range.to && !refused.current.from && !refused.current.to) save(range);
  };
  const setMode = (next: PointerMode) => {
    setModeState(next);
    for (const input of [inputs.from.current, inputs.to.current]) if (input) input.inputMode = next === "calendar" ? "none" : "text";
  };

  const field = (side: Side) => (
    <BaseField
      ref={inputs[side]}
      kind="date"
      lang={lang}
      now={now}
      value={side === "from" ? from : to}
      onChange={(day) => {
        if (side === "from") startAt(day);
        else setPending({ from, to: day });
        // Only refused text that became valid lands here from outside the field.
        if (!inside) settle();
      }}
      min={side === "to" && from ? from : min}
      max={side === "to" ? lastDay(from) : max}
      isDateDisabled={isDateDisabled}
      name={side === "from" ? nameFrom : nameTo}
      required={required}
      disabled={disabled}
      aria-label={TEXT[lang][side]}
      range={{
        side,
        value: { from, to },
        min,
        frame,
        errorId,
        keepMonth,
        presets,
        reset,
        showCalendar,
        editing: pending !== null,
        missing: missing === side ? TEXT[lang].missing[side] : "",
        showMissing: !inside,
        mode,
        setMode,
        open: open === side,
        setOpen: (next) => setOpen((now) => (next ? side : now === side ? null : now)),
        onError: side === "from" ? reportFrom : reportTo,
        onRefused: (is) => {
          refused.current[side] = is;
        },
        onEnter: () => {
          const now = getPending() ?? value;
          if (side === "from" && now.from) return goTo("to");
          if (side === "to" && now.to && !now.from) return goTo("from");
          if (now.from && !now.to) return;
          settle();
          setOpen(null);
        },
        onEscape: () => {
          setPending(null);
          dropText();
        },
        onEnterField: () => setInside(true),
        onLeaveField: (target) => {
          if (target instanceof Node && frame.current?.contains(target)) return;
          setInside(false);
          if (mode === "keyboard") setMode("calendar");
          settle();
        },
        onPick: (day, month) => {
          dropText();
          // The first click is always the start, also when it lands before the current one.
          if (side === "from" || !from || day < from) {
            if (side === "from") keepMonth.current = month;
            setPending({ from: day, to: "" });
            goTo("to");
          } else {
            save({ from, to: day });
            setOpen(null);
          }
        },
        onRange: (next) => {
          dropText();
          save(next);
          setOpen(null);
        },
      }}
    />
  );

  const error = open ? "" : errors.from || errors.to || (missing && !inside ? TEXT[lang].missing[missing] : "");
  const complete = isDateTime(from, "date") && isDateTime(to, "date") && from <= to;
  const length = complete ? describeSpan(from, to, "date", lang, isDateDisabled) : "";
  return (
    <span data-datetime-field="" data-kind="range">
      <span
        ref={frame}
        role="group"
        {...aria}
        data-datetime-frame={className ? undefined : ""}
        data-datetime-range=""
        data-invalid={error ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        className={className}
        onPointerDown={(event) => {
          setMode(event.pointerType !== "touch" ? "mouse" : mode === "keyboard" ? mode : "calendar");
        }}
      >
        {field("from")}
        <span aria-hidden="true">–</span>
        {field("to")}
        {length ? (
          // Keeps its room while the panel shows the length, so the dates do not shift.
          <span
            data-datetime-length=""
            style={{ visibility: open || error ? "hidden" : undefined }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => !disabled && goTo("to")}
          >
            <span>{length}</span>
          </span>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          data-datetime-toggle=""
          aria-label={TEXT[lang].toggle}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (mode === "keyboard" && open) return showCalendar.current?.();
            if (open) setOpen(null);
            else goTo(from && !to ? "to" : "from");
          }}
        >
          <CalendarIcon />
        </button>
      </span>
      {error ? <span id={errorId} role="alert" data-datetime-error="">{error}</span> : null}
    </span>
  );
}
