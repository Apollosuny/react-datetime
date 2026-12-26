import { useCallback, useId, useRef, useState } from "react";
import { BaseField } from "./datetime-field";
import { CalendarIcon } from "./icons";
import { addDays, describeSpan, isDateTime, type Lang } from "./value";

/** Both ends are included. An empty end is not chosen yet. */
export type DateRange = { from: string; to: string };
export type DateRangePreset = DateRange & { label: string };

export type DateRangeFieldProps = {
  /** `YYYY-MM-DD` on both sides, or empty. */
  value: DateRange;
  /** Called for each end as it is chosen, so `to` is empty after a new start. */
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
  en: { from: "Start date", to: "End date", toggle: "Open or close the calendar" },
  vi: { from: "Từ ngày", to: "Đến ngày", toggle: "Mở hoặc đóng lịch" },
};

type Side = "from" | "to";

/** Two typed dates in one frame and one calendar: the first click is the start, the second the end. */
export function DateRangeField({
  value, onChange, min, max, maxDays, isDateDisabled, presets, now, lang = "en", nameFrom, nameTo, required, disabled, className, ...aria
}: DateRangeFieldProps) {
  const { from, to } = value;
  const frame = useRef<HTMLSpanElement>(null);
  const inputs = { from: useRef<HTMLInputElement>(null), to: useRef<HTMLInputElement>(null) };
  /** Month on screen when the start was picked, so the calendar stays put for the end. */
  const keepMonth = useRef<string | null>(null);
  const errorId = useId();
  const [open, setOpen] = useState<Side | null>(null);
  const [errors, setErrors] = useState({ from: "", to: "" });
  const reportFrom = useCallback((message: string) => setErrors((all) => (all.from === message ? all : { ...all, from: message })), []);
  const reportTo = useCallback((message: string) => setErrors((all) => (all.to === message ? all : { ...all, to: message })), []);

  const lastDay = (start: string) => {
    const longest = maxDays && start ? addDays(start, maxDays - 1) : "";
    return longest && (!max || longest < max) ? longest : max;
  };
  /** An end that no longer fits the new start is dropped. */
  const startAt = (day: string) => {
    const last = lastDay(day);
    onChange({ from: day, to: day && to && (to < day || (last && to > last)) ? "" : to });
  };
  const goTo = (side: Side) => {
    setOpen(side);
    inputs[side].current?.focus();
    inputs[side].current?.select();
  };

  const field = (side: Side) => (
    <BaseField
      ref={inputs[side]}
      kind="date"
      lang={lang}
      now={now}
      value={value[side]}
      onChange={side === "from" ? startAt : (day) => onChange({ from, to: day })}
      min={side === "to" && from ? from : min}
      max={side === "to" ? lastDay(from) : max}
      isDateDisabled={isDateDisabled}
      name={side === "from" ? nameFrom : nameTo}
      required={required}
      disabled={disabled}
      aria-label={TEXT[lang][side]}
      range={{
        side,
        value,
        min,
        frame,
        errorId,
        keepMonth,
        presets,
        open: open === side,
        setOpen: (next) => setOpen((now) => (next ? side : now === side ? null : now)),
        onError: side === "from" ? reportFrom : reportTo,
        onEnter: () => (side === "from" ? goTo("to") : setOpen(null)),
        onPick: (day, month) => {
          // The first click is always the start, also when it lands before the current one.
          if (side === "from" || !from || day < from) {
            if (side === "from") {
              keepMonth.current = month;
              startAt(day);
            } else onChange({ from: day, to: "" });
            goTo("to");
          } else {
            onChange({ from, to: day });
            setOpen(null);
          }
        },
        onRange: (next) => {
          onChange(next);
          setOpen(null);
        },
      }}
    />
  );

  const error = open ? "" : errors.from || errors.to;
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
          for (const side of ["from", "to"] as const) if (inputs[side].current) inputs[side].current.inputMode = event.pointerType === "touch" ? "none" : "text";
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
          onClick={() => (open ? setOpen(null) : goTo(from && !to ? "to" : "from"))}
        >
          <CalendarIcon />
        </button>
      </span>
      {error ? <span id={errorId} role="alert" data-datetime-error="">{error}</span> : null}
    </span>
  );
}
