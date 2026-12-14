import { randomUUIDv7 } from "node:crypto";

import { readFile, unlink, writeFile, mkdir, access, constants } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES, ARTICLE_FILE_EXTENSION, TRASHED_ARTICLE_LIVING_TIME, DRAFT_LIVING_TIME } from "@/common/constant.js";

import { eq, and, max } from "drizzle-orm";
import { articles, articleVers } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import { verifyFileUsable } from "#/files/service/verify.js";

import type {
    ArticleId,
    CreateArticleBody,
    CreateDraftBody,
    UpdateArticleBody
} from "@blog/shared/articles/schema.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { ArticleNotExistsError, ArticleSlugRegdError, ArticleVerNotExistsError } from "../error.js";
import { FileNotExistsError } from "#/files/error.js";

import { recordArticleEvent } from "./audit.js";

export function createArticle(conn: Conn, body: CreateArticleBody, uid: UserId): ArticleId {
    return conn.transaction(tx => {
        const id = randomUUIDv7();

        tx.insert(articles)
            .values({
                id,
                authorId: uid,
                desiredSlug: body.desiredSlug
            })
        .run();

        recordArticleEvent(tx, { aid: id, event: "created", uid });
        
        return id;
    });
}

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

export async function createDraft(conn: Conn, aid: ArticleId, body: CreateDraftBody, uid: UserId) {
    let absPath: string | null = null;
    let basis = null;
    try {
        basis = conn.transaction(tx => {
            const id = conn
                .select({ id: articles.id })
                .from(articles)
                .where(and(
                    eq(articles.authorId, uid),
                    eq(articles.id, aid)
                ))
            .get();
            if (!id) throw new ArticleNotExistsError();

            const ver = conn
                .select({ ver: max(articleVers.ver) })
                .from(articleVers)
                .where(eq(articleVers.articleId, aid))
            .get();
        
            const newVer = ver && ver.ver ? ver.ver + 1 : 1;
            const relPath = `v${newVer}.${ARTICLE_FILE_EXTENSION}`;

            conn.insert(articleVers)
                .values({
                    articleId: id.id,
                    ver: newVer,
                    status: "draft",
                    title: body.title,
                    summary: body.summary,
                    filePath: relPath,
                    expiresAt: Math.floor(new Date().getTime() / 1000) + DRAFT_LIVING_TIME
                })
            .run();
            
            return {
                aid: id.id,
                ver: newVer,
                relPath
            };
        });
        
        const dir = path.join(STORAGE_ARTICLES, aid);
        absPath = path.join(dir, basis.relPath);
        await access(dir, constants.F_OK | constants.W_OK)
            .catch(() => mkdir(dir));
        await writeFile(absPath, body.content);


        recordArticleEvent(conn, { aid: aid, ver: basis.ver, event: "created", uid });

    } catch (err) {
        if (absPath) await unlink(absPath).catch (() => {});
        if (basis) {
            conn.delete(articleVers)
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.ver, basis.ver)
                ))
            .run();
        }

        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("articles_article_id")) throw new FileNotExistsError("封面无效");
            }
        }
        throw err;
    }
}

export async function updateArticle(conn: Conn, aid: ArticleId, body: UpdateArticleBody, uid: UserId) {
    let absPath: string | null = null;
    let oldContent: string | null = null;
    try {
        const basis = conn.transaction(tx => {
            const id = tx
                .select({ id: articles.id })
                .from(articles)
                .where(and(
                    eq(articles.authorId, uid),
                    eq(articles.id, aid)
                ))
            .get();
            if (!id) throw new ArticleNotExistsError();

            const rt = tx
                .select({
                    ver: articleVers.ver,
                    filePath: articleVers.filePath
                })
                .from(articleVers)
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.status, "draft")
                ))
            .get();
            if (!rt && (body.title !== undefined || body.summary !== undefined || body.content !== undefined))
                throw new ArticleVerNotExistsError(); // 仅当需要更新版本内容时抛错
            return { ver: rt?.ver, filePath: rt?.filePath };
        });
        
        if (basis.filePath) {
            absPath = path.join(STORAGE_ARTICLES, aid, basis.filePath);
            oldContent = await readFile(absPath, { encoding: "utf-8" });
            if (body.content) await writeFile(absPath, body.content); // 更新正文
        }

        conn.transaction(tx => {
            if (body.coverId) verifyFileUsable(tx, body.coverId, "cover", aid);
            tx.update(articles)
                .set({
                    desiredSlug: body.desiredSlug,
                    coverId: body.coverId
                })
                .where(eq(articles.id, aid))
            .run();
            if (body.title !== undefined || body.summary !== undefined) {
                tx.update(articleVers)
                    .set({
                        title: body.title,
                        summary: body.summary,
                    })
                    .where(eq(articleVers.status, "draft"))
                .run();
            } // 当只有 body.content !== undefined 时 UPDATE SET 仍全为空，故不使用 basis.ver 或 basis.filePath 判断

            if (body.desiredSlug !== undefined || body.coverId !== undefined)
                recordArticleEvent(tx, { aid, event: "updated", uid });
            if (basis.ver)
                recordArticleEvent(tx, { aid, ver: basis.ver, event: "updated", uid });
        });
    } catch (err) {
        if (absPath && oldContent) await writeFile(absPath, oldContent); // 改回原文

        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("articles.article_id")) throw new FileNotExistsError("封面无效");
            }
        }
        throw err;
    }
}

export function changeArticleVisible(conn: Conn, aid: ArticleId, vis: boolean, uid: UserId) {
    const rt = conn
        .update(articles)
        .set({ status: vis ? "normal" : "hidden" }) // 归档文章不可隐藏
        .where(and(
            eq(articles.id, aid),
            eq(articles.authorId, uid)
        ))
    .run();
    
    recordArticleEvent(conn, { aid, event: vis ? "shown" : "hidden", uid });
    
    if (rt.changes === 0) throw new ArticleNotExistsError();
}

export function setArticleTrashed(conn: Conn, aid: ArticleId, trashed: boolean, uid: UserId) {
    const rt = conn.update(articles)
        .set({
            status: trashed ? "trashed" : "normal", // 归档文章不可删除
            expiresAt: trashed ?  Math.floor(new Date().getTime() / 1000) + TRASHED_ARTICLE_LIVING_TIME : null
        })
        .where(and(
            eq(articles.id, aid),
            eq(articles.authorId, uid)
        ))
    .run();
    
    recordArticleEvent(conn, { aid, event: trashed ? "trashed" : "restored", uid });

    if (!rt) throw new ArticleNotExistsError();
}
