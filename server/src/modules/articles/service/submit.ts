import { eq, and } from "drizzle-orm";
import { articles, articleVers } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type {
    ArticleId
} from "@blog/shared/articles/schema.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { ArticleNotExistsError, ArticleSlugRegdError, ArticleVerNotExistsError } from "../error.js";

import { recordArticleEvent } from "./audit.js";

export function submitVer(conn: Conn, aid: ArticleId, uid: UserId) {
    conn.transaction(tx => {
        try {
            const now = Math.floor(new Date().getTime() / 1000);

            // 放在 UPDATE article_vers 无法确认是文章还是版本不存在，放在 UPDATE articles 会被前一条 UPDATE 截断
            const entity = tx
                .select({ id: articles.id })
                .from(articles)
                .where(and(
                    eq(articles.authorId, uid),
                    eq(articles.id, aid)
                ))
            .get();
                
            if (!entity) throw new ArticleNotExistsError();
            
            const ver = tx.update(articleVers)
                .set({
                    status: "published",
                    publishedAt: now,
                    expiresAt: null
                })
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.status, "draft") // 草稿一定为最新版
                ))
                .returning()
            .get();
            
            if (!ver) throw new ArticleVerNotExistsError();
            
            tx.update(articles)
                .set({
                    slug: articles.desiredSlug,
                    currentVer: ver.ver,
                    updatedAt: now
                })
                .where(eq(articles.id, aid))
            .run(); // aid 不存在的情况已被处理

            recordArticleEvent(tx, { aid, ver: ver.ver, event: "submitted", uid });
            recordArticleEvent(tx, { aid, ver: ver.ver, event: "published", uid });
        } catch (err) {
            if (err instanceof SqliteError) {
                if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
                    if (err.message.includes("articles.slug")) throw new ArticleSlugRegdError();
                }
            }
            throw err;
        }
    });
}
