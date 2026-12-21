import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Page } from '../types/api.js';
import type { TokenData } from '../types/auth.js';
import type { Session } from '../types/client.js';

import { FitDaysClient } from '../client/fitdays-client.js';
import { FitDaysApiError } from '../errors/api-error.js';
import { hashLegacyPassword, hashPassword } from '../utils/crypto.js';

interface CapturedRequest {
  body: Record<string, unknown>;
  headers: Record<string, string>;
  path: string;
}
interface LoggedInClient {
  client: FitDaysClient;
  requests: CapturedRequest[];
}
interface MockResponse {
  body?: unknown;
  status?: number;
  text?: string;
}
interface MockServer {
  fetchImpl: typeof fetch;
  requests: CapturedRequest[];
}

const urlOf = (input: Request | string | URL): string => {
  if (typeof input === 'string') {
    return input;
  }

  return input instanceof URL ? input.href : input.url;
};

const headersOf = (init?: RequestInit): Record<string, string> =>
  (init?.headers ?? {}) as Record<string, string>;

const mockServer = (handler: (request: CapturedRequest) => MockResponse): MockServer => {
  const requests: CapturedRequest[] = [];
  const fetchImpl = ((input: Request | string | URL, init?: RequestInit) => {
    const request: CapturedRequest = {
      body: JSON.parse(init?.body as string) as Record<string, unknown>,
      headers: headersOf(init),
      path: new URL(urlOf(input)).pathname,
    };
    requests.push(request);
    const out = handler(request);

    return Promise.resolve(
      new Response(out.text ?? JSON.stringify(out.body ?? {}), { status: out.status ?? 200 }),
    );
  }) as typeof fetch;

  return {
    fetchImpl,
    requests,
  };
};

const ok = (data: unknown): MockResponse => ({
  body: {
    code: 0,
    data,
    msg: '',
  },
});

const tokenData = (suffix: string): TokenData => ({
  accessInfo: {
    accessToken: `access-${suffix}`,
    dataSecretKey: 'secret',
    expire: 43200,
    expireAt: 1800043200,
  },
  refreshInfo: {
    expire: 31536000,
    expireAt: 1831536000,
    refreshToken: `refresh-${suffix}`,
  },
});

const session: Session = {
  accessToken: 'access-1',
  accessTokenExpiresAt: 1800043200,
  accountId: '1000001',
  refreshToken: 'refresh-1',
  refreshTokenExpiresAt: 1831536000,
};

const weightRecord = (recordId: string, dataAt: number): Record<string, number | string> => ({
  accountId: '1000001',
  accountUserId: '2000001',
  appDataId: `app-${recordId}`,
  claimType: 0,
  createdAt: dataAt + 6,
  dataAt,
  dataSourceType: 0,
  displayUnit: 1,
  iotDeviceId: '300',
  recordId,
  weight: 70.5,
  weightLb: 155.4,
});

const page = (list: unknown[], current: number, pages: number): Page<unknown> => ({
  list,
  page: {
    current,
    pages,
    size: list.length,
    total: list.length * pages,
  },
});

const loggedInClient = (handler: (request: CapturedRequest) => MockResponse): LoggedInClient => {
  const server = mockServer(handler);
  const client = new FitDaysClient({
    fetchImpl: server.fetchImpl,
    timezone: 'UTC',
  });
  client.session = { ...session };

  return {
    client,
    requests: server.requests,
  };
};

describe('FitDaysClient — constructor', () => {
  it('defaults to the US host and locale', () => {
    const client = new FitDaysClient();
    assert.equal(client.baseUrl, 'https://us-api.fitdays.com');
    assert.equal(client.country, 'US');
    assert.equal(client.language, 'en');
    assert.match(client.clientId, /^[0-9A-F]{32}$/);
    assert.ok(client.timezone.length > 0);
    assert.equal(client.session, null);
  });

  it('picks the China host and locale for the cn region', () => {
    const client = new FitDaysClient({ region: 'cn' });
    assert.equal(client.baseUrl, 'https://cn-api.fitdays.com');
    assert.equal(client.country, 'CN');
    assert.equal(client.language, 'zh');
  });

  it('honours overrides and strips a trailing slash', () => {
    const client = new FitDaysClient({
      baseUrl: 'https://example.com/',
      clientId: 'AAAA',
      country: 'BR',
      deviceModel: 'Pixel 9',
      language: 'pt',
      timezone: 'America/Sao_Paulo',
    });
    assert.equal(client.baseUrl, 'https://example.com');
    assert.equal(client.clientId, 'AAAA');
    assert.equal(client.country, 'BR');
    assert.equal(client.deviceModel, 'Pixel 9');
    assert.equal(client.language, 'pt');
    assert.equal(client.timezone, 'America/Sao_Paulo');
  });
});

