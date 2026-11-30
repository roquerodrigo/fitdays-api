import type { AccountInfo, AccountUser } from '../types/account.js'
import type { ApiResponse, Page, PageOptions } from '../types/api.js'
import type { LoginData, TokenData } from '../types/auth.js'
import type { ClientOptions, Session } from '../types/client.js'
import type { Device } from '../types/device.js'
import type { HeightRecord, WeightListOptions, WeightRecord } from '../types/measurements.js'

import {
  ACCESS_TOKEN_INVALID_CODE,
  APP,
  APP_PACKAGE,
  APP_VER,
  DEFAULT_DEVICE_MODEL,
  DEVICE_OS,
  PAGE_SIZE,
  REGION_HOSTS,
  REGION_LOCALES,
  USER_AGENT,
} from '../constants/api.js'
import { FitDaysApiError } from '../errors/api-error.js'
import { hashLegacyPassword, hashPassword, newClientId } from '../utils/crypto.js'

const LOGIN_PATH = 'api/app/account/login'
const REFRESH_PATH = 'api/token/refreshAccessToken'
const WEIGHT_LIST_PATH = 'api/app/module/weight/measureRecord/getList'
const HEIGHT_LIST_PATH = 'api/app/module/height/measureRecord/getList'
const BODY_COMPOSITION_FIELDS = ['recordId', 'bodyCompositionInfo', 'hrInfo']

/**
 * Client for the FitDays 2.0 API.
 *
 * The server keeps a single session per account: logging in here signs the
 * phone app out, and logging in to the app again invalidates these tokens.
 */
export class FitDaysClient {
  public baseUrl: string
  public readonly clientId: string
  public readonly country: string
  public readonly deviceModel: string
  public readonly language: string
  public session: null | Session = null
  public readonly timezone: string

  private readonly fetchImpl: typeof fetch
  private readonly onSessionChange?: (session: Session) => void
  private refreshPromise: null | Promise<Session> = null

  constructor(opts: ClientOptions = {}) {
    const region = opts.region ?? 'us'
    const locale = REGION_LOCALES[region]
    this.baseUrl = (opts.baseUrl ?? REGION_HOSTS[region]).replace(/\/$/, '')
    this.country = opts.country ?? locale.country
    this.language = opts.language ?? locale.language
    this.timezone = opts.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
    this.deviceModel = opts.deviceModel ?? DEFAULT_DEVICE_MODEL
    this.clientId = opts.clientId ?? newClientId()
    this.fetchImpl = opts.fetchImpl ?? fetch
    this.onSessionChange = opts.onSessionChange
  }

  public getAccountInfo = async (): Promise<AccountInfo> =>
    (await this.request<AccountInfo>('api/app/account/getInfo')).data

  public listAccountUsers = async (): Promise<AccountUser[]> =>
    this.fetchAllPages<AccountUser>('api/app/account/user/getList', {})

  /** Every height measurement of the account, newest first. */
  public listAllHeightRecords = async (): Promise<HeightRecord[]> =>
    this.fetchAllPages<HeightRecord>(HEIGHT_LIST_PATH, { orderBy: { dataAt: 'desc' } })

  /** Every weigh-in of the account (all profiles), newest first. */
  public listAllWeightRecords = async (
    opts: Pick<WeightListOptions, 'includeBodyComposition'> = {},
  ): Promise<WeightRecord[]> =>
    this.fetchAllPages<WeightRecord>(WEIGHT_LIST_PATH, weightListQuery(opts))

  public listDevices = async (): Promise<Device[]> =>
    this.fetchAllPages<Device>('api/app/device/getList', {})

  /** One page of height measurements, newest first. */
  public listHeightRecords = async (opts: PageOptions = {}): Promise<Page<HeightRecord>> =>
    this.fetchPage<HeightRecord>(HEIGHT_LIST_PATH, { orderBy: { dataAt: 'desc' } }, opts)

  /** One page of weigh-ins (all profiles), newest first. */
  public listWeightRecords = async (opts: WeightListOptions = {}): Promise<Page<WeightRecord>> =>
    this.fetchPage<WeightRecord>(WEIGHT_LIST_PATH, weightListQuery(opts), opts)

  /** Log in by email or phone number; the plaintext password is hashed here. */
  public login = async (identifier: string, password: string): Promise<Session> => {
    const { data } = await this.send<LoginData>(LOGIN_PATH, {
      credentials: {
        identifier,
        passwordHash: hashPassword(password),
        passwordHashV1: hashLegacyPassword(password),
      },
      type: 1,
    })
    if (!data?.accessInfo?.accessToken || !data.refreshInfo?.refreshToken || !data.accountInfo?.accountId) {
      throw new FitDaysApiError(0, data, 'Failed to log in: response is missing the tokens or the account id')
    }
    return this.storeSession(data, data.accountInfo.accountId)
  }

