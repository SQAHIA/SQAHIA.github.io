const configuredBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredBaseUrl;

export function apiUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function mediaUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const storagePrefix = "/manus-storage/";
  return apiUrl(normalizedPath.startsWith(storagePrefix) ? `/api/podcast/media/file/${normalizedPath.slice(storagePrefix.length)}` : normalizedPath);
}

export function apiFetch(path: string, options?: RequestInit) {
  const method = (options?.method || "GET").toUpperCase();
  const headers = new Headers(options?.headers || {});
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) headers.set("X-SQAHIA-Request", "1");
  return fetch(apiUrl(path), { ...options, headers, credentials: "include" });
}
