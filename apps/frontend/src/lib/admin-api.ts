const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:3000/api/v1"
).replace(/\/+$/, "");

interface RequestOptions {
  method?: string;
  body?: unknown;
}

export async function adminApi<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await fetch(
    `${API_BASE_URL}${path}`,
    {
      method: options.method ?? "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body:
        options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof data?.message === "string"
        ? data.message
        : `HTTP ${response.status}`;

    throw new Error(message);
  }

  return data as T;
}

export function startAdminLogin(): void {
  window.location.assign(
    `${API_BASE_URL}/admin-auth/login`,
  );
}