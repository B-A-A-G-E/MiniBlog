import { eq, lte, and, desc, sql } from "drizzle-orm";

import type { Conn } from "@/db/index.js";
import { articles, userArticleAssmts } from "@/db/schema.js";
import { SqliteError } from "better-sqlite3";
import { publicArticleVisible } from "../repo.js";

import type {
    UserArticleAssmtsResp,
    ArticleAssmtsResp,
    ArticleAssmtBody,
    ArticleSlug
} from "@Blog/shared/articles/schemas/index.js";
import type { ArticleId, UserId } from "@Blog/shared/schema.js";

import type { LikeStatus, NumCursorQuery } from "@Blog/shared/schema.js";

import { ArticleNotExistsError } from "../error.js";
import { UserNotExistsError } from "#/users/error.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { verifyExistsAndAuthor } from "./verify.js";

function calcAssmtDelta(
    origin: { likeStatus: LikeStatus; starred: boolean } | undefined,
    body: ArticleAssmtBody,
): { likeCount: number, dislikeCount: number, starCount: number } {
    const prevLike = origin?.likeStatus ?? 0;
    const prevStar = origin?.starred ?? false;
    const nextLike = body.likeStatus ?? prevLike;
    const nextStar = body.starred ?? prevStar;

    const delta = { likeCount: 0, dislikeCount: 0, starCount: 0 };

    if (prevLike !== nextLike) {
        if (prevLike === 1) delta.likeCount -= 1;
        else if (prevLike === -1) delta.dislikeCount -= 1;

        if (nextLike === 1) delta.likeCount += 1;
        else if (nextLike === -1) delta.dislikeCount += 1;
    }

    if (prevStar !== nextStar) {
        delta.starCount += nextStar ? 1 : -1;
    }

    return delta;
}

export function getAssmtsByUid(conn: Conn, query: NumCursorQuery, uid: UserId): UserArticleAssmtsResp {
    const rt = conn.select({
            id: userArticleAssmts.id,
            slug: articles.slug,
            articleStatus: articles.status,
            likeStatus: userArticleAssmts.likeStatus,
            starred: userArticleAssmts.starred,
            updatedAt: userArticleAssmts.updatedAt
        })
        .from(userArticleAssmts)
        .innerJoin(articles, eq(userArticleAssmts.articleId, articles.id))
        .where(and(
            eq(userArticleAssmts.userId, uid),
            query.cursor ? lte(userArticleAssmts.id, query.cursor) : undefined
        )) // 评价后文章可见性可能更改，此处不过滤，返回文章状态
        .orderBy(desc(userArticleAssmts.id))
        .limit(query.limit + 1)
    .all()
    .map(r => {return {
        id: r.id,
        slug: r.slug!,
        articleStatus: r.articleStatus,
        likeStatus: r.likeStatus,
        starred: r.starred,
        updatedAt: r.updatedAt
    }});

    const hasNext = rt.length > query.limit;
    const items = hasNext ? rt.slice(0, query.limit) : rt;
    const nextCursor = hasNext && items.length > 0
        ? rt[rt.length - 1]!.id
        : null;
    
    return { items, nextCursor };
}

export function getArticleAssmts(conn: Conn, aid: ArticleId, query: NumCursorQuery, uid: UserId): ArticleAssmtsResp {
    return conn.transaction(tx => {
        verifyExistsAndAuthor(tx, aid, uid, {});
        
        const rt = tx.select({
                id: userArticleAssmts.id,
                userId: userArticleAssmts.userId,
                likeStatus: userArticleAssmts.likeStatus,
                starred: userArticleAssmts.starred,
                updatedAt: userArticleAssmts.updatedAt
            })
            .from(userArticleAssmts)
            .where(and(
                eq(userArticleAssmts.articleId, aid),
                query.cursor ? lte(userArticleAssmts.id, query.cursor) : undefined
            ))
            .orderBy(desc(userArticleAssmts.id))
            .limit(query.limit + 1)
        .all();

        const hasNext = rt.length > query.limit;
        const items = hasNext ? rt.slice(0, query.limit) : rt;
        const nextCursor = hasNext && items.length > 0
            ? rt[rt.length - 1]!.id
            : null;
        
        return { items, nextCursor };
    });
}

export function updateArticleAssmt(conn: Conn, slug: ArticleSlug, body: ArticleAssmtBody, uid: UserId) {
    try {
        conn.transaction(tx => {
            const art = tx
                .select({ id: articles.id })
                .from(articles)
                .where(and(
                    publicArticleVisible,
                    eq(articles.slug, slug)
                ))
            .get();

            if (!art) throw new ArticleNotExistsError();

            const value = {
                userId: uid,
                articleId: art.id,
                likeStatus: body.likeStatus,
                starred: body.starred,
                updatedAt: getTimeInSec() // 更新用
            };

            const delta = calcAssmtDelta(
                tx.select({
                        likeStatus: userArticleAssmts.likeStatus,
                        starred: userArticleAssmts.starred
                    })
                    .from(userArticleAssmts)
                    .where(and(
                        eq(userArticleAssmts.articleId, art.id),
                        eq(userArticleAssmts.userId, uid)
                    ))
                .get(),
                body
            );

            tx.update(articles)
                .set({
                    likeCount: sql`${articles.likeCount} + ${delta.likeCount}`,
                    dislikeCount: sql`${articles.dislikeCount} + ${delta.dislikeCount}`,
                    starCount: sql`${articles.starCount} + ${delta.starCount}`
                })
                .where(eq(articles.id, art.id))
            .run();

            tx.insert(userArticleAssmts)
                .values(value)
                .onConflictDoUpdate({
                    target: [userArticleAssmts.userId, userArticleAssmts.articleId],
                    set: value
                })
            .run();
        });
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("user_article_assmts.article_id")) throw new ArticleNotExistsError();
            }
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("user_article_assmts.user_id")) throw new UserNotExistsError();
            }
        }
        throw err;
    }
}
