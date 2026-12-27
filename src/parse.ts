import { addDays, addMinutes, addMonths, dateOf, makeDate, makeTime, timeOf, weekdayOf, type DateTimeKind } from "./value";

export type DateTimeProblem = "empty" | "unreadable" | "no-such-date" | "no-such-time" | "need-time" | "has-zone";
export type Parsed = { ok: true; value: string } | { ok: false; problem: DateTimeProblem };

type Part = { value: string } | { problem: DateTimeProblem };

const UNREADABLE: Part = { problem: "unreadable" };
const MONTHS = "january february march april may june july august september october november december".split(" ");
const WEEKDAYS = "monday tuesday wednesday thursday friday saturday sunday".split(" ");
const RELATIVE: Record<string, number> = {
  "hom nay": 0, nay: 0, today: 0,
  mai: 1, "ngay mai": 1, tomorrow: 1, tmr: 1, tmrw: 1,
  kia: 2, "ngay kia": 2, mot: 2, "ngay mot": 2, "day after tomorrow": 2, "the day after tomorrow": 2,
  "hom qua": -1, qua: -1, yesterday: -1,
};

const VI_WEEKDAYS = "hai ba tu nam sau bay".split(" ");

type Unit = "minute" | "hour" | "day" | "week" | "month" | "year";
/** No `m`: it would be minutes to some people, and `+3m` is already months. */
const UNITS: Record<string, Unit> = {
  minute: "minute", minutes: "minute", min: "minute", mins: "minute", phut: "minute",
  hour: "hour", hours: "hour", hr: "hour", hrs: "hour", h: "hour", tieng: "hour", gio: "hour",
  day: "day", days: "day", d: "day", ngay: "day", hom: "day",
  week: "week", weeks: "week", w: "week", tuan: "week",
  month: "month", months: "month", thang: "month",
  year: "year", years: "year", nam: "year",
};

/**
 * Lower case, no Vietnamese marks, single spaces, so `Hôm  nay` and `hom nay` read the same.
 * `tới` (coming) becomes `coming` first, because without its marks it is also `tối` (evening).
 */
const fold = (text: string) =>
  text.normalize("NFC").toLowerCase().replace(/(?<!\p{L})tới(?!\p{L})/gu, "coming").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[,·\s]+/g, " ").trim();

/** Index of a full or shortened English name (three letters or more), or -1. */
const nameIndex = (names: string[], word: string) =>
  word.length < 3 ? -1 : names.findIndex((name) => name.startsWith(word));

/** A part of the day must agree with the hour: `8h tối` is 20:00, `3h tối` is refused instead of guessed. */
function hourInPart(hour: number, part: string | undefined): number | null {
  switch (part) {
    case undefined: return hour;
    case "am": return hour >= 1 && hour <= 12 ? hour % 12 : null;
    case "pm": return hour >= 1 && hour <= 12 ? (hour % 12) + 12 : null;
    case "sang": return hour <= 11 ? hour : null;
    case "trua": return hour >= 10 && hour <= 13 ? hour : hour >= 1 && hour <= 2 ? hour + 12 : null;
    case "chieu": return hour >= 12 && hour <= 18 ? hour : hour >= 1 && hour <= 6 ? hour + 12 : null;
    case "toi": return hour >= 17 && hour <= 23 ? hour : hour >= 5 && hour <= 11 ? hour + 12 : null;
    default: return null;
  }
}

function toTime(hour: string, minute: string | undefined, part?: string): Part {
  const h = hourInPart(Number(hour), part);
  const m = minute === "ruoi" ? 30 : Number(minute ?? 0);
  return h === null || h > 23 || m > 59 ? { problem: "no-such-time" } : { value: makeTime(h, m) };
}

