import { eq, exists, sql, and, or, SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

import type { Conn } from "@/db/index.js";
import { comments, articles } from "@/db/schema.js";

import type { CommentId, UserId } from "@Blog/shared/schema.js";

import { RequireAuthorError } from "@/common/error.js";
import { CommentNotExistsError } from "../error.js";

/**
* @param fields 不应包含 comments.id, comments.authorId, comments.articleId
* @returns code 包含：null, "NOT_EXISTS", "REQUIRE_COMMENT_AUTHOR", "REQUIRE_ARTICLE_AUTHOR", "REQUIRE_EITHER"
*/
export function safeVerifyExistsAndAuthor
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    cid: CommentId,
    uid: UserId,
    fields: T,
    desiredAuthor: "comment" | "article" | "either" = "comment"
) {
    
    const cmt = conn
        .select({
            ...fields,
            id: comments.id,
            authorId: comments.authorId,
            articleId: comments.articleId
        })
        .from(comments)
        .where(eq(comments.id, cid))
        .get();

    if (!cmt) return { cmt: null, code: "NOT_EXISTS" };

    switch (desiredAuthor) {
        case "comment":
            if (cmt.authorId !== uid) return { cmt: null, code: "REQUIRE_COMMENT_AUTHOR" };
            break;
        case "article": {
            const ok = conn.select({ one: sql`1` }).from(articles)
                .where(and(eq(articles.id, cmt.articleId), eq(articles.authorId, uid)))
                .get();
            if (!ok) return { cmt: null, code: "REQUIRE_ARTICLE_AUTHOR" };
            break;
        }
        case "either": {
            const isCommentAuthor = cmt.authorId === uid;
            const isArticleAuthor = !!conn.select({ one: sql`1` }).from(articles)
                .where(and(eq(articles.id, cmt.articleId), eq(articles.authorId, uid)))
                .get();
            if (!isCommentAuthor && !isArticleAuthor) return { cmt: null, code: "REQUIRE_EITHER" };
            break;
        }
    }
    return { cmt, code: null };
}

export function verifyExistsAndAuthor
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    cid: CommentId,
    uid: UserId,
    fields: T,
    desiredAuthor: "comment" | "article" | "either" = "comment"
) {
    const rt = safeVerifyExistsAndAuthor(conn, cid, uid, fields, desiredAuthor);
    if (rt.code === "NOT_EXISTS") throw new CommentNotExistsError();
    if (rt.code === "REQUIRE_COMMENT_AUTHOR") throw new RequireAuthorError("仅评论作者可访问");
    if (rt.code === "REQUIRE_ARTICLE_AUTHOR") throw new RequireAuthorError("仅文章作者可访问");
    if (rt.code === "REQUIRE_EITHER") throw new RequireAuthorError("仅评论或文章作者可访问");
    return rt.cmt!;
}
