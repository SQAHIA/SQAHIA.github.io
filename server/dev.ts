import express from "express";
import { createServer as createHttpServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { ensurePodcastSchema } from "./podcast-db";
import { registerAuthRoutes } from "./podcast-auth";
import { registerPodcastApi } from "./podcast-api";
import { registerPodcastCors } from "./http";

const root = path.resolve(import.meta.dirname, "..");

async function startDevServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  registerPodcastCors(app);
  app.use(express.json({ limit: "1mb" }));
  registerAuthRoutes(app);
  registerPodcastApi(app);
  try { await ensurePodcastSchema(); } catch (error) { console.error("Podcast schema initialization failed; the preview will still start", error); }

  const vite = await createViteServer({
    configFile: path.join(root, "vite.config.ts"),
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
  app.use(async (req, res, next) => {
    if (req.method !== "GET") return next();
    try {
      const template = await fs.readFile(path.join(root, "client", "index.html"), "utf-8");
      const html = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(html);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      next(error);
    }
  });

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, "0.0.0.0", () => console.log(`Express + Vite server running on http://localhost:${port}/`));
}

startDevServer().catch(error => { console.error(error); process.exitCode = 1; });
