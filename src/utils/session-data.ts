import type { LoginData, TokenData } from '../types/auth.js';

const fieldOf = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;

const hasText = (value: unknown): boolean => typeof value === 'string' && value.length > 0;

/** The server answers with JSON it does not guarantee: a token response counts once both tokens are there. */
export const hasTokens = (data: unknown): data is TokenData =>
  hasText(fieldOf(fieldOf(data, 'accessInfo'), 'accessToken')) &&
  hasText(fieldOf(fieldOf(data, 'refreshInfo'), 'refreshToken'));

export const hasLoginData = (data: unknown): data is LoginData =>
  hasTokens(data) && hasText(fieldOf(fieldOf(data, 'accountInfo'), 'accountId'));
