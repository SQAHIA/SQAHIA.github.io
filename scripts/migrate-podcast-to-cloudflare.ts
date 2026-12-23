import mysql from "mysql2/promise";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

type Row = Record<string, any>;
const OUT = resolve(process.env.SAIR_MIGRATION_DIR || "migration-output");
const apply = process.argv.includes("--apply");
const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(name + " is required");
  return value;
};
const sql = (v: unknown): string => {
  if (v == null) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("Non-finite number in source data");
    return String(v);
  }
  return "'" + String(v).replace(/'/g, "''").replace(/\0/g, "") + "'";
};
const date = (v: unknown) => {
  if (v == null || v === "") return null;
  const raw = String(v);
  const parsed = new Date(raw.includes("T") ? raw : raw.replace(" ", "T") + "Z");
  if (!Number.isFinite(parsed.getTime())) throw new Error("Invalid source date: " + raw);
  return parsed.toISOString();
};

async function main() {
  await mkdir(OUT, { recursive: true });
  const db = await mysql.createConnection({
    uri: required("DATABASE_URL"),
    connectTimeout: 15000,
    dateStrings: true,
  });
  try {
    const [shows] = await db.query<Row[]>("SELECT * FROM podcast_shows ORDER BY id");
    const [media] = await db.query<Row[]>("SELECT * FROM podcast_media ORDER BY id");
    const [episodes] = await db.query<Row[]>("SELECT * FROM podcast_episodes ORDER BY id");
    const mediaById = new Map(media.map((m) => [Number(m.id), m]));
    const showIds = new Set(shows.map((s) => Number(s.id)));

    for (const m of media) {
      const key = String(m.storageKey || "");
      if (!/^public\/podcast\/[a-f0-9-]+\.(mp3|wav)$/i.test(key)) {
        throw new Error("Unexpected storage key for media id=" + m.id);
      }
      if (!["audio/mpeg", "audio/wav", "audio/x-wav"].includes(String(m.mimeType).toLowerCase())) {
        throw new Error("Unsupported media MIME type for media id=" + m.id);
      }
      const size = Number(m.sizeBytes);
      if (!Number.isSafeInteger(size) || size <= 0) {
        throw new Error("Invalid media size for media id=" + m.id);
      }
    }
    for (const e of episodes) {
      if (!showIds.has(Number(e.showId)) || !mediaById.has(Number(e.mediaId))) {
        throw new Error("Broken relation found in source episode id=" + e.id);
      }
    }

    const manifest = {
      exportedAt: new Date().toISOString(),
      mode: "metadata-only; audio remains in existing Manus Managed Storage",
      counts: { shows: shows.length, media: media.length, episodes: episodes.length },
      shows,
      media,
      episodes,
    };
    await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

    const statements: string[] = [];
    for (const s of shows) {
      statements.push("INSERT INTO podcast_shows(id,slug,name,description,coverImageUrl,category,creator,status,createdAt,updatedAt) VALUES(" +
        [s.id,s.slug,s.name,s.description,s.coverImageUrl,s.category,s.creator,s.status,date(s.createdAt),date(s.updatedAt)].map(sql).join(",") + ");");
    }
    for (const m of media) {
      statements.push("INSERT INTO podcast_media(id,storageKey,stableUrl,originalName,mimeType,sizeBytes,durationSeconds,createdAt) VALUES(" +
        [m.id,m.storageKey,m.stableUrl,m.originalName,m.mimeType,Number(m.sizeBytes),m.durationSeconds,date(m.createdAt)].map(sql).join(",") + ");");
    }
    for (const e of episodes) {
      statements.push("INSERT INTO podcast_episodes(id,showId,title,description,episodeNumber,category,thumbnailUrl,mediaId,publishAt,status,playCount,createdAt,updatedAt) VALUES(" +
        [e.id,e.showId,e.title,e.description,e.episodeNumber,e.category,e.thumbnailUrl,e.mediaId,e.publishAt ? date(e.publishAt) : null,e.status,Number(e.playCount || 0),date(e.createdAt),date(e.updatedAt)].map(sql).join(",") + ");");
    }
    // Do not transfer an active broadcast or ephemeral listener sessions.
    statements.push("UPDATE podcast_broadcast SET episodeId=NULL,status='off_air',startedAt=NULL,updatedAt=datetime('now') WHERE id=1;");
    const importPath = join(OUT, "import-d1.sql");
    await writeFile(importPath, statements.join("\n") + "\n", "utf8");

    console.log("Source export complete:", manifest.counts);
    console.log("Audio objects are NOT copied or deleted; their Manus storage keys are retained.");
    console.log("SQL export:", importPath);
    if (!apply) {
      console.log("Dry run only. Review manifest.json and import-d1.sql. No Cloudflare resources were changed.");
      return;
    }

    // This command intentionally targets the isolated staging database in wrangler.toml.
    // Run only once against a newly-created, empty D1 database.
    const config = "cloudflare/sair-worker/wrangler.toml";
    execFileSync("npx", ["wrangler@4", "d1", "execute", "sqahia-sair", "--remote", "--file", "cloudflare/sair-worker/schema.sql", "--config", config], { stdio: "inherit" });
    execFileSync("npx", ["wrangler@4", "d1", "execute", "sqahia-sair", "--remote", "--file", importPath, "--config", config], { stdio: "inherit" });
    console.log("D1 metadata import complete. Broadcast is off_air. Source MySQL and Manus media were not modified.");
  } finally {
    await db.end();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