describe('FitDaysClient — login', () => {
  it('sends both password digests and stores the session', async () => {
    const changes: Session[] = [];
    const server = mockServer(() =>
      ok({
        ...tokenData('1'),
        accountInfo: {
          accountId: '1000001',
          accountIdV1: '1000001',
        },
      }),
    );
    const client = new FitDaysClient({
      fetchImpl: server.fetchImpl,
      onSessionChange: (changed) => changes.push(changed),
    });

    const result = await client.login('a@b.com', 'pw');

    assert.deepEqual(result, session);
    assert.equal(client.session, result);
    assert.deepEqual(changes, [session]);
    const [request] = server.requests;
    assert.equal(request?.path, '/api/app/account/login');
    assert.deepEqual(request.body, {
      credentials: {
        identifier: 'a@b.com',
        passwordHash: hashPassword('pw'),
        passwordHashV1: hashLegacyPassword('pw'),
      },
      type: 1,
    });
    assert.equal(request.headers['x-access-token'], undefined);
    assert.equal(request.headers['x-wl-app'], 'Fitdays2');
    assert.equal(request.headers['x-wl-app-ver'], '2.0.4');
    assert.equal(request.headers['x-wl-client-id'], client.clientId);
  });

  it('surfaces business errors carried by non-2xx responses', async () => {
    const server = mockServer(() => ({
      body: {
        code: 20001,
        data: {},
        msg: '账号不存在',
      },
      status: 404,
    }));
    const client = new FitDaysClient({ fetchImpl: server.fetchImpl });
    await assert.rejects(
      () => client.login('a@b.com', 'pw'),
      (err: unknown) => {
        assert.ok(err instanceof FitDaysApiError);
        assert.equal(err.code, 20001);
        assert.equal(err.message, '账号不存在');

        return true;
      },
    );
    assert.equal(client.session, null);
  });

  it('falls back to a generic message when the error has none', async () => {
    const server = mockServer(() => ({
      body: {
        code: 10303,
        data: {},
      },
      status: 400,
    }));
    const client = new FitDaysClient({ fetchImpl: server.fetchImpl });
    await assert.rejects(() => client.login('a@b.com', 'pw'), /FitDays API error 10303/);
  });

  it('rejects a success response without tokens', async () => {
    const server = mockServer(() => ok({ accountInfo: { accountId: '1' } }));
    const client = new FitDaysClient({ fetchImpl: server.fetchImpl });
    await assert.rejects(() => client.login('a@b.com', 'pw'), /Failed to log in/);
  });

  it('rejects JSON that is not an API response', async () => {
    for (const text of ['null', '[]', '{"message":"Bad gateway"}']) {
      const server = mockServer(() => ({
        status: 502,
        text,
      }));
      const client = new FitDaysClient({ fetchImpl: server.fetchImpl });
      await assert.rejects(() => client.login('a@b.com', 'pw'), {
        code: 502,
        message: `Unexpected response: ${text}`,
        name: 'FitDaysApiError',
      });
    }
  });

  it('rejects a non-JSON response', async () => {
    const server = mockServer(() => ({
      status: 502,
      text: '<html>bad gateway</html>',
    }));
    const client = new FitDaysClient({ fetchImpl: server.fetchImpl });
    await assert.rejects(
      () => client.login('a@b.com', 'pw'),
      (err: unknown) => {
        assert.ok(err instanceof FitDaysApiError);
        assert.equal(err.code, 502);

        return true;
      },
    );
  });
});

