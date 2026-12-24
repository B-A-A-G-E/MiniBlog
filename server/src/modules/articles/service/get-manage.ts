import { eq, lte, isNull, isNotNull, and, max, desc, sql } from "drizzle-orm";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES } from "@/common/constant.js";

import type {
    ArticleId, ArticleVer,
    ArticleMeta, ArticleVerMeta,
    ArticleManageQuery,
    ArticleEventQuery,
    ArticleResp, ArticleVersResp,
    ArticleLimitResp,
    ArticleEventsResp
} from "@Blog/shared/articles/schemas/index.js";
import type { OffsetQuery } from "@Blog/shared/schema.js";
import type { UserId } from "@Blog/shared/users/schema.js";

import type { Conn } from "@/db/index.js";
import { articleEvents, articles, articleTags, articleVers } from "@/db/schema.js";
import { getArticleContentPath } from "../repo.js";

import { ArticleNotExistsError, ArticleVerNotExistsError } from "../error.js";

function getMetaById(conn: Conn, id: ArticleId, uid: UserId): ArticleMeta | null {
    return conn.transaction(tx => {
        const meta = conn
            .select({
                id: articles.id,
                authorId: articles.authorId,

                slug: articles.slug,
                desiredSlug: articles.desiredSlug,
                coverId: articles.coverId,

                status: articles.status,
                currentVer: articles.currentVer,

                viewCount: articles.viewCount,
                editCount: articles.editCount,
                likeCount: articles.likeCount,
                dislikeCount: articles.dislikeCount,
                starCount: articles.starCount,
                commentCount: articles.commentCount,

                createdAt: articles.createdAt,
                updatedAt: articles.updatedAt,
                expiresAt: articles.expiresAt
            }).from(articles)
            .where(and(
                eq(articles.authorId, uid),
                eq(articles.id, id)
            ))
        .get();

        if (!meta) return null;

        const tags = tx
            .select({ tag: articleTags.tag })
            .from(articleTags)
            .where(eq(articleTags.articleId, meta.id))
        .all()
        .map(r => r.tag);

        return {
            ...meta,
            tags
        }
    });
}

function getVerMeta(conn: Conn, aid: ArticleId, uid: UserId, ver?: ArticleVer): ArticleVerMeta | null {
    const opr = conn
        .select({
            articleId: articleVers.articleId,
            ver: articleVers.ver,

            status: articleVers.status,
            
            title: articleVers.title,
            summary: articleVers.summary,

            createdAt: articleVers.createdAt,
            publishedAt: articleVers.publishedAt,
            expiresAt: articleVers.expiresAt
        })
        .from(articleVers)
        .innerJoin(articles, eq(articleVers.articleId, aid))
        .where(and(
            eq(articles.authorId, uid),
            ver ? eq(articleVers.ver, ver) : undefined
        ));
    if (ver) return opr.get() ?? null;
    return opr.orderBy(desc(articleVers.ver)).limit(1).get() ?? null; // 获取最新版
}

export function getArticleMeta(conn: Conn, id: ArticleId, uid: UserId, ver?: ArticleVer): ArticleResp {
    return conn.transaction(tx => {
        const emeta = getMetaById(tx, id, uid);
        if (!emeta) throw new ArticleNotExistsError();
        let vmeta: ArticleVerMeta | { ver: 0, title: null, summary: null, publishedAt: null } | null
            = getVerMeta(tx,emeta.id, uid, ver);
        if (!vmeta && ver) throw new ArticleVerNotExistsError(); // 尝试获取最新版时无结果是正常情况，但指定版本时为异常
        else if (!vmeta) vmeta = { ver: 0, title: null, summary: null, publishedAt: null };

        return {
            ...emeta,
            ver: vmeta.ver,
            title: vmeta.title,
            summary: vmeta.summary,
            publishedAt: vmeta.publishedAt
        };
    });
}

