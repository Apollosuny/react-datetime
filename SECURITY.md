# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| Latest minor | Yes |
| Older minors | Bug fixes only for 6 months after the next minor release |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Preferred: use GitHub's [private vulnerability reporting](https://github.com/apollosuny/react-datetime/security/advisories/new).

Alternatively, report by email to **baotrung06092003@gmail.com** with the subject line:

```
[react-datetime] Security vulnerability report
```

Include:
- A description of the vulnerability and its potential impact
- Steps to reproduce or a proof-of-concept
- Affected versions

You will receive a response within **72 hours**. Once the issue is confirmed, a fix will be released as a patch version and the vulnerability will be disclosed publicly after the fix is available.

## Scope

This package is a set of React components with no runtime dependencies, no network requests, and no persistence layer. The attack surface is limited to:

- Typed or pasted text — parsed with regular expressions into a date string and rendered as text, never as HTML
- Supply chain attacks via compromised dependencies — mitigated by lockfile integrity checks and weekly automated audits (see [security workflow](.github/workflows/security.yml))

`min`, `max`, `maxDays` and `isDateDisabled` guide the person filling in the form. They are not a security control: validate dates again on the server.