describe('FitDaysClient — session refresh', () => {
  it('requires a session', async () => {
    const client = new FitDaysClient();
    await assert.rejects(() => client.refreshSession(), /Not logged in/);
    await assert.rejects(() => client.getAccountInfo(), /Not logged in/);
  });

  it('rotates both tokens and keeps the account id', async () => {
    const changes: Session[] = [];
    const server = mockServer(() => ok(tokenData('2')));
    const client = new FitDaysClient({
      fetchImpl: server.fetchImpl,
      onSessionChange: (changed) => changes.push(changed),
    });
    client.session = { ...session };

    const refreshed = await client.refreshSession();

    assert.equal(server.requests[0]?.path, '/api/token/refreshAccessToken');
    assert.deepEqual(server.requests[0].body, { refreshToken: 'refresh-1' });
    assert.equal(refreshed.accessToken, 'access-2');
    assert.equal(refreshed.refreshToken, 'refresh-2');
    assert.equal(refreshed.accountId, '1000001');
    assert.deepEqual(changes, [refreshed]);
  });

  it('rejects a refresh response without tokens', async () => {
    const { client } = loggedInClient(() => ok({}));
    await assert.rejects(() => client.refreshSession(), /Failed to refresh the session/);
  });
});

describe('FitDaysClient — expired access tokens', () => {
  it('refreshes an expired access token once and replays the request', async () => {
    const { client, requests } = loggedInClient((request) => {
      if (request.path === '/api/token/refreshAccessToken') {
        return ok(tokenData('2'));
      }
      if (request.headers['x-access-token'] === 'access-1') {
        return {
          body: {
            code: 10604,
            data: {},
            msg: 'AccessToken 无效或过期',
          },
          status: 401,
        };
      }

      return ok({ accountId: '1000001' });
    });

    const info = await client.getAccountInfo();

    assert.equal(info.accountId, '1000001');
    assert.deepEqual(
      requests.map((request) => request.path),
      ['/api/app/account/getInfo', '/api/token/refreshAccessToken', '/api/app/account/getInfo'],
    );
    assert.equal(requests[2]?.headers['x-access-token'], 'access-2');
  });

  it('shares one refresh between concurrent requests with an expired token', async () => {
    const { client, requests } = loggedInClient((request) => {
      if (request.path === '/api/token/refreshAccessToken') {
        return ok(tokenData('2'));
      }
      if (request.headers['x-access-token'] === 'access-1') {
        return {
          body: {
            code: 10604,
            data: {},
            msg: 'AccessToken 无效或过期',
          },
          status: 401,
        };
      }

      return ok({ accountId: '1000001' });
    });

    await Promise.all([client.getAccountInfo(), client.getAccountInfo(), client.getAccountInfo()]);

    assert.equal(
      requests.filter((request) => request.path === '/api/token/refreshAccessToken').length,
      1,
    );
    assert.equal(client.session?.refreshToken, 'refresh-2');
  });

  it('replays without refreshing when another request already rotated the tokens', async () => {
    let releaseStaleResponse: () => void = () => undefined;
    const staleResponse = new Promise<void>((resolve) => {
      releaseStaleResponse = resolve;
    });
    const requests: string[] = [];
    const fetchImpl = (async (input: Request | string | URL, init?: RequestInit) => {
      const path = new URL(urlOf(input)).pathname;
      const token = headersOf(init)['x-access-token'];
      requests.push(path);
      if (path === '/api/token/refreshAccessToken') {
        return Response.json({
          code: 0,
          data: tokenData('2'),
        });
      }
      if (token === 'access-1') {
        if (path === '/slow') {
          await staleResponse;
        }

        return Response.json(
          {
            code: 10604,
            data: {},
            msg: 'AccessToken 无效或过期',
          },
          { status: 401 },
        );
      }

      return Response.json({
        code: 0,
        data: { path },
      });
    }) as typeof fetch;
    const client = new FitDaysClient({
      fetchImpl,
      timezone: 'UTC',
    });
    client.session = { ...session };

    const slow = client.request('slow');
    await client.request('fast');
    releaseStaleResponse();
    await slow;

    assert.deepEqual(requests, [
      '/slow',
      '/fast',
      '/api/token/refreshAccessToken',
      '/fast',
      '/slow',
    ]);
  });
});

