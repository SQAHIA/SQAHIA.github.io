PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS podcast_shows (
 id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 description TEXT NOT NULL, coverImageUrl TEXT, category TEXT NOT NULL DEFAULT 'Special',
 creator TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_podcast_shows_status ON podcast_shows(status);
CREATE TABLE IF NOT EXISTS podcast_media (
 id INTEGER PRIMARY KEY AUTOINCREMENT, storageKey TEXT NOT NULL UNIQUE, stableUrl TEXT NOT NULL,
 originalName TEXT NOT NULL, mimeType TEXT NOT NULL, sizeBytes INTEGER NOT NULL CHECK(sizeBytes>=0),
 durationSeconds INTEGER, createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_podcast_media_created ON podcast_media(createdAt);
CREATE TABLE IF NOT EXISTS podcast_episodes (
 id INTEGER PRIMARY KEY AUTOINCREMENT, showId INTEGER NOT NULL REFERENCES podcast_shows(id),
 title TEXT NOT NULL, description TEXT NOT NULL, episodeNumber INTEGER, category TEXT NOT NULL DEFAULT 'Special',
 thumbnailUrl TEXT, mediaId INTEGER NOT NULL REFERENCES podcast_media(id), publishAt TEXT,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','private','published','archived')),
 playCount INTEGER NOT NULL DEFAULT 0,
 createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_podcast_episode_public ON podcast_episodes(showId,status,publishAt);
CREATE INDEX IF NOT EXISTS idx_podcast_episode_updated ON podcast_episodes(updatedAt);
CREATE TABLE IF NOT EXISTS podcast_broadcast (
 id INTEGER PRIMARY KEY CHECK(id=1), episodeId INTEGER REFERENCES podcast_episodes(id),
 status TEXT NOT NULL DEFAULT 'off_air' CHECK(status IN ('off_air','on_air')),
 startedAt TEXT, updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO podcast_broadcast(id,status) VALUES(1,'off_air');
CREATE TABLE IF NOT EXISTS podcast_presence (clientId TEXT PRIMARY KEY,lastSeenAt TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_podcast_presence_last_seen ON podcast_presence(lastSeenAt);

CREATE TABLE IF NOT EXISTS podcast_login_attempts (ipHash TEXT PRIMARY KEY,count INTEGER NOT NULL,resetAt INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS podcast_uploads (
 uploadId TEXT PRIMARY KEY,
 storageKey TEXT NOT NULL UNIQUE,
 originalName TEXT NOT NULL,
 mimeType TEXT NOT NULL,
 sizeBytes INTEGER NOT NULL CHECK(sizeBytes>0 AND sizeBytes<=21474836480),
 receivedBytes INTEGER NOT NULL DEFAULT 0 CHECK(receivedBytes>=0),
 partsJson TEXT NOT NULL DEFAULT '[]',
 createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_podcast_uploads_created ON podcast_uploads(createdAt);

CREATE TABLE IF NOT EXISTS podcast_epg (
 id INTEGER PRIMARY KEY CHECK(id=1),
 content TEXT NOT NULL,
 updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO podcast_epg(id,content) VALUES(1,'# S-AIR EPG v1\n# DATE|START|END|TITLE|DESCRIPTION|GENRE');

CREATE TABLE IF NOT EXISTS podcast_sessions (sid TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL);
