import type { Region, RegionLocale } from '../types/client.js';

export const APP = 'Fitdays2';
export const APP_PACKAGE = 'cn.fitdays.fitdays';
export const APP_VER = '2.0.4';
export const DEFAULT_DEVICE_MODEL = 'Pixel 8';
export const DEVICE_OS = 'android';
export const USER_AGENT = `Fitdays/${APP_VER}`;

export const REGION_HOSTS: Record<Region, string> = {
  cn: 'https://cn-api.fitdays.com',
  eu: 'https://eu-api.fitdays.com',
  us: 'https://us-api.fitdays.com',
};

export const REGION_LOCALES: Record<Region, RegionLocale> = {
  cn: {
    country: 'CN',
    language: 'zh',
  },
  eu: {
    country: 'US',
    language: 'en',
  },
  us: {
    country: 'US',
    language: 'en',
  },
};

/** Largest page the SDK asks for when it walks every page of a list. */
export const PAGE_SIZE = 100;

export const ACCESS_TOKEN_INVALID_CODE = 10604;
export const REFRESH_TOKEN_INVALID_CODE = 10605;
