const configuredBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredBaseUrl;

export function apiUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/") ? path : "/" + path;
  return API_BASE_URL + normalizedPath;
}

export function mediaUrl(path: string) {
  return apiUrl(path);
}

const TOKEN_KEY = "sqahia-podcast-token";

// github.io と workers.dev は別サイトのため、Cookieが遮断されても使えるようトークンも保持する
export function setAuthToken(token: string | null) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export function authToken() {
  return typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY);
}

export function apiFetch(path: string, options?: RequestInit) {
  const method = (options?.method || "GET").toUpperCase();
  const headers = new Headers(options?.headers || {});
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) headers.set("X-SQAHIA-Request", "1");
  const token = authToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(apiUrl(path), { ...options, headers, credentials: "include" });
}
