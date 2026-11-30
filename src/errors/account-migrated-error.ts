import { FitDaysApiError } from './api-error.js'

/**
 * Thrown by `FitDaysClient` when the account was moved to the FitDays 2.0
 * backend, which this major version of the SDK does not support.
 */
export class FitDaysAccountMigratedError extends FitDaysApiError {
  constructor(code: number, response: unknown) {
    super(code, response, 'Account migrated to FitDays 2.0, which fitdays-api 1.x does not support: upgrade to fitdays-api 2')
    this.name = 'FitDaysAccountMigratedError'
  }
}
