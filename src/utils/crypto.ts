import { createHash, randomUUID } from 'node:crypto';

import { LEGACY_PASSWORD_SALT } from '../constants/password.js';

export const md5Hex = (input: string): string =>
  createHash('md5').update(input, 'utf8').digest('hex');

/**
 * The second MD5 must be fed the UPPERCASE hex of the first — feeding the
 * lowercase variant produces a different (and rejected) hash.
 */
const doubleMd5 = (input: string): string => md5Hex(md5Hex(input).toUpperCase()).toUpperCase();

/** Password digest sent as `passwordHash` on login. */
export const hashPassword = (plaintext: string): string => doubleMd5(plaintext);

/** Pre-2.0 salted digest sent as `passwordHashV1` on login, so migrated accounts keep working. */
export const hashLegacyPassword = (plaintext: string): string =>
  doubleMd5(plaintext + LEGACY_PASSWORD_SALT);

export const newClientId = (): string => md5Hex(randomUUID()).toUpperCase();
