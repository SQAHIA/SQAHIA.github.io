CREATE TABLE IF NOT EXISTS podcast_epg (
 id INTEGER PRIMARY KEY CHECK(id=1),
 content TEXT NOT NULL,
 updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO podcast_epg(id,content) VALUES(1,'# S-AIR EPG v1\n# DATE|START|END|TITLE|DESCRIPTION|GENRE');