const PART = "(?:\\s*(am|pm|sang|trua|chieu|toi))?";
const AT = "(?:^|\\s)(?:(?:at|@|vao luc|luc|vao)\\s*)?";
const TIMES = [
  new RegExp(`${AT}(\\d{1,2}):(\\d{2})(?::\\d{2}(?:\\.\\d+)?)?${PART}(?=\\s|$)`),
  new RegExp(`${AT}(\\d{1,2})(?:h|g)(\\d{2}|\\s*ruoi)?${PART}(?=\\s|$)`),
  new RegExp(`${AT}(\\d{1,2})\\s*gio(?:\\s*(\\d{2}|ruoi))?${PART}(?=\\s|$)`),
  new RegExp(`${AT}(\\d{1,2})()\\s*(am|pm)(?=\\s|$)`),
];

/** Digits alone are a time only after a complete date, or `15/3 2026` would become 20:26. */
const TIME_AFTER_DATE = new RegExp(
  `^(\\d{8}|\\d{1,2}[/. -]\\d{1,2}[/. -](?:\\d{4}|\\d{2})|\\d{4}[/. -]\\d{1,2}[/. -]\\d{1,2}|${Object.keys(RELATIVE).join("|")}) ?(\\d{1,2})(\\d{2})$`,
);

const NOON = new RegExp(`${AT}noon(?=\\s|$)`);

