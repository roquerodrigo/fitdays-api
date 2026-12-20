export interface ApiResponse<T> {
  code: number;
  data: T;
  msg?: string;
}

export interface Page<T> {
  list: T[];
  page: { current: number; pages: number; size: number; total: number };
}

export interface PageOptions {
  /** 1-based. Defaults to 1. */
  page?: number;
  pageSize?: number;
}
