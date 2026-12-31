import type {
  ApiErrorPayload,
  DailyReadingsResponse,
  GlucoseReading,
  PaginatedReadingsResponse,
  PublicUser,
  ReportResponse,
  TimeSlot,
} from '@/types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string>;

  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let payload: ApiErrorPayload = {};
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // Non-JSON error response
    }
    throw new ApiError(
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? `Request failed (${response.status}).`,
      payload.error?.details,
    );
  }

  return (await response.json()) as T;
}

export interface ReadingListParams {
  date?: string;
  from?: string;
  to?: string;
  slot?: TimeSlot | '';
  search?: string;
  sort?: 'newest' | 'oldest' | 'highest' | 'lowest';
  page?: number;
  limit?: number;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const api = {
  auth: {
    me: () => request<{ user: PublicUser }>('/auth/me'),
    login: (body: { email: string; password: string }) =>
      request<{ user: PublicUser; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    register: (body: { name: string; email: string; password: string }) =>
      request<{ user: PublicUser; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => request<{ success: boolean }>('/auth/logout', { method: 'POST' }),
  },
  readings: {
    list: (params: ReadingListParams = {}) =>
      request<PaginatedReadingsResponse>(
        `/readings${buildQuery({
          date: params.date,
          from: params.from,
          to: params.to,
          slot: params.slot,
          search: params.search,
          sort: params.sort,
          page: params.page,
          limit: params.limit,
        })}`,
      ),
    byDate: (date: string) => request<DailyReadingsResponse>(`/readings/date/${date}`),
    create: (body: {
      readingDate: string;
      timeSlot: TimeSlot;
      valueMgDl: number;
      notes?: string | null;
    }) =>
      request<{ reading: GlucoseReading }>('/readings', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: string,
      body: {
        readingDate?: string;
        timeSlot?: TimeSlot;
        valueMgDl?: number;
        notes?: string | null;
      },
    ) =>
      request<{ reading: GlucoseReading }>(`/readings/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/readings/${id}`, {
        method: 'DELETE',
      }),
    exportCsvUrl: (params: Omit<ReadingListParams, 'page' | 'limit' | 'sort'> = {}) =>
      `${API_BASE}/readings/export${buildQuery({
        date: params.date,
        from: params.from,
        to: params.to,
        slot: params.slot,
        search: params.search,
      })}`,
  },
  reports: {
    daily: (date?: string) =>
      request<{ report: ReportResponse }>(`/reports/daily${buildQuery({ date })}`),
    monthToDate: (asOf?: string) =>
      request<{ report: ReportResponse }>(`/reports/month-to-date${buildQuery({ asOf })}`),
    previousMonth: (asOf?: string) =>
      request<{ report: ReportResponse }>(`/reports/previous-month${buildQuery({ asOf })}`),
  },
};
