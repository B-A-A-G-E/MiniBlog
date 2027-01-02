import { eq, lte, isNull, isNotNull, and, max, desc } from "drizzle-orm";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES } from "@/common/constant.js";

import type {
    ArticleVer,
    ArticleMeta, ArticleVerMeta,
    ArticleManageQuery,
    ArticleEventQuery,
    ArticleResp, ArticleVersResp,
    ArticleLimitResp,
    ArticleEventsResp
} from "@Blog/shared/articles/schemas/index.js";
import type { NumCursorQuery } from "@Blog/shared/schema.js";
import type { ArticleId, UserId } from "@Blog/shared/schema.js";

import type { Conn } from "@/db/index.js";
import { articleEvents, articles, articleTags, articleVers } from "@/db/schema.js";
import { articleVisible, getArticleContentPath } from "../repo.js";

import { RequireAuthorError } from "@/common/error.js";
import { ArticleNotExistsError, ArticleVerNotExistsError } from "../error.js";
import { verifyExistsAndAuthor } from "./verify.js";

function getMetaById(conn: Conn, id: ArticleId, uid: UserId): ArticleMeta | "NOT_EXISTS" | "FORBIDDEN" {
    return conn.transaction(tx => {
        let meta: any;
        
        try {
            meta = verifyExistsAndAuthor(tx, id, uid, {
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
            });
        } catch (err) {
            if (err instanceof ArticleNotExistsError)
                meta = "NOT_EXISTS";
            else if (err instanceof RequireAuthorError)
                meta = "FORBIDDEN";
            else
                throw err;
        }

        if (typeof(meta) === "string") return meta;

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
        .innerJoin(articles, eq(articleVers.articleId, articles.id))
        .where(and(
            articleVisible(),
            eq(articleVers.articleId, aid),
            eq(articles.authorId, uid),
            ver ? eq(articleVers.ver, ver) : undefined
        ));
    if (ver) return opr.get() ?? null;
    return opr.orderBy(desc(articleVers.ver)).limit(1).get() ?? null; // 获取最新版
}

export function getArticleMeta(conn: Conn, id: ArticleId, uid: UserId, ver?: ArticleVer): ArticleResp {
    return conn.transaction(tx => {
        const emeta = getMetaById(tx, id, uid);
        if (emeta === "NOT_EXISTS") throw new ArticleNotExistsError();
        else if (emeta === "FORBIDDEN") throw new RequireAuthorError();
        
        let vmeta: ArticleVerMeta | { ver: 0, title: null, summary: null, publishedAt: null } | null
            = getVerMeta(tx, emeta.id, uid, ver);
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

export function getArticleVers(conn: Conn, id: ArticleId, query: NumCursorQuery, uid: UserId): ArticleVersResp {
    return conn.transaction(tx => {
        const emeta = getMetaById(tx, id, uid);
        if (emeta === "NOT_EXISTS") throw new ArticleNotExistsError();
        else if (emeta === "FORBIDDEN") throw new RequireAuthorError();

        const vers: ArticleVerMeta[] = [];

        const list = tx
            .select({ ver: articleVers.ver })
            .from(articleVers)
            .where(and(
                eq(articleVers.articleId, emeta.id),
                query.cursor ? lte(articleVers.ver, query.cursor) : undefined
            ))
            .orderBy(desc(articleVers.ver))
            .limit(query.limit + 1)
        .all();

        if (list.length === 0) return { entity: emeta, vers: [], nextCursor: null };

        for (const i of list) {
            const ver = getVerMeta(tx, emeta.id, uid, i.ver);
            if (ver) vers.push(ver);
        }

        const hasNext = vers.length > query.limit;
        const items = hasNext ? vers.slice(0, query.limit) : vers;
        const nextCursor = hasNext && items.length > 0
            ? vers[vers.length - 1]!.ver
            : null;

        return {
            entity: emeta,
            vers: items,
            nextCursor
        };
    });
}

export async function getArticleContent(conn: Conn, id: ArticleId, ver: ArticleVer, uid: UserId): Promise<string> {
        const { aid, filePath } = conn.transaction(tx => {
            const art = verifyExistsAndAuthor(tx, id, uid, {});
            const fp = getArticleContentPath(tx, and(eq(articleVers.articleId, art.id), eq(articleVers.ver, ver))!);
            if (!fp) throw new ArticleVerNotExistsError();
            return {
                aid: art.id,
                filePath: fp!
            };
        });
        
        return await readFile(path.join(STORAGE_ARTICLES, aid, filePath), { encoding: "utf-8" });
}

export function getArticlesByStatus(conn: Conn, query: ArticleManageQuery, uid: UserId): ArticleLimitResp {
    return conn.transaction(tx => {
        const bases = tx.select({ id: articles.id, ver: articleVers.ver })
            .from(articles)
            .innerJoin(articleVers, and(
                eq(articles.id, articleVers.articleId),
                query.cursor ? lte(articles.id, query.cursor) : undefined
            ))
            .where(and(
                articleVisible(),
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
        
        return { items, nextCursor };
    });
}

export function getArticleEvents(conn: Conn, aid: ArticleId, query: ArticleEventQuery, uid: UserId): ArticleEventsResp {
    return conn.transaction(tx => {
        const rt = tx.select({
                id: articleEvents.id,
                ver: articleEvents.articleVer,
                operatorId: articleEvents.operatorId,
                event: articleEvents.event,
                happenedAt: articleEvents.happenedAt
            })
            .from(articleEvents)
            .innerJoin(articles, eq(articleEvents.articleId, articles.id))
            .where(and(
                articleVisible(),
                eq(articleEvents.articleId, aid),
                eq(articles.authorId, uid),

                query.ver !== undefined
                ? eq(articleEvents.articleVer, query.ver)
                : query.scope ==="entity"
                ? isNull(articleEvents.articleVer)
                : query.scope === "vers"
                ? isNotNull(articleEvents.articleVer)
                : undefined, // query.scope === "all"
                
                query.type === "all"
                ? undefined
                : eq(articleEvents.event, query.type),
                
                query.cursor ? lte(articleEvents.id, query.cursor) : undefined
            ))
            .orderBy(desc(articleEvents.id))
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