  /**
   * Trade the refresh token for a new token pair. Called on its own when the
   * access token expires; concurrent calls share one refresh, because the
   * server rejects a refresh token once it has been used.
   */
  public refreshSession = async (): Promise<Session> => {
    this.refreshPromise ??= this.rotateTokens().finally(() => {
      this.refreshPromise = null
    })
    return this.refreshPromise
  }

  /**
   * Authenticated POST to any 2.0 endpoint. An expired access token is
   * refreshed once and the request replayed.
   */
  public request = async <T = unknown>(path: string, body: unknown = {}): Promise<ApiResponse<T>> => {
    const { accessToken } = this.requireSession()
    try {
      return await this.send<T>(path, body)
    } catch (error) {
      if (!(error instanceof FitDaysApiError) || error.code !== ACCESS_TOKEN_INVALID_CODE) throw error
    }
    if (this.session?.accessToken === accessToken) await this.refreshSession()
    return this.send<T>(path, body)
  }

  private fetchAllPages = async <T>(path: string, query: Record<string, unknown>): Promise<T[]> => {
    const records: T[] = []
    for (let page = 1; ; page++) {
      const result = await this.fetchPage<T>(path, query, { page, pageSize: PAGE_SIZE })
      records.push(...result.list)
      if (result.list.length === 0 || page >= result.page.pages) return records
    }
  }

  private fetchPage = async <T>(
    path: string,
    query: Record<string, unknown>,
    { page = 1, pageSize = PAGE_SIZE }: PageOptions,
  ): Promise<Page<T>> => {
    const { data } = await this.request<Page<T>>(path, {
      where: {},
      ...query,
      page: { current: page, size: pageSize },
    })
    return data
  }

  private headers = (): Record<string, string> => ({
    'content-type': 'application/json',
    'user-agent': USER_AGENT,
    'x-wl-app': APP,
    'x-wl-app-package': APP_PACKAGE,
    'x-wl-app-ver': APP_VER,
    'x-wl-client-id': this.clientId,
    'x-wl-country': this.country,
    'x-wl-device-model': this.deviceModel,
    'x-wl-device-os': DEVICE_OS,
    'x-wl-language': this.language,
    'x-wl-timezone': this.timezone,
    ...(this.session ? { 'x-access-token': this.session.accessToken } : {}),
  })

  private requireSession = (): Session => {
    if (!this.session) throw new Error('Not logged in: call login() first or assign client.session')
    return this.session
  }

  private rotateTokens = async (): Promise<Session> => {
    const session = this.requireSession()
    const { data } = await this.send<TokenData>(REFRESH_PATH, { refreshToken: session.refreshToken })
    if (!data?.accessInfo?.accessToken || !data.refreshInfo?.refreshToken) {
      throw new FitDaysApiError(0, data, 'Failed to refresh the session: response is missing the tokens')
    }
    return this.storeSession(data, session.accountId)
  }

  private send = async <T>(path: string, body: unknown): Promise<ApiResponse<T>> => {
    const separator = path.startsWith('/') ? '' : '/'
    const res = await this.fetchImpl(`${this.baseUrl}${separator}${path}`, {
      body: JSON.stringify(body),
      headers: this.headers(),
      method: 'POST',
    })

    const text = await res.text()
    let parsed: ApiResponse<T>
    try {
      parsed = JSON.parse(text) as ApiResponse<T>
    } catch {
      throw new FitDaysApiError(res.status, text, `Non-JSON response: ${text.slice(0, 200)}`)
    }

    if (parsed.code !== 0) {
      throw new FitDaysApiError(parsed.code, parsed, parsed.msg || `FitDays API error ${parsed.code}`)
    }
    return parsed
  }

  private storeSession = (data: TokenData, accountId: string): Session => {
    this.session = {
      accessToken: data.accessInfo.accessToken,
      accessTokenExpiresAt: data.accessInfo.expireAt,
      accountId,
      refreshToken: data.refreshInfo.refreshToken,
      refreshTokenExpiresAt: data.refreshInfo.expireAt,
    }
    this.onSessionChange?.(this.session)
    return this.session
  }
}

const weightListQuery = ({ includeBodyComposition }: WeightListOptions): Record<string, unknown> => ({
  orderBy: { dataAt: 'desc' },
  ...(includeBodyComposition ? { fields: BODY_COMPOSITION_FIELDS } : {}),
})