export function getArticleVers(conn: Conn, id: ArticleId, query: OffsetQuery, uid: UserId): ArticleVersResp {
    return conn.transaction(tx => {
        const emeta = getMetaById(tx, id, uid);
        if (!emeta) throw new ArticleNotExistsError();

        const vers: ArticleVerMeta[] = [];

        const verCount = tx
            .select({ count: max(articleVers.ver) })
            .from(articleVers)
            .where(eq(articleVers.articleId, emeta.id))
        .get();
        if (!verCount || !verCount.count) return { entity: emeta, vers: [], hasNext: false };

        const offset = Math.min(query.offset ?? verCount.count, verCount.count);
        const before = Math.max(offset - query.limit, 0);

        for (let i = offset; i > before; i--) {
            const ver = getVerMeta(tx, emeta.id, uid, i);
            if (ver) vers.push(ver);
        } // 由于一篇文章仅能拥有一篇草稿，且只能删除草稿版本，故不会出现空版本

        return {
            entity: emeta,
            vers,
            hasNext: before > 0
        };
    });
}

export async function getArticleContent(conn: Conn, id: ArticleId, ver: ArticleVer, uid: UserId): Promise<string> {
        const basis = conn.transaction(tx => {
            const aid = tx.select({ id: articles.id })
                .from(articles)
                .where(and(
                    eq(articles.authorId, uid),
                    eq(articles.id, id)
                ))
            .get();
            if (!aid) throw new ArticleNotExistsError();
            const fp = getArticleContentPath(tx, and(eq(articleVers.articleId, aid.id), eq(articleVers.ver, ver))!);
            return {
                aid: aid.id,
                filePath: fp!
            };
        });
        
        return await readFile(path.join(STORAGE_ARTICLES, basis.aid, basis.filePath), { encoding: "utf-8" });
}

export function getArticlesByStatus(conn: Conn, query: ArticleManageQuery, uid: UserId): ArticleLimitResp {
    return conn.transaction(tx => {
        const bases = tx.select({ id: articles.id, ver: articleVers.ver })
            .from(articles)
            .innerJoin(articleVers, and(
                eq(articles.authorId, uid),
                eq(articles.id, articleVers.articleId),
                query.cursor ? lte(articles.id, query.cursor) : undefined
            ))
            .where(and(
                eq(articles.authorId, uid),
                query.estatus ? eq(articles.status, query.estatus) : undefined,
                query.vstatus ? eq(articleVers.status, query.vstatus) : undefined,
            ))
            .orderBy(
                desc(articles.id),
                desc(articleVers.ver)
            )
            .limit(query.limit + 1)
        .all();
        
        const results: ArticleResp[] = [];

        for (let basis of bases) {
            if (basis.id) {
                const rt = getArticleMeta(tx, basis.id, uid, basis.ver);
                if (rt) results.push(rt);
            }
        }
        
        const hasNext = results.length > query.limit;
        const items = hasNext ? results.slice(0, query.limit) : results;
        const nextCursor = hasNext && items.length > 0
            ? results[results.length - 1]!.id
            : null;
        
        return { results, nextCursor };
    });
}

export function getArticleEvents(conn: Conn, aid: ArticleId, query: ArticleEventQuery): ArticleEventsResp {
    return conn.transaction(tx => {
        const rt = tx.select({
                ver: articleEvents.articleVer,
                operatorId: sql<string>`${articleEvents.operatorId}`,
                event: articleEvents.event,
                happenedAt: articleEvents.happenedAt
            })
            .from(articleEvents)
            .where(and(
                eq(articleEvents.articleId, aid),
                query.ver !== undefined
                ? eq(articleEvents.articleVer, query.ver)
                : query.scope ==="entity"
                ? isNull(articleVers.ver)
                : query.scope === "vers"
                ? isNotNull(articleEvents.articleVer)
                : undefined // query.scope === "all"
            ))
            .orderBy(desc(articleEvents.id))
            .limit(query.limit + 1)
        .all();

        const hasNext = rt.length > query.limit;
        const items = hasNext ? rt.slice(0, query.limit) : rt;
        const nextCursor = hasNext && items.length > 0
            ? rt[rt.length - 1]!.happenedAt
            : null;
        
        return { events: items, nextCursor };
    });
}
