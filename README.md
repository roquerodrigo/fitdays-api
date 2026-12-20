# fitdays-api

[![npm](https://img.shields.io/npm/v/fitdays-api)](https://www.npmjs.com/package/fitdays-api)

[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white&style=for-the-badge)](https://github.com/sponsors/roquerodrigo)

Unofficial TypeScript SDK for the FitDays 2.0 API.

Covers login with automatic token refresh, weigh-ins with full body composition, height records, profiles and devices, with typings for every response.

```ts
import { FitDaysClient } from 'fitdays-api';

const client = new FitDaysClient({ region: 'us' });
await client.login('foo@example.com', 'my-password');
const weights = await client.listAllWeightRecords({ includeBodyComposition: true });
console.log(weights[0]?.weight, weights[0]?.bodyCompositionInfo?.bodyFat);
```

> [!IMPORTANT]
> Version 2 talks only to the **FitDays 2.0** backend, where accounts move when the phone app is updated to FitDays 2.0. For accounts still on the legacy backend, use [fitdays-api 1.x](https://www.npmjs.com/package/fitdays-api/v/1.1.0).

> [!WARNING]
> The FitDays 2.0 backend keeps **one session per account**. Logging in with the SDK signs the phone app out, and logging in to the app again invalidates the SDK's tokens. Store the session and reuse it instead of logging in on every run.

---

## Contents

1. [Install & requirements](#install--requirements)
2. [Quick start](#quick-start)
3. [Session](#session)
4. [API — `FitDaysClient`](#api--fitdaysclient)
5. [Response types](#response-types)
6. [Error handling](#error-handling)
7. [Recipes](#recipes)
8. [Migrating from 1.x](#migrating-from-1x)
9. [Project layout](#project-layout)
10. [Scripts](#scripts)
11. [Disclaimer](#disclaimer)

---

## Install & requirements

- **Node.js ≥ 22** (the SDK is pure ESM with `NodeNext` and uses the built-in `fetch`).
- TypeScript ≥ 5.5 (optional — works fine in plain JS too).

```sh
npm install fitdays-api
```

---

## Quick start

```ts
import { FitDaysClient } from 'fitdays-api';

const client = new FitDaysClient({ region: 'us' });

// The plaintext password is hashed internally
const session = await client.login('foo@example.com', 'my-password');
console.log('account:', session.accountId);

// The profile that is active in the app
const { activeAccountUserId } = await client.getAccountInfo();

// Every weigh-in of that profile, newest first, with body composition
const weights = (await client.listAllWeightRecords({ includeBodyComposition: true })).filter(
  (record) => record.accountUserId === activeAccountUserId,
);
console.log(`${weights.length} weigh-ins, latest ${weights[0]?.weight} kg`);
```

---

## Session

`login()` returns a `Session`:

| field                   | description                                 |
| ----------------------- | ------------------------------------------- |
| `accessToken`           | sent on every request; lasts 12 hours       |
| `accessTokenExpiresAt`  | unix seconds                                |
| `refreshToken`          | trades for a new token pair; lasts one year |
| `refreshTokenExpiresAt` | unix seconds                                |
| `accountId`             | the account that logged in                  |

When a request fails because the access token expired, the client refreshes it once and replays the request. Concurrent requests share a single refresh. **Both tokens rotate on every refresh** and the previous refresh token stops working, so persist the session from `onSessionChange`:

```ts
const client = new FitDaysClient({
  onSessionChange: (session) => writeFile('session.json', JSON.stringify(session)),
});
client.session = JSON.parse(await readFile('session.json', 'utf8'));
await client.listAllWeightRecords();
```

---

## API — `FitDaysClient`

### Constructor

```ts
new FitDaysClient(opts?: ClientOptions)
```

| option            | default                           | description                                            |
| ----------------- | --------------------------------- | ------------------------------------------------------ |
| `region`          | `'us'`                            | `'us'` \| `'eu'` \| `'cn'` — picks the API host        |
| `baseUrl`         | derived from `region`             | overrides the host (useful for tests)                  |
| `country`         | `'CN'` for `cn`, otherwise `'US'` | sent as the `X-Wl-Country` header                      |
| `language`        | `'zh'` for `cn`, otherwise `'en'` | sent as the `X-Wl-Language` header                     |
| `timezone`        | the host's IANA time zone         | sent as the `X-Wl-Timezone` header                     |
| `deviceModel`     | `'Pixel 8'`                       | sent as the `X-Wl-Device-Model` header                 |
| `clientId`        | generated (uppercase MD5 of UUID) | identifies the client "device"                         |
| `onSessionChange` | none                              | called with every new session (login or token refresh) |
| `fetchImpl`       | `globalThis.fetch`                | inject for tests or to use `undici` / `node-fetch`     |

### Methods

```ts
interface FitDaysClient {
  login(identifier: string, password: string): Promise<Session>;
  refreshSession(): Promise<Session>;
  getAccountInfo(): Promise<AccountInfo>;
  listAccountUsers(): Promise<AccountUser[]>;
  listDevices(): Promise<Device[]>;
  listWeightRecords(opts?: WeightListOptions): Promise<Page<WeightRecord>>;
  listAllWeightRecords(opts?: { includeBodyComposition?: boolean }): Promise<WeightRecord[]>;
  listHeightRecords(opts?: PageOptions): Promise<Page<HeightRecord>>;
  listAllHeightRecords(): Promise<HeightRecord[]>;
  request<T>(path: string, body?: unknown): Promise<ApiResponse<T>>;
}
```

- Lists are newest first and cover every profile of the account; filter by `accountUserId`.
- `listWeightRecords` / `listHeightRecords` return one page (`page` is 1-based, `pageSize` defaults to 100) plus the server's paging info. The `listAll*` variants walk every page.
- Weigh-ins carry only the weight unless `includeBodyComposition` is set.
- `request()` is a low-level authenticated POST to any endpoint, with the same token refresh.

---

## Response types

```ts
import type {
  AccountInfo,
  AccountUser,
  BodyComposition,
  Device,
  HeightRecord,
  Page,
  Session,
  WeightRecord,
} from 'fitdays-api';
```

| type              | content                                                                  |
| ----------------- | ------------------------------------------------------------------------ |
| `AccountInfo`     | the account (`username`, `activeAccountUserId`, `adminAccountUserId`, …) |
| `AccountUser`     | a profile under the account (`accountUserId`, `nickname`, `isAdmin`)     |
| `Device`          | a bound scale (`model`, `bleName`, `mac`, `sn`, `iotDeviceId`, …)        |
| `WeightRecord`    | one weigh-in (`weight`, `weightLb`, `dataAt`, `accountUserId`, …)        |
| `BodyComposition` | `bodyCompositionInfo` of a weigh-in                                      |
| `HeightRecord`    | one height measurement (`height`, `heightInch`, `dataAt`, …)             |

`BodyComposition` holds `bmi`, `bodyFat`, `fatMass`, `lbm`, `muscle`, `muscleMass`, `skeletalMuscle`, `skeletalMuscleMass`, `boneMass`, `protein`, `proteinMass`, `water`, `waterMass`, `subcutaneousFat`, `subcutaneousFatMass`, `visceralFat`, `bmr`, `physicalAge`, `bodyScore`, `bodyType`, `obesityDegree`, `smi` and `whr`. Keys ending in `Mass` are kilograms; `bodyFat`, `muscle`, `skeletalMuscle`, `water`, `protein` and `subcutaneousFat` are percentages.

All timestamps (`dataAt`, `createdAt`, `bindAt`, …) are unix seconds.

---

## Error handling

`FitDaysApiError extends Error` is thrown when the API answers with a `code` other than `0` — including on HTTP 4xx responses, which carry a JSON body — or when the body is not JSON. `code` holds the server's code and `response` the full body.

| code    | meaning                                                        |
| ------- | -------------------------------------------------------------- |
| `20001` | the account does not exist                                     |
| `10303` | a request parameter is missing (the message names it)          |
| `10604` | access token invalid or expired (refreshed automatically once) |
| `10605` | refresh token invalid or expired — log in again                |

```ts
import { FitDaysApiError, REFRESH_TOKEN_INVALID_CODE } from 'fitdays-api';

try {
  await client.listAllWeightRecords();
} catch (err) {
  if (err instanceof FitDaysApiError && err.code === REFRESH_TOKEN_INVALID_CODE) {
    await client.login(email, password);
  } else {
    throw err;
  }
}
```

---

## Recipes

### Latest weigh-in of the active profile

```ts
const { activeAccountUserId } = await client.getAccountInfo();
const { list } = await client.listWeightRecords({ includeBodyComposition: true, pageSize: 20 });
const latest = list.find((record) => record.accountUserId === activeAccountUserId);
```

### Custom `fetch` for request logging

```ts
const verboseFetch: typeof fetch = (input, init) => {
  console.log('→', input);
  return fetch(input, init);
};
const client = new FitDaysClient({ fetchImpl: verboseFetch });
```

---

## Migrating from 1.x

Version 2 replaces the legacy API with the FitDays 2.0 one; the two serve different accounts and nothing carries over.

| 1.x                                                                          | 2.x                                                                                       |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `login(email, password)` → `{ token, uid }`                                  | `login(identifier, password)` → `Session`                                                 |
| `syncAll()` / `syncFromServer()`                                             | `listAllWeightRecords()`, `listAllHeightRecords()`, `listAccountUsers()`, `listDevices()` |
| `weight_list[i].weight_kg`, `bfr`, `uvi`, …                                  | `weight`, `bodyCompositionInfo.bodyFat`, `bodyCompositionInfo.visceralFat`, …             |
| `measured_time`                                                              | `dataAt`                                                                                  |
| `suid`                                                                       | `accountUserId` (a string)                                                                |
| `ext_data` reference ranges                                                  | not available                                                                             |
| `FitDaysAccountMigratedError`                                                | removed — 2.x is the API those accounts need                                              |
| `buildSign`, `javaUrlEncode`, `SIGN_SECRET`, `PASSWORD_SALT`, `hashPassword` | removed — requests are not signed                                                         |

---

## Project layout

```
src/
├── client/
│   └── fitdays-client.ts   FitDaysClient
├── constants/
│   ├── api.ts              REGION_HOSTS, APP_VER, PAGE_SIZE, error codes, …
│   └── password.ts         LEGACY_PASSWORD_SALT
├── errors/
│   └── api-error.ts        FitDaysApiError
├── scripts/
│   └── test-sync.ts        run a real login + listing (reads .env)
├── tests/                  unit tests (node:test)
├── types/
│   ├── account.ts          AccountInfo, AccountUser
│   ├── api.ts              ApiResponse, Page, PageOptions
│   ├── auth.ts             login and token-refresh responses
│   ├── client.ts           ClientOptions, Region, Session
│   ├── device.ts           Device
│   └── measurements.ts     WeightRecord, BodyComposition, HeightRecord
├── utils/
│   └── crypto.ts           md5Hex, hashPassword, hashLegacyPassword, newClientId
└── fitdays-api.ts          entry point — re-exports the public API
```

---

## Scripts

| script              | what it does                                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`     | compiles with `tsc` to `dist/`                                                                                                                              |
| `npm run lint`      | `tsc --noEmit`, oxlint (`@roquerodrigo/lint-config`) and the Prettier check; fixes nothing                                                                  |
| `npm run format`    | applies Prettier and the oxlint fixes                                                                                                                       |
| `npm test`          | compiles + runs the native Node tests with coverage. Fails below 90% lines/funcs or 80% branches                                                            |
| `npm run test:sync` | real login + listing against the live server (reads `FITDAYS_EMAIL` / `FITDAYS_PASSWORD` from `.env`); writes `sync-response.json`. Signs the phone app out |

To use `test:sync`, create a `.env` file (already in `.gitignore`):

```
FITDAYS_EMAIL=foo@example.com
FITDAYS_PASSWORD=my-password
```

---

## Disclaimer

This SDK is not affiliated with or endorsed by FitDays / Icomon. Use at your own risk and respect the service's ToS.

## Support

This SDK is built and maintained on personal time, on hardware bought for the purpose. If it is useful to you, consider [sponsoring the work](https://github.com/sponsors/roquerodrigo) — it keeps the devices, the testing and the releases coming.
