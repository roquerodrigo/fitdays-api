export interface AccessInfo {
  accessToken: string;
  dataSecretKey?: string;
  expire: number;
  expireAt: number;
}
export type LoginData = TokenData & {
  accountInfo: { accountId: string; accountIdV1?: string };
};
export interface RefreshInfo {
  expire: number;
  expireAt: number;
  refreshToken: string;
}
export interface TokenData {
  accessInfo: AccessInfo;
  refreshInfo: RefreshInfo;
}
