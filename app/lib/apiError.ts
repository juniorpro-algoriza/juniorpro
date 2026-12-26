// Error handling shared by server actions and client hooks.
// Decide behaviour from the HTTP status, not from `code`
// (many errors share OPERATION_FAILED). See docs/backend/admin-billing/01-api-basics.md

export interface ApiErrorInfo {
  status: number;
  errorMessage: string;
  code?: string;
  referenceCode?: string | null;
}

/** Serialisable result returned by server actions (errors survive production builds). */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorInfo };

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  referenceCode?: string | null;

  constructor(info: ApiErrorInfo) {
    super(info.errorMessage);
    this.name = "ApiRequestError";
    this.status = info.status;
    this.code = info.code;
    this.referenceCode = info.referenceCode;
    Object.setPrototypeOf(this, ApiRequestError.prototype);
  }
}

export const defaultMessageForStatus = (status: number): string => {
  switch (status) {
    case 400:
      return "Some values are missing or not valid.";
    case 401:
      return "Your session has expired. Please log in again.";
    case 403:
      return "You don't have permission to do this.";
    case 404:
      return "Not found.";
    case 409:
      return "This conflicts with the current data. Please reload and try again.";
    case 422:
      return "This action isn't allowed right now.";
    case 502:
      return "The payment provider can't be reached right now. Please try again.";
    default:
      return "Something went wrong. Please try again.";
  }
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

/** Turns anything thrown by customFetch / server actions into ApiErrorInfo. */
export const parseApiError = (err: unknown): ApiErrorInfo => {
  if (err instanceof ApiRequestError) {
    return {
      status: err.status,
      errorMessage: err.message || defaultMessageForStatus(err.status),
      code: err.code,
      referenceCode: err.referenceCode,
    };
  }

  if (err instanceof Error) {
    try {
      const parsed: unknown = JSON.parse(err.message);
      if (isRecord(parsed) && typeof parsed.status === "number") {
        const details = isRecord(parsed.details) ? parsed.details : {};
        const status = parsed.status;
        const message =
          typeof parsed.errorMessage === "string" ? parsed.errorMessage : "";
        return {
          status,
          errorMessage: message.trim() || defaultMessageForStatus(status),
          code: typeof parsed.code === "string" ? parsed.code : undefined,
          referenceCode:
            typeof details.referenceCode === "string"
              ? details.referenceCode
              : null,
        };
      }
    } catch {
      // not a serialised ApiError
    }
  }

  return { status: 500, errorMessage: defaultMessageForStatus(500) };
};

/**
 * Client side: builds an ApiRequestError from a failed response of our own
 * upload route handlers (app/api/...), which return `{ error: <API body> }`
 * with the API's status. The API body is usually its JSON error.
 */
export const apiErrorFromResponse = async (
  response: Response
): Promise<ApiRequestError> => {
  const status = response.status;
  let errorMessage = "";
  let code: string | undefined;
  let referenceCode: string | null = null;

  try {
    const body: unknown = await response.json();
    const raw = isRecord(body) ? body.error : undefined;
    let apiBody: unknown = raw;
    if (typeof raw === "string") {
      try {
        apiBody = JSON.parse(raw);
      } catch {
        apiBody = raw;
      }
    }
    if (isRecord(apiBody)) {
      if (typeof apiBody.errorMessage === "string")
        errorMessage = apiBody.errorMessage;
      if (typeof apiBody.code === "string") code = apiBody.code;
      if (typeof apiBody.referenceCode === "string")
        referenceCode = apiBody.referenceCode;
    }
  } catch {
    // body isn't JSON: fall back to the status text below
  }

  return new ApiRequestError({
    status,
    errorMessage: errorMessage.trim() || defaultMessageForStatus(status),
    code,
    referenceCode,
  });
};

/** Client side: returns data or throws ApiRequestError. */
export const unwrap = <T>(result: ActionResult<T>): T => {
  if (result.ok) return result.data;
  throw new ApiRequestError(result.error);
};

/** User-facing text, with the reference code for server errors. */
export const getErrorMessage = (err: unknown): string => {
  const info = parseApiError(err);
  if (info.status >= 500 && info.status !== 502 && info.referenceCode) {
    return `${info.errorMessage} (Ref: ${info.referenceCode})`;
  }
  return info.errorMessage;
};

export const getErrorStatus = (err: unknown): number =>
  parseApiError(err).status;
