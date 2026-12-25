const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api/v1';

export type ApiError = {
  code: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
};

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: ApiError['details'];

  constructor(status: number, body: ApiError) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | Array<string | number> | undefined>;
};

let csrfToken: string | null = null;

/** Reads a fresh CSRF token from the API and keeps it in memory. */
export async function fetchCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, {
      code: 'CSRF_UNAVAILABLE',
      message: 'Could not start a secure session.',
    });
  }
  const data = (await response.json()) as { csrfToken?: string };
  if (!data.csrfToken) {
    throw new ApiRequestError(500, {
      code: 'CSRF_UNAVAILABLE',
      message: 'Could not start a secure session.',
    });
  }
  csrfToken = data.csrfToken;
  return csrfToken;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${API_BASE_URL}${path}`, window.location.origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  // Legacy callers may still pass a token string. Authentication now uses
  // httpOnly cookies, so only a real bearer token is forwarded.
  if (options.token && options.token !== 'cookie') {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if (!csrfToken) {
      await fetchCsrfToken();
    }
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(buildUrl(path, options.query), {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!response.ok) {
    let body: ApiError = { code: 'HTTP_ERROR', message: response.statusText };
    try {
      const parsed = (await response.json()) as { error?: ApiError };
      if (parsed.error) body = parsed.error;
    } catch {
      // Keep the fallback body.
    }
    throw new ApiRequestError(response.status, body);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
