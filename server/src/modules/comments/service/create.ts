import { randomUUIDv7 } from "node:crypto";

import { and, eq, gt, ne, sql } from "drizzle-orm";
import type { Conn } from "@/db/index.js";
import { articles, comments } from "@/db/schema.js";

import type {
    CreateCommentBody
} from "@Blog/shared/comments/schema.js";
import type { CommentId, UserId } from "@Blog/shared/schema.js";

import { CommentNotExistsError } from "../error.js";
import { RequireAuthorError } from "@/common/error.js";
import { ArticleNotExistsError } from "@/modules/articles/error.js";

export function createComment(conn: Conn, body: CreateCommentBody, uid: UserId): CommentId {
    const id = randomUUIDv7();
    conn.transaction(tx => {
        const art = tx
            .select({ authorId: articles.authorId, status: articles.status })
            .from(articles)
            .where(and(
                eq(articles.id, body.aid),
                ne(articles.status, "trashed"),
                gt(articles.currentVer, 0)
            ))
        .get();
        
        if (!art) throw new ArticleNotExistsError();
        if (art.authorId !== uid && art.status === "hidden")
            throw new RequireAuthorError("仅文章作者可评论隐藏文章");
        
        if (body.pcid) {
            const rt = tx.update(comments)
                .set({ childCount: sql`${comments.childCount} + 1` })
                .where(and(
                    eq(comments.id, body.pcid),
                    eq(comments.articleId, body.aid) // 不可跨文章回复
                ))
            .run();
            if (rt.changes === 0) throw new CommentNotExistsError("父评论不存在");
        }

        tx.update(articles)
            .set({ commentCount: sql`${articles.commentCount} + 1` })
            .where(eq(articles.id, body.aid))
        .run();

        tx.insert(comments)
            .values({
                id,
                articleId: body.aid,
                authorId: uid,
                parentId: body.pcid,

                content: body.content
            })
        .run();
    });
    return id;
}
