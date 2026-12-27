# Changelog

All notable changes to this project will be documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- React 18 support.
- Reads `at`, `on`, `lúc` and `vào` between a date and a time: `tomorrow at 3pm`, `15/3 lúc 9h`.
- Reads `next friday`, `next week`, `next month`, `thứ 6 tới`, `tháng tới`, and Vietnamese weekdays in words: `thứ hai`.
- Reads lengths from now: `in 3 days`, `3 days ago`, `in 2 hours`, `3 ngày nữa`, `2 tiếng nữa`.
- Reads the part of the day beside the date: `sáng mai 9h`, `tomorrow evening 8:00`, `tonight 8pm`, `tomorrow noon`.

### Changed
- The hint in an empty panel shows that words can be typed: `Type tomorrow 3pm, or pick`.

## [0.1.0] - 2026-12-26

First release.

### Added
- `DateTimeField` for a date, a time or both, typed or picked. `from` makes it the end of a range and shows the length.
- `DateRangeField`: two typed dates in one frame with one calendar, presets and a longest length.
- `parseDateTime`, `formatDateTime` and `describeDateTime`.
- English and Vietnamese, 24-hour and 12-hour clocks.
- `style.css`, which follows shadcn and reads the app's tokens.
