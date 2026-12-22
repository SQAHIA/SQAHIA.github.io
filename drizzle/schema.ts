import { bigint, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const podcastShows = mysqlTable("podcast_shows", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull(),
  coverImageUrl: varchar("coverImageUrl", { length: 2048 }),
  category: varchar("category", { length: 80 }).notNull().default("Special"),
  creator: varchar("creator", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["draft", "published", "archived"]).notNull().default("draft"),
  createdAt: timestamp("createdAt", { mode: "string" }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});

export const podcastMedia = mysqlTable("podcast_media", {
  id: int("id").autoincrement().primaryKey(),
  storageKey: varchar("storageKey", { length: 512 }).notNull().unique(),
  stableUrl: varchar("stableUrl", { length: 2048 }).notNull(),
  originalName: varchar("originalName", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }).notNull(),
  sizeBytes: bigint("sizeBytes", { mode: "number", unsigned: true }).notNull(),
  durationSeconds: int("durationSeconds", { unsigned: true }),
  createdAt: timestamp("createdAt", { mode: "string" }).defaultNow().notNull(),
});

export const podcastEpisodes = mysqlTable("podcast_episodes", {
  id: int("id").autoincrement().primaryKey(),
  showId: int("showId", { unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  episodeNumber: int("episodeNumber"),
  category: varchar("category", { length: 80 }).notNull().default("Special"),
  thumbnailUrl: varchar("thumbnailUrl", { length: 2048 }),
  mediaId: int("mediaId", { unsigned: true }).notNull(),
  publishAt: timestamp("publishAt", { mode: "string" }),
  status: mysqlEnum("status", ["draft", "private", "published", "archived"]).notNull().default("draft"),
  playCount: bigint("playCount", { mode: "number", unsigned: true }).notNull().default(0),
  createdAt: timestamp("createdAt", { mode: "string" }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});
