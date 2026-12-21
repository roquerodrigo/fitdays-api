import type { ApiResponse } from '../types/api.js';

import { isRecord } from './is-record.js';

/** Checks the envelope only: the type of `data` is what the caller expects from the endpoint. */
export const isApiResponse = <T>(value: unknown): value is ApiResponse<T> =>
  isRecord(value) && typeof value.code === 'number';
