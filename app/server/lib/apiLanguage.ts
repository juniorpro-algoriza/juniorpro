// Plain module (no "use server"): shared by customFetch and the API route
// handlers that proxy file uploads.
// Language sent to the API on every request; the API returns errorMessage in
// it. The app is English-only today; switch to "ar" (e.g. from a locale
// cookie) when Arabic UI ships.
export const API_LANGUAGE = "en-US";
