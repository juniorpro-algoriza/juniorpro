"use server";
import { cookies, headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import {
  AvailableMethods,
  FetchOptions,
  HttpMethod,
  Path,
  SuccessResponse,
} from "@server/types";
import { ApiError } from "./errors";

// Language sent to the API on every request. The app is English-only today;
// switch to "ar" (e.g. from a locale cookie) when Arabic UI ships.
const API_LANGUAGE = "en-US";

// Server-side fetch wrapper
export const createServerFetch = async (isFormData?: boolean) => {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  return async (url: string, options: RequestInit = {}) => {
    const requestHeaders = new Headers(options.headers);
    if (!isFormData) {
      requestHeaders.set("Content-Type", "application/json");
    }
    requestHeaders.set("Accept", "application/json");
    requestHeaders.set("Accept-Language", API_LANGUAGE);

    if (token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }

    return fetch(`${process.env.API_ROOT_URL || ""}${url}`, {
      ...options,
      headers: requestHeaders,
      cache: "no-store",
    });
  };
};

// Client-side fetch wrapper
export const createClientFetch = async (isFormData?: boolean) => {
  return async (url: string, options: RequestInit = {}) => {
    const requestHeaders = new Headers(options.headers);
    if (!isFormData) {
      requestHeaders.set("Content-Type", "application/json");
    }
    requestHeaders.set("Accept", "application/json");
    requestHeaders.set("Accept-Language", API_LANGUAGE);

    // Get token from client-side cookie (more robust parsing)
    const token = getCookie("auth_token");

    if (token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }

    return fetch(`${process.env.API_ROOT_URL || ""}${url}`, {
      ...options,
      headers: requestHeaders,
    });
  };
};

// Helper function for client-side cookie parsing
const getCookie = (name: string): string | undefined => {
  if (typeof document === "undefined") return undefined;

  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);

  if (parts.length === 2) {
    return parts.pop()?.split(";").shift();
  }

  return undefined;
};

// Strictly typed fetch function - THROWS ApiError on failure
export const customFetch = async <P extends Path, M extends HttpMethod>(
  url: P,
  options: M extends AvailableMethods<P> ? FetchOptions<P, M> : never,
  isServer?: boolean
): Promise<SuccessResponse<P, M> | null> => {
  // Auto-detect environment if not specified
  const serverSide = isServer ?? typeof window === "undefined";

  try {
    const isFormData = "data" in options && options.data instanceof FormData;
    const fetchFn = serverSide
      ? await createServerFetch(isFormData)
      : await createClientFetch(isFormData);

    let finalUrl = url as string;

    // Handle path parameters
    if ("path" in options && options.path) {
      Object.entries(options.path).forEach(([key, value]) => {
        finalUrl = finalUrl.replace(`{${key}}`, String(value));
      });
    }

    // Handle query parameters
    if ("params" in options && options.params) {
      const searchParams = new URLSearchParams();
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        finalUrl += `?${queryString}`;
      }
    }

    // Prepare fetch options
    const fetchOptions: RequestInit = {
      method: options.method,
      headers: options.headers,
    };

    // Add body for methods that support it
    if ("data" in options && options.data) {
      if (options.data instanceof FormData) {
        fetchOptions.body = options.data;
      } else {
        fetchOptions.body = JSON.stringify(options.data);
      }
    }

    const response = await fetchFn(finalUrl, fetchOptions);

    // Handle 401 Unauthorized
    if (!response.ok && response.status === 401) {
      if (serverSide) {
        // Server-side redirect to logout route
        const headersList = await headers();
        const currentPath = headersList.get("x-pathname") || "/";
        redirect(
          `/api/auth/logout?redirect=${encodeURIComponent(`/auth/login?redirect=${encodeURIComponent(currentPath)}`)}`
        );
      } else {
        document.cookie = "auth_token=; Max-Age=0; path=/";
        document.cookie = "user_type=; Max-Age=0; path=/";

        // Client-side redirect
        const currentPath = window.location.pathname + window.location.search;
        window.location.href = `/auth/login?redirect=${encodeURIComponent(currentPath)}`;
      }
    }

    // Handle other errors
    if (!response.ok) {
      if (options.graceful404 && response.status === 404) {
        return null;
      }

      let errJson: Record<string, unknown> = {};

      // Try to parse error response
      try {
        errJson = await response.json();
      } catch {
        // ignore if no valid JSON
      }

      // Some older routes answer 400 INVALID_EMAIL_OR_PASSWORD instead of 403,
      // both for deactivated accounts and for plain role-authorization
      // failures. Treat it as a 403 and do not sign the user out.
      const status =
        response.status === 400 && errJson?.code === "INVALID_EMAIL_OR_PASSWORD"
          ? 403
          : response.status;

      const apiError = new ApiError(
        status,
        response.statusText,
        (errJson?.errorMessage ||
          errJson?.message ||
          errJson?.error ||
          errJson?.detail) as string | undefined,
        errJson?.code as string | undefined,
        errJson
      );

      // Log detailed error info for debugging
      const baseUrl = process.env.API_ROOT_URL || "";
      console.error("API Error:", {
        status: response.status,
        statusText: response.statusText,
        endpoint: `${baseUrl}${finalUrl}`,
        method: options.method,
        errorMessage: apiError.errorMessage,
        code: apiError.code,
        details: errJson,
      });

      throw apiError;
    }

    const data = await response.json();
    return data;
  } catch (err) {
    // Let Next.js control-flow errors through: the 401 redirect() above is
    // thrown inside this try and must not be wrapped as a normal error.
    unstable_rethrow(err);

    // If it's already an ApiError, serialize it as a plain Error with JSON message
    if (err instanceof ApiError) {
      // Serialize the error so it can cross server/client boundary
      throw new Error(
        JSON.stringify({
          status: err.status,
          statusText: err.statusText,
          errorMessage: err.errorMessage,
          code: err.code,
          details: err.details,
        })
      );
    }

    console.error("Error fetching data:", err);

    // Wrap unexpected errors
    throw new Error(
      JSON.stringify({
        status: 500,
        statusText: "Network or unexpected error",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
      })
    );
  }
};
