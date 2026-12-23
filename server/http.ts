import type { Express, Request, Response, NextFunction } from "express";

function allowedOrigins() {
  return new Set([
    "https://sqahia.github.io",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    ...(process.env.PODCAST_ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean),
  ]);
}

function isAllowedOrigin(origin: string) {
  return allowedOrigins().has(origin);
}

export function registerPodcastCors(app: Express) {
  app.set("trust proxy", true);
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && !isAllowedOrigin(origin)) {
      return res.status(403).json({ error: "この接続元からのAPIアクセスは許可されていません" });
    }
    if (origin && isAllowedOrigin(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Upload-Offset, Authorization, X-SQAHIA-Request");
      res.setHeader("Access-Control-Expose-Headers", "Content-Length, Content-Range");
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      return origin && isAllowedOrigin(origin) ? res.sendStatus(204) : res.sendStatus(403);
    }
    if (!["GET", "HEAD"].includes(req.method) && req.headers["x-sqahia-request"] !== "1") {
      return res.status(403).json({ error: "リクエスト検証ヘッダーがありません" });
    }
    next();
  });
}

export function registerManagedStorageProxy(app: Express) {
  app.get(["/manus-storage/*", "/api/podcast/media/file/*"], async (req, res) => {
    const params = req.params as unknown as Record<string, string>;
    const key = String(params["0"] || "").replace(/^\/+/, "");
    const base = (process.env.BUILT_IN_FORGE_API_URL || process.env.MANUS_API_URL || "").replace(/\/+$/, "");
    const apiKey = process.env.BUILT_IN_FORGE_API_KEY || process.env.MANUS_API_KEY;
    if (!key || !base || !apiKey) return res.status(404).type("text").send("Storage resource not found");

    try {
      const url = new URL("v1/storage/presign/get", `${base}/`);
      url.searchParams.set("path", decodeURIComponent(key));
      const response = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (!response.ok) return res.status(502).type("text").send("Storage backend error");
      const result = await response.json() as { url?: string };
      if (!result.url) return res.status(502).type("text").send("Empty signed URL");
      res.setHeader("Cache-Control", "no-store");
      return res.redirect(307, result.url);
    } catch {
      return res.status(502).type("text").send("Storage proxy error");
    }
  });
}
