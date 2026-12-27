/**
 * Values are plain local strings: `YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm`.
 * They sort as text and carry no timezone. `Date` is only used in UTC here, for calendar arithmetic.
 */
export type DateTimeKind = "date" | "time" | "datetime";
export type Lang = "en" | "vi";

const SHAPE: Record<DateTimeKind, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  time: /^\d{2}:\d{2}$/,
  datetime: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
};

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

export const isDateTime = (value: string, kind: DateTimeKind) => SHAPE[kind].test(value);
export const dateOf = (value: string) => value.slice(0, 10);
export const timeOf = (value: string) => value.slice(-5);

export function makeDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? `${pad(year, 4)}-${pad(month)}-${pad(day)}` : null;
}

export const makeTime = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number): string {
  const next = utc(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Keeps the day where it can: 31 January plus one month is the last day of February. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}

/** Takes and gives a `YYYY-MM-DDTHH:mm`. */
export const addMinutes = (value: string, minutes: number) =>
  new Date(Date.parse(`${value}Z`) + minutes * 60_000).toISOString().slice(0, 16);

/** Monday is 0. */
export const weekdayOf = (date: string) => (utc(date).getUTCDay() + 6) % 7;

export function localNow(): string {
  const now = new Date();
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${makeTime(now.getHours(), now.getMinutes())}`;
}

/** `21:30`, or `09:30 PM` on a 12-hour clock. Always two digits, so each part keeps its place in the text. */
export function formatTime(time: string, hour12: boolean): string {
  if (!hour12) return time;
  const hour = Number(time.slice(0, 2));
  return `${pad(hour % 12 || 12)}${time.slice(2)} ${hour < 12 ? "AM" : "PM"}`;
}

/** The editable text: `15/03/2026 09:30`. A value in another shape is shown as it is. */
export function formatDateTime(value: string, kind: DateTimeKind, hour12 = false): string {
  if (!isDateTime(value, kind)) return value;
  if (kind === "time") return formatTime(value, hour12);
  const date = dateOf(value).split("-").reverse().join("/");
  return kind === "date" ? date : `${date} ${formatTime(timeOf(value), hour12)}`;
}

/** The read-back with the weekday, so a slip in the day is easy to see. */
export function describeDateTime(value: string, kind: DateTimeKind, lang: Lang, hour12 = false): string {
  if (kind === "time") return formatTime(value, hour12);
  const date = new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(utc(dateOf(value)));
  return kind === "date" ? date : `${date} · ${formatTime(timeOf(value), hour12)}`;
}

const minutesOf = (value: string) => Date.parse(`${value.length === 5 ? `1970-01-01T${value}` : value}Z`) / 60_000;

export const minuteOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
/** Wraps inside the day. */
export const timeAtMinute = (minute: number) => {
  const inDay = ((minute % 1440) + 1440) % 1440;
  return makeTime(Math.floor(inDay / 60), inDay % 60);
};

/** `1h 30m`, `1 giờ 30 phút`. */
export function describeLength(minutes: number, lang: Lang): string {
  const [day, hour, minute] = lang === "vi" ? [" ngày", " giờ", " phút"] : ["d", "h", "m"];
  const units: [number, string][] = [[Math.floor(minutes / 1440), day!], [Math.floor((minutes % 1440) / 60), hour!], [minutes % 60, minute!]];
  return units.filter(([n]) => n > 0).map(([n, unit]) => n + unit).join(" ");
}

/**
 * How long `from` to `to` is: `3 days`, `2h 30m`. Dates count both ends and leave out unavailable days.
 * A time at or before its start is on the next day. Empty when the end is not after the start.
 */
export function describeSpan(from: string, to: string, kind: DateTimeKind, lang: Lang, isDateDisabled?: (date: string) => boolean): string {
  if (!isDateTime(from, kind) || !isDateTime(to, kind)) return "";
  if (kind === "date") {
    let days = 0;
    // A year is enough for a readable count.
    for (let day = from, i = 0; day <= to; day = addDays(day, 1), i++) {
      if (i > 366) return "";
      if (!isDateDisabled?.(day)) days++;
    }
    return days ? (lang === "vi" ? `${days} ngày` : `${days} day${days === 1 ? "" : "s"}`) : "";
  }
  const nextDay = kind === "time" && to <= from;
  const total = minutesOf(to) - minutesOf(from) + (nextDay ? 1440 : 0);
  if (total <= 0) return "";
  const length = describeLength(total, lang);
  return nextDay ? `${length}, ${lang === "vi" ? "sang hôm sau" : "next day"}` : length;
}

/** `Mon 28 Dec – Tue 5 Jan 2027`, or the start alone. */
export function describeRange(from: string, to: string, lang: Lang): string {
  const format = (date: string, year: boolean) =>
    new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", {
      weekday: "short", day: "numeric", month: lang === "vi" ? "numeric" : "short", year: year ? "numeric" : undefined, timeZone: "UTC",
    }).format(utc(date));
  return to ? `${format(from, from.slice(0, 4) !== to.slice(0, 4))} – ${format(to, true)}` : format(from, true);
}
