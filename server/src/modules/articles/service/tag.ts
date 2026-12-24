import { and, eq, inArray } from "drizzle-orm";

import { articleTags } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type { ArticleTag } from "@Blog/shared/articles/schemas/common.js";
import type { ArticleId } from "@Blog/shared/schema.js";

import { ArticleNotExistsError } from "../error.js";

export function addTags(conn: Conn, aid: ArticleId, tags: ArticleTag[]) {
    if (tags.length === 0) return;

    try {
        const eles = [... new Set(tags)];
        conn.insert(articleTags)
            .values(eles.map(tag => ({ articleId: aid, tag })))
            .onConflictDoNothing()
        .run();
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("article_tags.article_id")) throw new ArticleNotExistsError();
            }
        }
        throw err;
    }
}

export function deleteTags(conn: Conn, aid: ArticleId, tags: ArticleTag[]) {
    if (tags.length === 0) return;

    try {
        conn.delete(articleTags)
            .where(and(
                eq(articleTags.articleId, aid),
                inArray(articleTags.tag, tags) // 重复输入不会影响删除
            ))
        .run();
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("article_tags.article_id")) throw new ArticleNotExistsError();
            }
        }
        throw err;
    }
}
