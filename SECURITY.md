# Security Policy

## Reporting a vulnerability

Please do not open public GitHub issues for suspected security vulnerabilities.

Instead, report security issues privately through GitHub Security Advisories for this repository:

- <https://github.com/ashpb07/stim-portfolio-2/security/advisories/new>

When reporting, include:

- The affected route, component, or server action
- Steps or a minimal proof-of-concept to reproduce the issue
- Any relevant browser or server impact without including real user data or credentials

We aim to acknowledge new reports promptly and address verified issues before any public disclosure.

## Supported deployment posture

Only deployments running from `feat/fullstack` (or `main` once merged) on Node.js `22.x` with current production dependencies are supported. For credential rotation, database isolation, and environment separation procedures, see [docs/DEPLOY.md](docs/DEPLOY.md).
