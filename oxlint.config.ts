import { base } from '@roquerodrigo/lint-config/oxlint';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [base],
  ignorePatterns: ['dist/**'],
});