function takeClock(text: string): { time: Part | null; rest: string; exact?: boolean } {
  for (const pattern of TIMES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const rest = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`.trim();
    return { time: toTime(match[1]!, match[2]?.trim() || undefined, match[3]), rest, exact: match[3] !== undefined };
  }
  if (NOON.test(text)) return { time: { value: "12:00" }, rest: text.replace(NOON, " ").trim(), exact: true };
  const tail = TIME_AFTER_DATE.exec(text);
  return tail ? { time: toTime(tail[2]!, tail[3]), rest: tail[1]! } : { time: null, rest: text };
}

const DAY_PARTS: Record<string, string> = {
  sang: "sang", trua: "trua", chieu: "chieu", toi: "toi",
  morning: "sang", afternoon: "chieu", evening: "toi", night: "toi",
};

/** A part of the day beside the date: `sáng mai 9h`, `tomorrow evening 8:00`, `tonight 8pm`. */
function takeTime(text: string): { time: Part | null; rest: string } {
  const { time, rest, exact } = takeClock(text);
  if (!time || "problem" in time) return { time, rest };
  // `thu 6 toi` is left alone: without marks it is Friday evening or the coming Friday.
  const beside =
    /^(?<part>sang|trua|chieu|toi)(?: (?<date>.+))?$/.exec(rest) ??
    /^(?:(?<date>.+) )?(?<part>morning|afternoon|evening|night)$/.exec(rest.replace(/^tonight$/, "today night"));
  if (!beside) return { time, rest };
  const { part, date = "" } = beside.groups!;
  const typed = Number(time.value.slice(0, 2));
  const hour = hourInPart(typed, DAY_PARTS[part!]);
  // `tonight 3am` contradicts itself.
  if (hour === null || (exact && hour !== typed)) return { time: { problem: "no-such-time" }, rest };
  return { time: { value: makeTime(hour, Number(time.value.slice(3))) }, rest: date === "this" ? "today" : date };
}

/** `in 3 days`, `2 hours ago`, `3 ngày nữa`. `15 tháng trước` is refused: it is also the 15th of last month. */
function parseShift(text: string): { count: number; unit: Unit } | null {
  const match = /^(in )?(\d{1,3}|an?) ?([a-z]+)( ruoi)?(?: (from now|ago|nua|truoc))?$/.exec(text);
  if (!match || !Object.hasOwn(UNITS, match[3]!) || !match[1] === !match[5]) return null;
  const unit = UNITS[match[3]!]!;
  if ((match[4] && unit !== "hour") || (match[5] === "truoc" && (unit === "month" || unit === "year"))) return null;
  const count = (/^a/.test(match[2]!) ? 1 : Number(match[2])) + (match[4] ? 0.5 : 0);
  return { count: match[5] === "ago" || match[5] === "truoc" ? -count : count, unit };
}

/** Hours and minutes count from this minute, so they give a whole datetime. */
function parseMoment(text: string, now: string): string | null {
  const shift = parseShift(text);
  if (shift?.unit !== "hour" && shift?.unit !== "minute") return null;
  return addMinutes(now, shift.count * (shift.unit === "hour" ? 60 : 1));
}

function shiftDate(today: string, count: number, unit: Unit): Part {
  switch (unit) {
    case "day": return { value: addDays(today, count) };
    case "week": return { value: addDays(today, count * 7) };
    case "month": return { value: addMonths(today, count) };
    case "year": {
      const year = Number(today.slice(0, 4)) + count;
      return year < 1900 || year > 2199 ? { problem: "no-such-date" } : { value: addMonths(today, count * 12) };
    }
    default: return UNREADABLE;
  }
}

function parseTime(text: string): Part {
  const digits = /^(\d{1,2})(\d{2})?$/.exec(text);
  if (digits) return toTime(digits[1]!, digits[2]);
  const { time, rest } = takeTime(text);
  return time && rest === "" ? time : UNREADABLE;
}

function toDate(year: string | undefined, month: number, day: string, today: string): Part {
  const y = !year ? Number(today.slice(0, 4)) : year.length === 2 ? 2000 + Number(year) : Number(year);
  if (y < 1900 || y > 2199) return { problem: "no-such-date" };
  const value = makeDate(y, month, Number(day));
  return value ? { value } : { problem: "no-such-date" };
}

/** `next friday` is the one in next week, as in `thứ 6 tuần sau`. `thứ 6 tới` is the first one after today. */
function parseWeekday(text: string, today: string): Part | null {
  const match =
    /^(?:(next|this) )?(?:(cn|chu nhat)|(?:t|thu) ?([2-7])|thu (hai|ba|tu|nam|sau|bay)|([a-z]{3,}))(?: (tuan sau|tuan coming|tuan toi|next week|tuan nay|this week|coming|nay))?$/.exec(text);
  if (!match || (match[1] && match[6])) return null;
  const [, before, sunday, digit, vietnamese, english, after] = match;
  const index = sunday ? 6 : digit ? Number(digit) - 2 : vietnamese ? VI_WEEKDAYS.indexOf(vietnamese) : nameIndex(WEEKDAYS, english!);
  if (index < 0) return null;
  const monday = addDays(today, -weekdayOf(today));
  if (after === "tuan nay" || after === "this week") return { value: addDays(monday, index) };
  if (before === "next" || after?.includes(" ")) return { value: addDays(monday, index + 7) };
  const ahead = (index - weekdayOf(today) + 7) % 7;
  return { value: addDays(today, after === "coming" ? ahead || 7 : ahead) };
}

function parseDate(input: string, today: string): Part {
  let m: RegExpExecArray | null;
  let text = input.replace(/^(?:on|vao) /, "");
  if (Object.hasOwn(RELATIVE, text)) return { value: addDays(today, RELATIVE[text]!) };
  text = text.replace(/^ngay (?=\d)/, "");
  const shift = parseShift(text);
  if (shift) return shiftDate(today, shift.count, shift.unit);
  if ((m = /^(?:next (week|month|year)|(tuan|thang|nam) (?:sau|coming|toi))$/.exec(text))) return shiftDate(today, 1, UNITS[m[1] ?? m[2]!]!);
  if ((m = /^([+-])(\d{1,3})([dwm])?$/.exec(text))) {
    const n = Number(m[1] + m[2]!);
    return { value: m[3] === "m" ? addMonths(today, n) : addDays(today, m[3] === "w" ? n * 7 : n) };
  }
  if ((m = /^(\d{4})[/. -](\d{1,2})[/. -](\d{1,2})$/.exec(text))) return toDate(m[1], Number(m[2]), m[3]!, today);
  if ((m = /^(\d{1,2})[/. -](\d{1,2})(?:[/. -](\d{4}|\d{2}))?$/.exec(text))) return toDate(m[3], Number(m[2]), m[1]!, today);
  if ((m = /^(\d{2})(\d{2})(\d{4}|\d{2})?$/.exec(text))) return toDate(m[3], Number(m[2]), m[1]!, today);
  if ((m = /^(\d{1,2})$/.exec(text))) return toDate(undefined, Number(today.slice(5, 7)), m[1]!, today);
  if ((m = /^(\d{1,2}) ?(?:thang|thg) ?(\d{1,2})(?: (?:nam )?(\d{4}))?$/.exec(text))) return toDate(m[3], Number(m[2]), m[1]!, today);

  const weekday = parseWeekday(text, today);
  if (weekday) return weekday;

  // `Sun 15 Mar 2026`: the weekday has to match, otherwise one of the two is a mistake.
  const named = /^([a-z]{3,}) (\d.*|[a-z]{3,} \d.*)$/.exec(text);
  const namedDay = named ? nameIndex(WEEKDAYS, named[1]!) : -1;
  if (named && namedDay >= 0) {
    const date = parseDate(named[2]!, today);
    return "value" in date && weekdayOf(date.value) !== namedDay ? { problem: "no-such-date" } : date;
  }
  const english =
    /^(?<day>\d{1,2})(?:st|nd|rd|th)? ?(?<month>[a-z]{3,})\.?(?: (?<year>\d{4}))?$/.exec(text) ??
    /^(?<month>[a-z]{3,})\.? (?<day>\d{1,2})(?:st|nd|rd|th)?(?: (?<year>\d{4}))?$/.exec(text);
  const month = english ? nameIndex(MONTHS, english.groups!.month!) : -1;
  return english && month >= 0 ? toDate(english.groups!.year, month + 1, english.groups!.day!, today) : UNREADABLE;
}

/**
 * Reads what a person typed or pasted, day before month.
 *
 * `now` is the local `YYYY-MM-DDTHH:mm` that relative words count from. `current` fills the half
 * that was left out of a datetime: a new date keeps its time, and a new time keeps its date.
 */
export function parseDateTime(input: string, kind: DateTimeKind, { now, current = "" }: { now: string; current?: string }): Parsed {
  const text = fold(input)
    .replace(/^(\d{4}-\d{1,2}-\d{1,2})t(?=\d)/, "$1 ")
    .replace(/^(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})(?=\d)/, "$1 ");
  const fail = (problem: DateTimeProblem): Parsed => ({ ok: false, problem });
  if (text === "") return fail("empty");
  // Dropping an offset would silently move the moment that was pasted.
  if (/^\d{4}-\d{1,2}-\d{1,2} \d.*(?:z|[+-]\d{2}:?\d{2})$/.test(text)) return fail("has-zone");

  const today = dateOf(now);
  const moment = kind === "date" ? null : parseMoment(text, now);
  if (moment) return { ok: true, value: kind === "time" ? timeOf(moment) : moment };
  if (kind !== "datetime") {
    const part = kind === "time" ? parseTime(text) : parseDate(text, today);
    return "value" in part ? { ok: true, value: part.value } : fail(part.problem);
  }

  const { time, rest } = takeTime(text);
  if (time && "problem" in time) return fail(time.problem);
  const date = rest === "" ? { value: current ? dateOf(current) : today } : parseDate(rest, today);
  if ("problem" in date) return fail(date.problem);
  const clock = time?.value ?? (current ? timeOf(current) : null);
  return clock ? { ok: true, value: `${date.value}T${clock}` } : fail("need-time");
}

/** The value if a refused date only has its month first, as in `12/31/2025`. For a hint, never to save. */
export function dayFirst(input: string, kind: DateTimeKind, options: { now: string; current?: string }): string | null {
  const swapped = input.trim().replace(/^(\d{1,2})([/. -])(\d{1,2})(?!\d)/, "$3$2$1");
  const read = parseDateTime(swapped, kind, options);
  return kind !== "time" && read.ok ? read.value : null;
}
