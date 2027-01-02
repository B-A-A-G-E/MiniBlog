import { eq, and, lte, desc, isNull } from "drizzle-orm";
import type { Conn } from "@/db/index.js";
import { articles, comments } from "@/db/schema.js";

import type { CommentId, UserId } from "@Blog/shared/schema.js";
import type { CommentLimitResp, CommentQuery, CommentResp } from "@Blog/shared/comments/schema.js";

import { USER_GUNMU } from "@/common/constant.js";

import { articleCode } from "@Blog/shared/errors/code.js";
import { CommentNotExistsError } from "../error.js";
import { safeVerifyExistsAndAuthor } from "./verify.js";
import { ArticleNotExistsError } from "@/modules/articles/error.js";

import { articleVisible, publicArticleVisible } from "@/modules/articles/repo.js";
import { safeVerifyExistsAndAuthor as safeVerifyArticle } from "@/modules/articles/service/verify.js";

export function getCommentById(conn: Conn, id: CommentId, uid?: UserId): CommentResp {
    let cmt = conn
        .select({
            id: comments.id,
            articleId: comments.articleId,
            authorId: comments.authorId,
            parentId: comments.parentId,
        
            content: comments.content,
            
            likeCount: comments.likeCount,
            dislikeCount: comments.dislikeCount,
            childCount: comments.childCount,

            hiddenBy: comments.hiddenBy,
            createdAt: comments.createdAt
        })
        .from(comments)
        .where(eq(comments.id, id))
    .get();

    if (!cmt) throw new CommentNotExistsError();
    if (!safeVerifyExistsAndAuthor(conn, id, uid ?? USER_GUNMU, {}, "either").cmt && cmt.hiddenBy
    ) { // 不是任意作者且评论被隐藏
        cmt.content = "";
        cmt.hiddenBy = null;
    }

    return cmt;
}

// 哥几个我理解 pica 了，软删 + 替换内容后端写着确实爽
export function getCommentsByAid(conn: Conn, query: CommentQuery, uid?: UserId): CommentLimitResp {
    return conn.transaction(tx => {
        const artRt = safeVerifyArticle(tx, query.id, uid ?? USER_GUNMU, {});
        
        if (artRt.code === articleCode.ARTICLE_NOT_EXISTS)
            throw new ArticleNotExistsError();

        const ids = tx
            .select({ id: comments.id })
            .from(comments)
            .innerJoin(articles, eq(comments.articleId, articles.id))
            .where(and(
                artRt.art ? articleVisible() : publicArticleVisible,
                eq(articles.id, query.id),
                isNull(comments.parentId),
                query.cursor ? lte(comments.id, query.cursor) : undefined
            ))
            .orderBy(desc(comments.id))
            .limit(query.limit + 1)
        .all();

        const rt = [];
        for (const i of ids)
            rt.push(getCommentById(tx, i.id, uid));

        const hasNext = rt.length > query.limit;
        const items = hasNext ? rt.slice(0, query.limit) : rt;
        const nextCursor = hasNext && items.length > 0
            ? rt[rt.length - 1]!.id
            : null;
        
        return { items, nextCursor };
    });
}

export function getCommentsByPcid(conn: Conn, query: CommentQuery, uid?: UserId): CommentLimitResp {
    return conn.transaction(tx => {
        const parent = tx
            .select({ id: comments.id })
            .from(comments)
            .where(eq(comments.id, query.id))
        .get();
        if (!parent) throw new CommentNotExistsError("父评论不存在");

        const ids = tx
            .select({ id: comments.id })
            .from(comments)
            .where(and(
                eq(comments.parentId, query.id),
                query.cursor ? lte(comments.id, query.cursor) : undefined
            ))
            .orderBy(desc(comments.id))
            .limit(query.limit + 1)
        .all();

        const rt = [];
        for (const i of ids)
            rt.push(getCommentById(tx, i.id, uid));

        const hasNext = rt.length > query.limit;
        const items = hasNext ? rt.slice(0, query.limit) : rt;
        const nextCursor = hasNext && items.length > 0
            ? rt[rt.length - 1]!.id
            : null;
        
        return { items, nextCursor };
    });
}
