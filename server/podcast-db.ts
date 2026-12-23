import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";

export type ShowStatus = "draft" | "published" | "archived";
export type EpisodeStatus = "draft" | "private" | "published" | "archived";

export interface PodcastShow {
  id: number;
  slug: string;
  name: string;
  description: string;
  coverImageUrl: string | null;
  category: string;
  creator: string;
  status: ShowStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PodcastMedia {
  id: number;
  storageKey: string;
  stableUrl: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  createdAt: string;
}

export interface PodcastEpisode {
  id: number;
  showId: number;
  showSlug?: string;
  showName?: string;
  title: string;
  description: string;
  episodeNumber: number | null;
  category: string;
  thumbnailUrl: string | null;
  mediaId: number;
  publishAt: string | null;
  status: EpisodeStatus;
  playCount: number;
  createdAt: string;
  updatedAt: string;
  media?: PodcastMedia;
}

const pool: Pool | null = process.env.DATABASE_URL
  ? mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 8,
      waitForConnections: true,
      connectTimeout: 10_000,
      dateStrings: true,
    })
  : null;

export function getPodcastPool(): Pool {
  if (!pool) throw new Error("DATABASE_URL is not configured");
  return pool;
}

export async function ensurePodcastSchema() {
  if (!pool) {
    console.warn("Podcast CMS disabled: DATABASE_URL is not configured");
    return;
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_shows (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(120) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      coverImageUrl VARCHAR(2048) NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Special',
      creator VARCHAR(255) NOT NULL,
      status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX idx_podcast_shows_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_media (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      storageKey VARCHAR(512) NOT NULL UNIQUE,
      stableUrl VARCHAR(2048) NOT NULL,
      originalName VARCHAR(255) NOT NULL,
      mimeType VARCHAR(100) NOT NULL,
      sizeBytes BIGINT UNSIGNED NOT NULL,
      durationSeconds INT UNSIGNED NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_podcast_media_created (createdAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_episodes (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      showId INT UNSIGNED NOT NULL,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      episodeNumber INT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Special',
      thumbnailUrl VARCHAR(2048) NULL,
      mediaId INT UNSIGNED NOT NULL,
      publishAt DATETIME(3) NULL,
      status ENUM('draft','private','published','archived') NOT NULL DEFAULT 'draft',
      playCount BIGINT UNSIGNED NOT NULL DEFAULT 0,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      CONSTRAINT fk_podcast_episode_show FOREIGN KEY (showId) REFERENCES podcast_shows(id),
      CONSTRAINT fk_podcast_episode_media FOREIGN KEY (mediaId) REFERENCES podcast_media(id),
      INDEX idx_podcast_episode_public (showId, status, publishAt),
      INDEX idx_podcast_episode_updated (updatedAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_broadcast (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      episodeId INT UNSIGNED NULL,
      status ENUM('off_air','on_air') NOT NULL DEFAULT 'off_air',
      startedAt DATETIME(3) NULL,
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      CONSTRAINT fk_podcast_broadcast_episode FOREIGN KEY (episodeId) REFERENCES podcast_episodes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`INSERT IGNORE INTO podcast_broadcast (id, status) VALUES (1, 'off_air')`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_epg (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      content LONGTEXT NOT NULL,
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(
    "INSERT IGNORE INTO podcast_epg (id, content) VALUES (1, ?)",
    ["# S-AIR EPG v1\n# 1行につき1番組を記述します。\n# DATE|START|END|TITLE|DESCRIPTION|GENRE\n# 日付: YYYY-MM-DD / 時刻: HH:MM"],
  );
  await pool.query(`
    CREATE TABLE IF NOT EXISTS podcast_presence (
      clientId VARCHAR(80) NOT NULL PRIMARY KEY,
      lastSeenAt DATETIME(3) NOT NULL,
      INDEX idx_podcast_presence_last_seen (lastSeenAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

function slugify(value: string) {
  const slug = value.trim().toLowerCase().normalize("NFKC")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
  return slug || `show-${Date.now()}`;
}

async function uniqueSlug(base: string, ignoreId?: number) {
  const db = getPodcastPool();
  const root = slugify(base);
  for (let i = 0; i < 100; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT id FROM podcast_shows WHERE slug = ? ${ignoreId ? "AND id <> ?" : ""} LIMIT 1`,
      ignoreId ? [candidate, ignoreId] : [candidate],
    );
    if (!rows.length) return candidate;
  }
  throw new Error("Could not allocate a unique show slug");
}

function mapShow(row: RowDataPacket): PodcastShow {
  return row as unknown as PodcastShow;
}

function mapMedia(row: RowDataPacket | Record<string, any>): PodcastMedia {
  return { ...row, sizeBytes: Number(row.sizeBytes), durationSeconds: row.durationSeconds == null ? null : Number(row.durationSeconds) } as PodcastMedia;
}

function mapEpisode(row: RowDataPacket): PodcastEpisode {
  return { ...row, id: Number(row.id), showId: Number(row.showId), mediaId: Number(row.mediaId), playCount: Number(row.playCount), episodeNumber: row.episodeNumber == null ? null : Number(row.episodeNumber) } as PodcastEpisode;
}

export async function listShows(includeArchived = true) {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>(
    `SELECT * FROM podcast_shows ${includeArchived ? "" : "WHERE status <> 'archived'"} ORDER BY updatedAt DESC`,
  );
  return rows.map(mapShow);
}

export async function getShowById(id: number) {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>("SELECT * FROM podcast_shows WHERE id = ? LIMIT 1", [id]);
  return rows[0] ? mapShow(rows[0]) : null;
}

export async function getShowBySlug(slug: string, publishedOnly = false) {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>(
    `SELECT * FROM podcast_shows WHERE slug = ? ${publishedOnly ? "AND status = 'published'" : ""} LIMIT 1`,
    [slug],
  );
  return rows[0] ? mapShow(rows[0]) : null;
}

export async function createShow(input: Omit<PodcastShow, "id" | "slug" | "createdAt" | "updatedAt">) {
  const slug = await uniqueSlug(input.name);
  const [result] = await getPodcastPool().execute<ResultSetHeader>(
    `INSERT INTO podcast_shows (slug, name, description, coverImageUrl, category, creator, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [slug, input.name, input.description, input.coverImageUrl, input.category, input.creator, input.status],
  );
  return getShowById(result.insertId);
}

export async function updateShow(id: number, input: Partial<Omit<PodcastShow, "id" | "createdAt" | "updatedAt">>) {
  const current = await getShowById(id);
  if (!current) return null;
  const slug = input.name && input.name !== current.name ? await uniqueSlug(input.name, id) : current.slug;
  const merged = { ...current, ...input, slug };
  await getPodcastPool().execute(
    `UPDATE podcast_shows SET slug=?, name=?, description=?, coverImageUrl=?, category=?, creator=?, status=? WHERE id=?`,
    [merged.slug, merged.name, merged.description, merged.coverImageUrl, merged.category, merged.creator, merged.status, id],
  );
  return getShowById(id);
}

export async function archiveShow(id: number) {
  const [result] = await getPodcastPool().execute<ResultSetHeader>("UPDATE podcast_shows SET status='archived' WHERE id=?", [id]);
  return result.affectedRows > 0;
}

export async function createMedia(input: Omit<PodcastMedia, "id" | "createdAt">) {
  const [result] = await getPodcastPool().execute<ResultSetHeader>(
    `INSERT INTO podcast_media (storageKey, stableUrl, originalName, mimeType, sizeBytes, durationSeconds) VALUES (?, ?, ?, ?, ?, ?)`,
    [input.storageKey, input.stableUrl, input.originalName, input.mimeType, input.sizeBytes, input.durationSeconds],
  );
  const [rows] = await getPodcastPool().query<RowDataPacket[]>("SELECT * FROM podcast_media WHERE id=?", [result.insertId]);
  return rows[0] ? mapMedia(rows[0]) : null;
}

export async function getMediaById(id: number) {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>("SELECT * FROM podcast_media WHERE id=?", [id]);
  return rows[0] ? mapMedia(rows[0]) : null;
}

const episodeSelect = `SELECT e.*, s.slug AS showSlug, s.name AS showName,
  m.storageKey, m.stableUrl, m.originalName, m.mimeType, m.sizeBytes, m.durationSeconds, m.createdAt AS mediaCreatedAt
  FROM podcast_episodes e JOIN podcast_shows s ON s.id=e.showId JOIN podcast_media m ON m.id=e.mediaId`;

function withMedia(row: RowDataPacket) {
  const episode = mapEpisode(row);
  episode.media = mapMedia({ id: row.mediaId, storageKey: row.storageKey, stableUrl: row.stableUrl, originalName: row.originalName, mimeType: row.mimeType, sizeBytes: row.sizeBytes, durationSeconds: row.durationSeconds, createdAt: row.mediaCreatedAt });
  return episode;
}

export async function listEpisodes(options: { publicOnly?: boolean; showId?: number } = {}) {
  const filters: string[] = [];
  const params: unknown[] = [];
  if (options.publicOnly) { filters.push("e.status='published'", "s.status='published'", "(e.publishAt IS NULL OR e.publishAt <= UTC_TIMESTAMP(3))"); }
  if (options.showId) { filters.push("e.showId=?"); params.push(options.showId); }
  const [rows] = await getPodcastPool().query<RowDataPacket[]>(`${episodeSelect} ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""} ORDER BY COALESCE(e.publishAt, e.createdAt) DESC`, params);
  return rows.map(withMedia);
}

export async function getEpisodeById(id: number) {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>(`${episodeSelect} WHERE e.id=? LIMIT 1`, [id]);
  return rows[0] ? withMedia(rows[0]) : null;
}

export async function createEpisode(input: Omit<PodcastEpisode, "id" | "createdAt" | "updatedAt" | "playCount" | "showSlug" | "showName" | "media">) {
  const [result] = await getPodcastPool().execute<ResultSetHeader>(
    `INSERT INTO podcast_episodes (showId,title,description,episodeNumber,category,thumbnailUrl,mediaId,publishAt,status) VALUES (?,?,?,?,?,?,?,?,?)`,
    [input.showId, input.title, input.description, input.episodeNumber, input.category, input.thumbnailUrl, input.mediaId, input.publishAt, input.status],
  );
  return getEpisodeById(result.insertId);
}

export async function updateEpisode(id: number, input: Partial<Omit<PodcastEpisode, "id" | "createdAt" | "updatedAt" | "showSlug" | "showName" | "media">>) {
  const current = await getEpisodeById(id);
  if (!current) return null;
  const merged = { ...current, ...input };
  await getPodcastPool().execute(
    `UPDATE podcast_episodes SET showId=?,title=?,description=?,episodeNumber=?,category=?,thumbnailUrl=?,mediaId=?,publishAt=?,status=? WHERE id=?`,
    [merged.showId, merged.title, merged.description, merged.episodeNumber, merged.category, merged.thumbnailUrl, merged.mediaId, merged.publishAt, merged.status, id],
  );
  return getEpisodeById(id);
}

export async function archiveEpisode(id: number) {
  const [result] = await getPodcastPool().execute<ResultSetHeader>("UPDATE podcast_episodes SET status='archived' WHERE id=?", [id]);
  return result.affectedRows > 0;
}

export async function incrementPlayCount(id: number) {
  await getPodcastPool().execute("UPDATE podcast_episodes SET playCount=playCount+1 WHERE id=?", [id]);
}

export async function getDashboard() {
  const db = getPodcastPool();
  const [[summary]] = await db.query<RowDataPacket[]>(`SELECT
    (SELECT COUNT(*) FROM podcast_shows WHERE status <> 'archived') AS shows,
    (SELECT COUNT(*) FROM podcast_episodes WHERE status='published' AND (publishAt IS NULL OR publishAt <= UTC_TIMESTAMP(3))) AS publishedEpisodes,
    (SELECT COUNT(*) FROM podcast_episodes WHERE status='draft') AS draftEpisodes,
    (SELECT COALESCE(SUM(m.sizeBytes),0) FROM podcast_media m) AS totalBytes,
    (SELECT COALESCE(SUM(playCount),0) FROM podcast_episodes) AS totalPlays`);
  const recent = await listEpisodes({});
  return { shows: Number(summary.shows), publishedEpisodes: Number(summary.publishedEpisodes), draftEpisodes: Number(summary.draftEpisodes), totalBytes: Number(summary.totalBytes), totalPlays: Number(summary.totalPlays), recent: recent.slice(0, 8) };
}

export type BroadcastStatus = "off_air" | "on_air";
export type PodcastBroadcast = { status: BroadcastStatus; episodeId: number | null; startedAt: string | null; startedAtUnixMs: number | null; serverUnixMs: number; listeners: number };

export async function getBroadcast(): Promise<PodcastBroadcast> {
  const db = getPodcastPool();
  await db.execute("DELETE FROM podcast_presence WHERE lastSeenAt < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 30 SECOND)");
  const [[row]] = await db.query<RowDataPacket[]>("SELECT status, episodeId, startedAt FROM podcast_broadcast WHERE id=1");
  const [[count]] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS listeners FROM podcast_presence WHERE lastSeenAt >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 30 SECOND)");
  const startedAt = row?.startedAt ? new Date(`${String(row.startedAt).replace(" ", "T")}Z`).toISOString() : null;
  return { status: row?.status === "on_air" ? "on_air" : "off_air", episodeId: row?.episodeId == null ? null : Number(row.episodeId), startedAt, startedAtUnixMs: startedAt ? Date.parse(startedAt) : null, serverUnixMs: Date.now(), listeners: Number(count?.listeners || 0) };
}

export async function startBroadcast(episodeId: number) {
  const episode = await getEpisodeById(episodeId);
  if (!episode || episode.status !== "published" || !episode.showSlug) return null;
  await getPodcastPool().execute("UPDATE podcast_broadcast SET episodeId=?, status='on_air', startedAt=UTC_TIMESTAMP(3) WHERE id=1", [episodeId]);
  return getBroadcast();
}

export async function stopBroadcast() {
  await getPodcastPool().execute("UPDATE podcast_broadcast SET status='off_air', episodeId=NULL, startedAt=NULL WHERE id=1");
  return getBroadcast();
}

export async function touchPodcastPresence(clientId: string) {
  await getPodcastPool().execute("INSERT INTO podcast_presence (clientId, lastSeenAt) VALUES (?, UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE lastSeenAt=UTC_TIMESTAMP(3)", [clientId]);
  return getBroadcast();
}

export async function getEpgText() {
  const [rows] = await getPodcastPool().query<RowDataPacket[]>("SELECT content FROM podcast_epg WHERE id=1 LIMIT 1");
  return typeof rows[0]?.content === "string" ? rows[0].content : "# S-AIR EPG v1\\n# DATE|START|END|TITLE|DESCRIPTION|GENRE";
}

export async function saveEpgText(content: string) {
  await getPodcastPool().execute(
    "INSERT INTO podcast_epg (id, content) VALUES (1, ?) ON DUPLICATE KEY UPDATE content=VALUES(content)",
    [content],
  );
  return getEpgText();
}

export { slugify };