describe('FitDaysClient — refresh errors', () => {
  it('surfaces an expired refresh token', async () => {
    const { client } = loggedInClient((request) =>
      request.path === '/api/token/refreshAccessToken'
        ? {
            body: {
              code: 10605,
              data: {},
              msg: 'RefreshToken 无效或过期',
            },
            status: 401,
          }
        : {
            body: {
              code: 10604,
              data: {},
              msg: 'AccessToken 无效或过期',
            },
            status: 401,
          },
    );
    await assert.rejects(
      () => client.getAccountInfo(),
      (err: unknown) => {
        assert.ok(err instanceof FitDaysApiError);
        assert.equal(err.code, 10605);

        return true;
      },
    );
  });

  it('does not refresh on other errors', async () => {
    const { client, requests } = loggedInClient(() => ({
      body: {
        code: 10307,
        data: {},
        msg: 'API 不存在',
      },
      status: 404,
    }));
    await assert.rejects(() => client.request('api/app/missing'), /API 不存在/);
    assert.equal(requests.length, 1);
  });
});

describe('FitDaysClient — lists', () => {
  it('requests one page of weigh-ins, newest first', async () => {
    const { client, requests } = loggedInClient(() =>
      ok(page([weightRecord('1', 1800000000)], 2, 3)),
    );

    const result = await client.listWeightRecords({
      page: 2,
      pageSize: 10,
    });

    assert.equal(result.list[0]?.recordId, '1');
    assert.equal(result.page.pages, 3);
    assert.equal(requests[0]?.path, '/api/app/module/weight/measureRecord/getList');
    assert.deepEqual(requests[0].body, {
      orderBy: { dataAt: 'desc' },
      page: {
        current: 2,
        size: 10,
      },
      where: {},
    });
    assert.equal(requests[0].headers['x-access-token'], 'access-1');
  });

  it('asks for body composition only when requested', async () => {
    const { client, requests } = loggedInClient(() => ok(page([], 1, 0)));
    await client.listWeightRecords({ includeBodyComposition: true });
    assert.deepEqual(requests[0]?.body.fields, ['recordId', 'bodyCompositionInfo', 'hrInfo']);
    assert.deepEqual(requests[0].body.page, {
      current: 1,
      size: 100,
    });
  });

  it('walks every page of weigh-ins', async () => {
    const { client, requests } = loggedInClient((request) => {
      const current = (request.body.page as { current: number }).current;

      return ok(page([weightRecord(String(current), 1800000000 - current)], current, 3));
    });

    const records = await client.listAllWeightRecords({ includeBodyComposition: true });

    assert.deepEqual(
      records.map((record) => record.recordId),
      ['1', '2', '3'],
    );
    assert.equal(requests.length, 3);
    assert.ok(requests.every((request) => Array.isArray(request.body.fields)));
  });

  it('stops on an empty page even if the server reports more', async () => {
    const { client, requests } = loggedInClient(() => ok(page([], 1, 5)));
    assert.deepEqual(await client.listAllHeightRecords(), []);
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.path, '/api/app/module/height/measureRecord/getList');
  });

  it('lists height records by page', async () => {
    const { client, requests } = loggedInClient(() => ok(page([], 1, 0)));
    await client.listHeightRecords({ page: 3 });
    assert.deepEqual(requests[0]?.body.page, {
      current: 3,
      size: 100,
    });
  });

  it('lists account users and devices', async () => {
    const { client, requests } = loggedInClient((request) =>
      request.path === '/api/app/account/user/getList'
        ? ok(
            page(
              [
                {
                  accountUserId: '2000001',
                  isAdmin: 1,
                  nickname: 'me',
                },
              ],
              1,
              1,
            ),
          )
        : ok(
            page(
              [
                {
                  bleName: 'HC059',
                  iotDeviceId: '300',
                },
              ],
              1,
              1,
            ),
          ),
    );

    const [users, devices] = [await client.listAccountUsers(), await client.listDevices()];

    assert.equal(users[0]?.accountUserId, '2000001');
    assert.equal(devices[0]?.iotDeviceId, '300');
    assert.deepEqual(
      requests.map((request) => request.path),
      ['/api/app/account/user/getList', '/api/app/device/getList'],
    );
  });
});
