import { eq, gt, inArray, isNull, and, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import type {
    ArticleSlug
} from "@Blog/shared/articles/schemas/index.js";
import type { ArticleId } from "@Blog/shared/schema.js";

import type { Conn } from "@/db/index.js";
import { articles, articleVers } from "@/db/schema.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

export const publicArticleVisible = and(inArray(articles.status, ["normal", "archived"]), gt(articles.currentVer, 0));
export const publicVerVisible = eq(articleVers.status, "published");

export function articleVisible(now = getTimeInSec()) {
    return or(
        isNull(articles.expiresAt),
        gt(articles.expiresAt, now)
    );
}

type ArticleData = typeof articles.$inferSelect;

export function getArticleById(conn: Conn, id: ArticleId): ArticleData | null {
    return conn.select().from(articles).where(eq(articles.id, id)).get() ?? null;
}

export function getArticleBySlug(conn: Conn, slug: ArticleSlug): ArticleData | null {
    return conn.select().from(articles).where(eq(articles.slug, slug)).get() ?? null;
}

export function getArticleContentPath(conn: Conn, req: SQL): string | null {
    return conn
        .select({ filePath: articleVers.filePath })
        .from(articleVers)
        .where(req)
    .get()?.filePath ?? null;
}
