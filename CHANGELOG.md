# Changelog

## [2.0.2](https://github.com/roquerodrigo/fitdays-api/compare/v2.0.1...v2.0.2) (2026-12-21)

### Bug fixes

- Responses that are valid JSON but not an API response, such as a null body or a gateway error message, now throw a FitDaysApiError with the HTTP status instead of a TypeError or an undefined error code. ([#84](https://github.com/roquerodrigo/fitdays-api/pull/84))

## [2.0.1](https://github.com/roquerodrigo/fitdays-api/compare/v2.0.0...v2.0.1) (2026-11-30)

### Bug fixes

- Parallel requests made with an expired access token no longer fail with a rejected refresh token; they now share a single session refresh and succeed. ([#74](https://github.com/roquerodrigo/fitdays-api/pull/74))

## [2.0.0](https://github.com/roquerodrigo/fitdays-api/compare/v1.1.0...v2.0.0) (2026-11-30)

Version 2 moves the SDK to the FitDays 2.0 API, dropping legacy API support and changing the login session and record formats.

### Breaking changes

- The legacy FitDays API is no longer supported. syncFromServer, syncAll, the snake_case sync types, request signing helpers and FitDaysAccountMigratedError are removed; accounts still on the legacy backend must stay on fitdays-api 1.x. ([#70](https://github.com/roquerodrigo/fitdays-api/pull/70))
- login() now returns a new Session shape, and records use camelCase fields such as weight, dataAt, accountUserId and bodyCompositionInfo instead of the old snake_case fields. ([#70](https://github.com/roquerodrigo/fitdays-api/pull/70))

### New features

- FitDaysClient now works with the FitDays 2.0 backend, so accounts migrated by updating the phone app can log in and retrieve their data again. ([#70](https://github.com/roquerodrigo/fitdays-api/pull/70))
- New methods list weigh-ins with optional body composition, height records, profiles, devices and account info, with typings for every response. ([#70](https://github.com/roquerodrigo/fitdays-api/pull/70))
- Expired access tokens are refreshed automatically, and each rotated session is reported through the onSessionChange option so it can be stored and reused. ([#70](https://github.com/roquerodrigo/fitdays-api/pull/70))

## [1.1.0](https://github.com/roquerodrigo/fitdays-api/compare/v1.0.4...v1.1.0) (2026-11-30)

Accounts migrated to FitDays 2.0 now produce a dedicated FitDaysAccountMigratedError instead of a generic API error.

### New features

- FitDaysClient now throws FitDaysAccountMigratedError, a subclass of FitDaysApiError, when an account has moved to FitDays 2.0 and the legacy API answers with code 11052; the message points to fitdays-api 2. ([#71](https://github.com/roquerodrigo/fitdays-api/pull/71))
- The ACCOUNT_MIGRATED_CODE constant is now exported alongside the new error class. ([#71](https://github.com/roquerodrigo/fitdays-api/pull/71))

## [1.0.4](https://github.com/roquerodrigo/fitdays-api/compare/v1.0.3...v1.0.4) (2026-09-07)


### Bug Fixes

* **client:** use China region locale defaults ([cac51fa](https://github.com/roquerodrigo/fitdays-api/commit/cac51fae7fa3745fe97532fd58952d7316254b94))
* **sync:** handle optional response fields safely ([81fe733](https://github.com/roquerodrigo/fitdays-api/commit/81fe733b2fd255cadc2529929cefb0170c85df75))


### Code Refactoring

* **client:** table the per-region locale defaults ([786f4af](https://github.com/roquerodrigo/fitdays-api/commit/786f4af92f8bcb0dd470129d733387c457d330a1))


### Development Dependencies

* **deps-dev:** bump the npm group across 1 directory with 6 updates ([88b4a3f](https://github.com/roquerodrigo/fitdays-api/commit/88b4a3f7fbcb5ff916430a8c16f71bb63d9818be))


### Documentation

* add GitHub Sponsors button and support section ([952502e](https://github.com/roquerodrigo/fitdays-api/commit/952502e07b8278c3a5695d7f189f2503ac2b8ae1))
* refresh CLAUDE.md ([3dcbad6](https://github.com/roquerodrigo/fitdays-api/commit/3dcbad6889b33751d8894e2962ef96c5843e1b57))


### Build System

* **deps:** hold TypeScript at 6.0.3 for typescript-eslint compatibility ([fc9e487](https://github.com/roquerodrigo/fitdays-api/commit/fc9e487b9bed9d24decb215fbb75c2691270cff0))


### Miscellaneous Chores

* release on every conventional commit type ([ac6b4b9](https://github.com/roquerodrigo/fitdays-api/commit/ac6b4b948b7b310cdff6e95d1b7380d6d61447cb))

## [1.0.3](https://github.com/roquerodrigo/fitdays-api/compare/v1.0.2...v1.0.3) (2026-08-03)


### Bug Fixes

* **build:** declare the node type definitions explicitly ([cea3265](https://github.com/roquerodrigo/fitdays-api/commit/cea326525c49bf3054b3aaee8876f0fd312c7710))


### Documentation

* add CLAUDE.md ([f9d3cad](https://github.com/roquerodrigo/fitdays-api/commit/f9d3cad70c9073ee2bbdb319984c9a3ca487074a))

## [1.0.2](https://github.com/roquerodrigo/fitdays-api/compare/v1.0.1...v1.0.2) (2026-05-25)


### Documentation

* add npm version badge ([468aad4](https://github.com/roquerodrigo/fitdays-api/commit/468aad4901ba6db5d2115cd310f53b623c80ce00))
* add npm version badge ([7020093](https://github.com/roquerodrigo/fitdays-api/commit/70200938946d08efbfa9a1630ae865f5896e6d82))

## [1.0.1](https://github.com/roquerodrigo/fitdays-api/compare/v1.0.0...v1.0.1) (2026-05-12)


### Dependencies

* bump all dependencies ([a9db951](https://github.com/roquerodrigo/fitdays-api/commit/a9db951665782b32508eaa5bdece8bfd5290cea9))


### Documentation

* standardize CODE_STYLE.md template ([8955326](https://github.com/roquerodrigo/fitdays-api/commit/8955326341802ea2f4a30b9188c20fab62ca1276))
* standardize CODE_STYLE.md template ([3c852c1](https://github.com/roquerodrigo/fitdays-api/commit/3c852c156959e50bab44b5b8805a227e1a835cdb))
