import { sql, eq, gt, lte, like, and, inArray, isNotNull, max, desc, count } from "drizzle-orm";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES } from "@/common/constant.js";

import type {
    ArticleId, ArticleVer, ArticleSlug,
    PublicArticleMeta, PublicArticleVerMeta,
    ArticleQuery, ArticleSearchQuery,
    PublicArticleResp, PublicArticleVersResp,
    PublicArticleLimitResp
} from "@Blog/shared/articles/schemas/index.js";
import type { NumCursorQuery } from "@Blog/shared/schema.js";

import { type Conn } from "@/db/index.js";
import { articles, articleTags, articleVers } from "@/db/schema.js";
import { buildLikeSql, escapeLikePattern } from "@/db/query.js";
import { publicArticleVisible, publicVerVisible, getArticleContentPath } from "../repo.js";

import { ArticleNotExistsError, ArticleVerNotExistsError } from "../error.js";

function getPublicMetaBySlug(conn: Conn, slug: ArticleSlug): PublicArticleMeta | null {
    return conn.transaction(tx => {
        const meta = tx
            .select({
                id: articles.id,
                authorId: articles.authorId,

                slug: articles.slug,
                coverId: articles.coverId,
                currentVer: articles.currentVer,

                viewCount: articles.viewCount,
                editCount: articles.editCount,
                likeCount: articles.likeCount,
                dislikeCount: articles.dislikeCount,
                starCount: articles.starCount,
                commentCount: articles.commentCount
            }).from(articles)
            .where(and(
                publicArticleVisible,
                isNotNull(articles.slug),
                eq(articles.slug, slug)))
        .get();

        if (!meta || !meta.slug) return null;

        const tags = tx
            .select({ tag: articleTags.tag })
            .from(articleTags)
            .where(eq(articleTags.articleId, meta.id))
        .all()
        .map(r => r.tag);


        return {
            id: meta.id,
            authorId: meta.authorId,
            slug: meta.slug,
            coverId: meta.coverId,
            tags,
            currentVer: meta.currentVer,
            viewCount: meta.viewCount,
            editCount: meta.editCount,
            likeCount: meta.likeCount,
            dislikeCount: meta.dislikeCount,
            starCount: meta.starCount,
            commentCount: meta.commentCount,
        };
    });
    
}

function getPublicVerMeta(conn: Conn, aid: ArticleId, ver: ArticleVer): PublicArticleVerMeta | null {
    const meta = conn.select({
            articleId: articleVers.articleId,
            ver: articleVers.ver,
            
            title: articleVers.title,
            summary: articleVers.summary,

            publishedAt: articleVers.publishedAt
        })
        .from(articleVers)
        .innerJoin(articles, eq(articles.id, articleVers.articleId))
        .where(and(
            publicArticleVisible,
            publicVerVisible,
            isNotNull(articleVers.publishedAt),
            eq(articleVers.articleId, aid),
            eq(articleVers.ver, ver)
        ))
    .get();

    if (!meta || !meta.publishedAt) return null;
    return {
        articleId: meta.articleId,
        ver: meta.ver,
        title: meta.title,
        summary: meta.summary,
        publishedAt: meta.publishedAt
    };
}

export function getPublicArticleMeta(conn: Conn, slug: ArticleSlug, ver?: ArticleVer): PublicArticleResp {
    return conn.transaction(tx => {
        const emeta = getPublicMetaBySlug(tx, slug);
        if (!emeta) throw new ArticleNotExistsError();
        const vmeta = getPublicVerMeta(tx,emeta.id, ver ?? emeta.currentVer);
        if (!vmeta) throw new ArticleVerNotExistsError();

        return {
            ...emeta,
            ver: vmeta.ver,
            title: vmeta.title,
            summary: vmeta.summary,
            publishedAt: vmeta.publishedAt
        };
    });
}

