import { expect, it } from "vitest";
import { parseDateTime } from "./parse";
import { formatDateTime, type DateTimeKind } from "./value";

// Saturday
const now = "2026-12-26T14:05";
const read = (text: string, kind: DateTimeKind, current?: string) => {
  const parsed = parseDateTime(text, kind, { now, current });
  return parsed.ok ? parsed.value : parsed.problem;
};

// Incident: the field saves a different day or hour from the one the person typed.
it.each<[DateTimeKind, string, string]>([
  ["datetime", "15/03/2026 09:30", "2026-03-15T09:30"],
  ["datetime", "15/03/202609:30", "2026-03-15T09:30"],
  ["datetime", "150320260930", "2026-03-15T09:30"],
  ["datetime", "15/3 9h30", "2026-03-15T09:30"],
  ["datetime", "9h 15/3", "2026-03-15T09:00"],
  ["datetime", "2026-03-15T09:30", "2026-03-15T09:30"],
  ["datetime", "2026-03-15T09:30:00", "2026-03-15T09:30"],
  ["datetime", "Mai 8h tối", "2026-12-27T20:00"],
  ["datetime", "thứ 6 tuần sau 3pm", "2027-01-01T15:00"],
  ["datetime", "Sunday 15 March 2026 · 09:30", "2026-03-15T09:30"],
  ["datetime", "tomorrow at 3pm", "2026-12-27T15:00"],
  ["datetime", "3pm on friday", "2027-01-01T15:00"],
  ["datetime", "tomorrow noon", "2026-12-27T12:00"],
  ["datetime", "tonight 8pm", "2026-12-26T20:00"],
  ["datetime", "tomorrow evening 8:00", "2026-12-27T20:00"],
  ["datetime", "March 15 at 9am", "2026-03-15T09:00"],
  ["datetime", "in 2 hours", "2026-12-26T16:05"],
  ["datetime", "10 tiếng nữa", "2026-12-27T00:05"],
  ["datetime", "1 tiếng rưỡi nữa", "2026-12-26T15:35"],
  ["datetime", "in 3 days 9am", "2026-12-29T09:00"],
  ["datetime", "sáng mai 9h", "2026-12-27T09:00"],
  ["datetime", "8h tối mai", "2026-12-27T20:00"],
  ["datetime", "chiều thứ hai 3h", "2026-12-28T15:00"],
  ["datetime", "9h ngày 15/3", "2026-03-15T09:00"],
  ["datetime", "15/3 lúc 9h", "2026-03-15T09:00"],
  ["datetime", "8h thứ 6 tới", "2027-01-01T08:00"],
  ["time", "in 30 minutes", "14:35"],
  ["time", "tối 8h", "20:00"],
  ["date", "next week", "2027-01-02"],
  ["date", "next month", "2027-01-26"],
  ["date", "tháng tới", "2027-01-26"],
  ["date", "3 days ago", "2026-12-23"],
  ["date", "3 ngày nữa", "2026-12-29"],
  ["date", "2 tuần trước", "2026-12-12"],
  ["date", "thứ sáu tuần sau", "2027-01-01"],
  ["date", "15/3", "2026-03-15"],
  ["date", "150326", "2026-03-15"],
  ["date", "2026-03-15", "2026-03-15"],
  ["date", "Mar 15, 2026", "2026-03-15"],
  ["date", "15 tháng 3", "2026-03-15"],
  ["date", "hôm nay", "2026-12-26"],
  ["date", "+1w", "2027-01-02"],
  ["date", "cn", "2026-12-27"],
  ["time", "930", "09:30"],
  ["time", "9 giờ rưỡi", "09:30"],
  ["time", "12am", "00:00"],
  ["time", "12h trưa", "12:00"],
])("reads %s %j as %s", (kind, text, expected) => {
  expect(read(text, kind)).toBe(expected);
});

// Incident: a mistake is turned into a plausible wrong value instead of being shown to the person.
it.each<[DateTimeKind, string, string]>([
  ["date", "31/02/2026", "no-such-date"],
  ["date", "3/15/2026", "no-such-date"],
  ["date", "Mon 15 Mar 2026", "no-such-date"],
  ["date", "15/03/20260", "unreadable"],
  ["datetime", "15/3 2026", "need-time"],
  ["datetime", "2026-03-15T09:30Z", "has-zone"],
  ["datetime", "2026-03-15T09:30+07:00", "has-zone"],
  ["datetime", "15/3 25:00", "no-such-time"],
  ["time", "3h tối", "no-such-time"],
  ["datetime", "tonight 3am", "no-such-time"],
  ["datetime", "chiều mai 3am", "no-such-time"],
  ["datetime", "thu 6 toi 8h", "unreadable"],
  ["datetime", "8h tới thứ 6", "unreadable"],
  ["datetime", "tomorrow at 3", "unreadable"],
  ["datetime", "next friday", "need-time"],
  ["date", "15 tháng trước", "unreadable"],
  ["date", "in 3m", "unreadable"],
  ["date", "in 2 hours", "unreadable"],
  ["date", "in 999 years", "no-such-date"],
])("refuses %s %j as %s", (kind, text, problem) => {
  expect(read(text, kind)).toBe(problem);
});

// Incident: midweek, `next friday` and `this friday` are saved as the same day, or a week off.
it.each([
  ["friday", "2026-12-25"],
  ["this friday", "2026-12-25"],
  ["next friday", "2027-01-01"],
  ["friday next week", "2027-01-01"],
  ["thứ 6 tới", "2026-12-25"],
  ["thứ 4 tới", "2026-12-30"],
])("from a Wednesday, reads %j as %s", (text, expected) => {
  expect(parseDateTime(text, "date", { now: "2026-12-23T10:00" })).toEqual({ ok: true, value: expected });
});

// Incident: changing one half of a datetime resets the other half.
it("keeps the half that was not typed", () => {
  expect(read("16/3", "datetime", "2026-03-15T09:30")).toBe("2026-03-16T09:30");
  expect(read("10h", "datetime", "2026-03-15T09:30")).toBe("2026-03-15T10:00");
});

// Incident: on a 12-hour clock, opening and saving a field moves the time by twelve hours.
it("reads back every hour it shows on a 12-hour clock", () => {
  for (let hour = 0; hour < 24; hour++) {
    const value = `2026-03-15T${String(hour).padStart(2, "0")}:30`;
    expect(read(formatDateTime(value, "datetime", true), "datetime")).toBe(value);
  }
  expect(formatDateTime("00:30", "time", true)).toBe("12:30 AM");
  expect(formatDateTime("12:30", "time", true)).toBe("12:30 PM");
});
