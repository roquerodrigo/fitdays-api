/** The account that logged in. */
export interface AccountInfo {
  accountId: string;
  activeAccountUserId: string;
  adminAccountUserId: string;
  /** Unix seconds. */
  createdAt: number;
  extendInfo?: {
    accountIdV1?: string;
    countryId?: string;
    languageId?: string;
    lastLoginAt?: number;
    passwordUpdateRemindNextAt?: number;
  };
  username: string;
}
/** A person (profile) under the account. */
export interface AccountUser {
  accountUserId: string;
  createdAt: number;
  isAdmin: 0 | 1;
  nickname: string;
  shortId: number;
  type: number;
  updatedAt: number;
}
