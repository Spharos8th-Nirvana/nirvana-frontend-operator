import "server-only";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class BackendConfigurationError extends Error {}

function getBackendBaseUrl(): string {
  const baseUrl = process.env.BACKEND_API_BASE_URL;

  if (!baseUrl) {
    throw new BackendConfigurationError("BACKEND_API_BASE_URL is not configured.");
  }

  return baseUrl;
}

export async function serverApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let url: URL;
  try {
    url = new URL(path, getBackendBaseUrl());
  } catch {
    throw new BackendConfigurationError("BACKEND_API_BASE_URL is missing or invalid.");
  }

  if (
    url.username ||
    url.password ||
    (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
  ) {
    throw new BackendConfigurationError("BACKEND_API_BASE_URL must use HTTPS or local HTTP.");
  }

  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const response = await fetch(url, {
    ...init,
    cache: init.cache ?? "no-store",
    headers,
  });

  if (!response.ok) {
    const payload: { error?: { code?: unknown } } | null = await response.json().catch(() => null);
    const code = payload?.error?.code;
    throw new ApiError(
      "Backend API request failed.",
      response.status,
      typeof code === "string" ? code : undefined,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
