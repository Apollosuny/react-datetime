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
])("refuses %s %j as %s", (kind, text, problem) => {
  expect(read(text, kind)).toBe(problem);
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
