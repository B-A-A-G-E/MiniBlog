export const MIN_TITLE_LEN = 1;
export const MAX_TITLE_LEN = 200;

export const MAX_SUMMARY_LEN = 200;

export const MIN_SLUG_LEN = 1;
export const MAX_SLUG_LEN = 100;

export const MIN_TAG_LEN = 1;
export const MAX_TAG_LEN = 30;

export const MAX_CONTENT_LEN = 1e6;

export const ARTICLE_STATUSES = ["normal", "trashed", "archived", "hidden"] as const;
export const ARTICLE_VER_STATUSES = ["draft", "submitted", "rejected", "published"] as const;

export const ARTICLE_EVENTS = ["created", "updated", "submitted", "rejected", "published", "trashed", "restored", "archived", "hidden", "shown"] as const;

export const ARTICLE_SEARCH_MATCHES = ["slug", "title", "summary"] as const;