export function getPublicArticleVers(conn: Conn, slug: ArticleSlug, query: NumCursorQuery): PublicArticleVersResp {
    return conn.transaction(tx => {
            const emeta = getPublicMetaBySlug(tx, slug);
            if (!emeta) throw new ArticleNotExistsError();
    
            const vers: PublicArticleVerMeta[] = [];
    
            const list = tx
                .select({ ver: articleVers.ver })
                .from(articleVers)
                .where(and(
                    eq(articleVers.articleId, emeta.id),
                    query.cursor ? lte(articleVers.publishedAt, query.cursor) : undefined
                ))
                .orderBy(desc(articleVers.publishedAt))
                .limit(query.limit + 1)
            .all();
    
            for (const i of list) {
                const ver = getPublicVerMeta(tx, emeta.id, i.ver);
                if (ver) vers.push(ver);
            }
    
            const hasNext = vers.length > query.limit;
            const items = hasNext ? vers.slice(0, query.limit) : vers;
            const nextCursor = hasNext && items.length > 0
                ? vers[vers.length - 1]!.publishedAt
                : null;
    
            return {
                entity: emeta,
                vers: items,
                nextCursor
            };
        });
}

export async function getPublicArticleContent(conn: Conn, slug: ArticleSlug, ver: ArticleVer): Promise<string> {
    const { aid, filePath } = conn.transaction(tx => {
        const aid = tx.select({ id: articles.id })
            .from(articles)
            .where(and(
                publicArticleVisible,
                eq(articles.slug, slug)
            ))
        .get();
        if (!aid) throw new ArticleNotExistsError();
        const fp = getArticleContentPath(tx, and(eq(articleVers.articleId, aid.id), eq(articleVers.ver, ver), publicVerVisible)!);
        if (!fp) throw new ArticleVerNotExistsError();
        return {
            aid: aid.id,
            filePath: fp
        };
    });
    
    return await readFile(path.join(STORAGE_ARTICLES, aid, filePath), { encoding: "utf-8" });
}

export function getPublicArticlesByAuthor(conn: Conn, query: ArticleQuery): PublicArticleLimitResp {
    return conn.transaction(tx => {
        const slugs = tx.select({ slug: articles.slug })
        .from(articles)
        .where(and(
            publicArticleVisible,
            eq(articles.authorId, query.uid),
            query.cursor ? lte(articles.id, query.cursor) : undefined
        ))
        .orderBy(desc(articles.id))
        .limit(query.limit + 1)
    .all();

        const results: PublicArticleResp[] = [];

        for (const slug of slugs) {
            if (slug.slug) {
                const rt = getPublicArticleMeta(tx, slug.slug);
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

export function searchPublicArticles(conn: Conn, query: ArticleSearchQuery): PublicArticleLimitResp {
    return conn.transaction(tx => {
        const pattern = `%${escapeLikePattern(query.text)}%`;

        const cond = [publicArticleVisible];
        if (query.match === "slug") cond.push(buildLikeSql(articles.slug, pattern));
        else if (query.match === "title") cond.push(buildLikeSql(articleVers.title, pattern));
        else if (query.match === "summary") cond.push(buildLikeSql(articleVers.summary, pattern));
        if (query.tags) {
            cond.push(inArray(
                articles.id,
                tx.select({ articleId: articleTags.articleId })
                .from(articleTags)
                .where(inArray(articleTags.tag, query.tags)) // 文章包含指定 tag
                .groupBy(articleTags.articleId)
                .having(eq(count(sql`distinct ${articleTags.tag}`), query.tags.length)) // 获取包含所有指定 tag 的文章
            ));
        }

        const slugs = tx
            .select({ slug: articles.slug })
            .from(articles)
            .innerJoin(articleVers, and(
                    gt(articles.currentVer, 0),
                    eq(articles.id, articleVers.articleId),
                    eq(articles.currentVer, articleVers.ver),
                    query.cursor ? lte(articles.id, query.cursor) : undefined
                )
            ) // join 所有已发布文章及其当前版本
            .where(and(...cond))
            .orderBy(desc(articles.id))
            .limit(query.limit + 1)
        .all();

        const results: PublicArticleResp[] = [];

        for (const slug of slugs) {
            if (slug.slug) {
                const rt = getPublicArticleMeta(tx, slug.slug);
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
