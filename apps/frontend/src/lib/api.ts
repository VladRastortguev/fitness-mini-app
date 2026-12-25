const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:3000/api/v1"
).replace(/\/+$/, "");

interface ApiRequestOptions {
  method?: string;
  accessToken?: string;
  body?: unknown;
}

interface ApiErrorResponse {
  message?: string | string[];
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  const response = await fetch(
    `${API_BASE_URL}${path}`,
    {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
    },
  );

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    let message = `HTTP error ${response.status}`;

    if (
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload
    ) {
      const errorPayload = payload as ApiErrorResponse;

      if (typeof errorPayload.message === "string") {
        message = errorPayload.message;
      } else if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(", ");
      }
    }

    throw new Error(message);
  }

  return payload as T;
}

export { API_BASE_URL };