export interface ClientOptions {
  baseUrl?: string;
  clientId?: string;
  country?: string;
  deviceModel?: string;
  fetchImpl?: typeof fetch;
  language?: string;
  /** Called whenever `login()` or a token refresh replaces the session, so it can be persisted. */
  onSessionChange?: (session: Session) => void;
  region?: Region;
  /** IANA time zone sent to the server. Defaults to the host's zone. */
  timezone?: string;
}

export type Region = 'cn' | 'eu' | 'us';

export interface RegionLocale {
  country: string;
  language: string;
}

/** Tokens of a login. Both tokens rotate on every refresh. */
export interface Session {
  accessToken: string;
  /** Unix seconds. */
  accessTokenExpiresAt: number;
  accountId: string;
  refreshToken: string;
  /** Unix seconds. */
  refreshTokenExpiresAt: number;
}
