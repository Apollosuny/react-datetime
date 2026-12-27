# Changelog

All notable changes to this project will be documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

## [0.1.0] - 2026-12-27

First release.

### Added
- `DateTimeField` for a date, a time or both, typed or picked. `from` makes it the end of a range and shows the length.
- `DateRangeField`: two typed dates in one frame with one calendar, presets and a longest length.
- Typed text can be a date in many forms, a weekday (`next friday`, `thứ 6 tới`), a length from now (`in 2 hours`, `3 ngày nữa`) or a part of the day (`tonight 8pm`, `sáng mai 9h`). What could mean two things is refused.
- `parseDateTime`, `formatDateTime` and `describeDateTime`.
- English and Vietnamese, 24-hour and 12-hour clocks.
- `style.css`, which follows shadcn and reads the app's tokens.
- React 18 and 19.
