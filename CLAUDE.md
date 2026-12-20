# fitdays-api

Unofficial TypeScript SDK for the FitDays 2.0 / Icomon smart-scale cloud
API (login, weigh-ins with body composition, heights, profiles, devices).
Published to npm as `fitdays-api`. Public repo, MIT-licensed.

For code style, naming, typing, commit and release conventions, **read
`CODE_STYLE.md` first** — this file only covers orientation: what the
project is, how it's laid out, and how to build/test/lint it.

## What it does

`FitDaysClient` talks to the FitDays 2.0 backend (`{us,eu,cn}-api.fitdays.com`):
JSON over POST, `X-Wl-*` headers identifying the app, `X-Access-Token` after
login, no request signing. Lists are paged (`where` / `orderBy` / `page`
body); weigh-ins carry body composition only when asked for with `fields`.

Version 1.x (up to tag `v1.1.0`) wrapped the **legacy** API
(`online*.fitdays.cn`, signed query strings, `syncFromServer`). Accounts move
off it when the user updates the phone app to FitDays 2.0, after which the
legacy API answers `11052` or, on the US server, keeps returning data frozen
at the migration date. 2.x dropped it entirely.

## Layout

`src/fitdays-api.ts` is the single public entry point — only what it
re-exports is public API; everything else (client, utils, types, constants,
errors) can change shape freely. `src/scripts/test-sync.ts` is a manual CLI check, not
published.

## Commands

| command                 | what it does                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`         | `tsc` → `dist/` (dev build, includes scripts/tests)                                                                                                                                                |
| `npm run build:publish` | clean `tsc -p tsconfig.build.json` build — what actually ships (excludes scripts/tests)                                                                                                            |
| `npm run lint`          | `tsc --noEmit`, oxlint (`@roquerodrigo/lint-config` `base`) and `prettier --check`; fixes nothing                                                                                                  |
| `npm run format`        | Prettier and the oxlint fixes                                                                                                                                                                      |
| `npm test`              | `tsc` then `node --test --experimental-test-coverage` on `dist/tests/*.test.js`; **fails below 90% line/function or 80% branch coverage** on `client/`, `utils/`, `errors/`, `constants/`          |
| `npm run test:sync`     | real login + full listing against the live FitDays server; needs `FITDAYS_EMAIL` / `FITDAYS_PASSWORD` in a local `.env` (gitignored); writes `sync-response.json`. Signs the owner's phone app out |

Run `npm run lint && npm test` before committing — both mirror the checks
the release and publish jobs rely on.

## Non-obvious things

- **Node ≥ 22 required**, ESM-only (`"type": "module"`), uses the built-in
  `fetch`. No CommonJS build.
- **`npm test` compiles first** — it runs against `dist/`, not `src/`.
  Running `node --test` directly on stale `dist/` output gives misleading
  results; always go through `npm test`.
- **The backend allows one session per account**: a login (including
  `npm run test:sync`) signs the owner's phone app out. Both tokens rotate
  on refresh and the old refresh token dies (`10605`), so live checks
  should reuse a saved session rather than log in again.
- **Errors come with HTTP 4xx and a JSON body** (`code`, `msg`), so the
  client parses the body regardless of the status.
- The login sends two digests: `passwordHash` (unsalted double MD5) and
  `passwordHashV1` (the pre-2.0 salted one), which keeps migrated accounts
  working.
- Relative imports **must** include the `.js` extension (NodeNext
  resolution) even though the source files are `.ts`.
- Test fixtures are captured-byte, no live network calls in the unit test
  suite — real-device/live-server testing only happens via
  `npm run test:sync`, which is not run in CI.
- **`ci.yml` gates lint, build and tests** on push to `main` and on every
  PR, by calling the shared reusables (`node-lint`, `node-build`,
  `node-test`) from `roquerodrigo/workflows`.
  The lint job runs `npm run lint` (`script: lint`), which only checks, so
  anything auto-fixable still fails it. Every job
  installs with `npm ci`, so a lockfile out of sync with `package.json`
  fails the build.
- Versioning and `CHANGELOG.md` are fully owned by Release Autopilot
  (Conventional Commits parsed from `main`). Don't hand-edit
  `package.json`'s `version`.
- **Publishing to npm is automated.** `release.yml` runs Release Autopilot
  (version bump + tag + GitHub release), then a `publish` job fires only when
  `released == 'true'` and pushes to npm via trusted publishing (OIDC,
  `id-token: write` — no stored registry token). The `workflow_run.event ==
'push'` guard is what stops a green-CI PR from cutting a release.
  `prepack`/`prepublishOnly` build and verify the package before it ships.
