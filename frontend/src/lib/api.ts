const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    message: string;
    code?: string;
    issues?: { path: string; message: string }[];
  };
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === false &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error &&
    typeof value.error.message === "string"
  );
}

function isApiSuccess<T>(value: unknown): value is ApiResponse<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === true &&
    "data" in value
  );
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(init.headers);
    if (
      !(typeof FormData !== "undefined" && init.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Network request failed";
    throw new ApiRequestError(message, 0);
  }

  const responseText = await response.text();
  let body: unknown;
  if (responseText) {
    try {
      body = JSON.parse(responseText) as unknown;
    } catch {
      if (!response.ok) {
        throw new ApiRequestError(
          `Request failed (${response.status})`,
          response.status,
        );
      }
      throw new ApiRequestError(
        "The server returned an invalid response",
        response.status,
      );
    }
  }
  if (!response.ok) {
    if (isApiError(body)) {
      throw new ApiRequestError(
        body.error.message,
        response.status,
        body.error.code,
      );
    }
    throw new ApiRequestError(
      `Request failed (${response.status})`,
      response.status,
    );
  }
  if (!isApiSuccess<T>(body)) {
    throw new ApiRequestError(
      "The server returned an invalid response",
      response.status,
    );
  }
  return body.data;
}
