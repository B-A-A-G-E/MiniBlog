CREATE TABLE users (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL,
    pwd_hash TEXT,
    nickname TEXT NOT NULL CHECK (LENGTH(nickname) BETWEEN 1 AND 30),
    signature TEXT CHECK (signature IS NULL OR LENGTH(signature) <= 100),
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    avatar_id TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    deleted_at INTEGER,

    -- FOREIGN KEY (avatar_id) REFERENCES files(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX idx_users_email_alive ON users(email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_users_nickname_alive ON users(nickname) WHERE deleted_at IS NULL;

CREATE TABLE articles (
    id TEXT PRIMARY KEY NOT NULL,
    author_id TEXT NOT NULL,
    slug TEXT CHECK (slug IS NULL OR LENGTH(slug) BETWEEN 1 AND 100),
    desired_slug TEXT CHECK (LENGTH(desired_slug) BETWEEN 1 AND 100), -- check in service

    cover_id TEXT,

    status TEXT NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'trashed', 'archived', 'hidden')),
    current_ver INTEGER NOT NULL DEFAULT 0, -- namely the latest published version

    view_count INTEGER NOT NULL DEFAULT 0,
    edit_count INTEGER NOT NULL DEFAULT 0,
    like_count INTEGER NOT NULL DEFAULT 0,
    dislike_count INTEGER NOT NULL DEFAULT 0,
    star_count INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()), -- the publication time of a version
    expires_at INTEGER, -- the expiring time of an article in the dustbin

    FOREIGN KEY (author_id) REFERENCES users(id),
    -- FOREIGN KEY (cover_id) REFERENCES files(id) ON DELETE SET NULL
);

CREATE INDEX idx_articles_author ON articles(author_id, status);
CREATE INDEX idx_articles_updated ON articles(updated_at DESC) WHERE expires_at IS NULL;
CREATE UNIQUE INDEX idx_articles_slug_alive ON articles(slug);
CREATE INDEX idx_articles_expires ON articles(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_articles_desired_slug ON articles(desired_slug);

CREATE TABLE article_vers (
    article_id TEXT NOT NULL,
    ver INTEGER NOT NULL,
    
    status TEXT NOT NULL CHECK (status IN ('draft', 'submitted', 'rejected', 'published')),
    
    title TEXT NOT NULL CHECK (LENGTH(title) BETWEEN 1 AND 200),
    summary TEXT CHECK (summary IS NULL OR LENGTH(summary) <= 200),
    file_path TEXT NOT NULL, -- a path of an article's content

    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    published_at INTEGER,
    --expires_at INTEGER, -- the expiring time of a draft

    PRIMARY KEY (article_id, ver),
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
    --FOREIGN KEY (cover_id) REFERENCES files(id) ON DELETE SET NULL
);

CREATE TABLE article_tags (
    article_id TEXT NOT NULL,
    tag TEXT NOT NULL CHECK (LENGTH(tag) BETWEEN 1 AND 30),

    PRIMARY KEY (article_id, tag),
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE TABLE article_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id TEXT NOT NULL,
    article_ver INTEGER,
    operator_id TEXT,
    event TEXT NOT NULL CHECK (event IN ('created', 'updated', 'submitted', 'rejected', 'published', 'trashed', 'restored', 'archived', 'hidden', 'shown')),

    happened_at INTEGER NOT NULL DEFAULT (unixepoch()),

    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY (operator_id) REFERENCES users(id)
);

CREATE INDEX idx_article_events_article ON article_events(article_id, id);

--CREATE TABLE user_browser_histories -- record articles that have been read

CREATE TABLE user_article_assmts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    article_id TEXT NOT NULL,
    like_status INTEGER NOT NULL DEFAULT 0 CHECK (like_status IN (0, 1, -1)), -- none: 0, like: 1, dislike: -1
    starred INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0, 1)),
    
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX idx_user_article_assmts_user_article ON user_article_assmts(user_id, article_id);
CREATE INDEX idx_user_article_assmts_user ON user_article_assmts(user_id);
CREATE INDEX idx_user_article_assmts_article ON user_article_assmts(article_id);

CREATE TABLE files (
    id TEXT PRIMARY KEY NOT NULL,
    uploader_id TEXT NOT NULL, -- will be used to trace back
    
    purpose TEXT NOT NULL,
    article_id TEXT,
    comment_id TEXT,

    filename TEXT NOT NULL,
    path TEXT NOT NULL,
    size INTEGER NOT NULL,
    mime TEXT NOT NULL, -- type checking
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,

    prvw_id TEXT,
    is_prvw INTEGER,
    
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    expires_at INTEGER,-- NULL means it won't expire

    CONSTRAINT check_files_article_comment_only_one_not_null
        CHECK (article_id IS NULL OR comment_id IS NULL),
    CONSTRAINT check_files_prvw_consistency
        CHECK (is_prvw = 0 OR (is_prvw = 1 AND prvw_id IS NULL)),

    FOREIGN KEY (uploader_id) REFERENCES users(id),
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY (prvw_id) REFERENCES files(id) ON DELETE CASCADE
);

CREATE INDEX idx_files_uploader ON files(uploader_id);
CREATE INDEX idx_files_article ON files(article_id);
CREATE INDEX idx_files_expires ON files(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_files_prvw ON files(prvw_id) WHERE prvw_id IS NOT NULL;

CREATE TABLE comments (
    id TEXT PRIMARY KEY NOT NULL,
    article_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    parent_id TEXT,
    
    content TEXT NOT NULL,

    like_count INTEGER NOT NULL DEFAULT 0,
    dislike_count INTEGER NOT NULL DEFAULT 0,
    child_count INTEGER NOT NULL DEFAULT 0,
    
    hidden_by TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id),
    FOREIGN KEY (parent_id) REFERENCES comments(id),
    FOREIGN KEY (hidden_by) REFERENCES users(id)
);

CREATE INDEX idx_comments_article_time ON comments(article_id, created_at DESC);

CREATE TABLE user_comment_assmts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    comment_id TEXT NOT NULL,
    like_status INTEGER NOT NULL DEFAULT 0 CHECK (like_status IN (0, 1, -1)), -- none: 0, like: 1, dislike: -1
    
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),

    UNIQUE (user_id, comment_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX idx_user_comment_assmts_user_comment ON user_comment_assmts(user_id, comment_id);
CREATE INDEX idx_user_comment_assmts_user ON user_comment_assmts(user_id);
CREATE INDEX idx_user_comment_assmts_comment ON user_comment_assmts(comment_id);

CREATE TABLE verify_codes (
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('register', 'login', 'reset', 'unregister')),
    sent_at INTEGER NOT NULL DEFAULT (unixepoch()),
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, -- current attempt time

    PRIMARY KEY (email, purpose)
);

CREATE TABLE refresh_tokens (
    jti TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    user_role TEXT NOT NULL DEFAULT 'user' CHECK (user_role IN ('user', 'admin')),
    
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    expires_at INTEGER NOT NULL,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_rt_user ON refresh_tokens(user_id);
CREATE INDEX idx_rt_expires ON refresh_tokens(expires_at);
