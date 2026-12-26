// ai generated
import path from "node:path";
import { readdir, stat, unlink } from "node:fs/promises";

import { lt, eq, and, isNotNull, inArray } from "drizzle-orm";

import { db } from "@/db/index.js";
import { articles, articleVers, files, verifyCodes, refreshTokens } from "@/db/schema.js";
import { STORAGE_ARTICLES, STORAGE_UPLOADS_DIR, STORAGE_TMP } from "@/common/constant.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

const TMP_MAX_AGE_SEC = 3600; // tmp 目录文件保留 1 小时

/** 安全删除磁盘文件，失败不抛错（文件可能已被删/移动） */
async function safeUnlink(absPath: string): Promise<void> {
    await unlink(absPath).catch(() => {});
}

/** 删除一组绝对路径的文件 */
async function safeUnlinkAll(paths: string[]): Promise<void> {
    await Promise.all(paths.map(safeUnlink));
}

/**
 * 清理过期数据。
 * 由 scheduler 每日执行，也可手动调用。
 */
export async function cleanupExpiredData(log: { info: (msg: string, obj?: unknown) => void }): Promise<void> {
    const now = getTimeInSec();

    // 1. 过期草稿：先收集正文文件路径，删 DB 行（CASCADE 不删磁盘），再删文件
    const expiredDrafts = db
        .select({ articleId: articleVers.articleId, filePath: articleVers.filePath })
        .from(articleVers)
        .where(and(
            eq(articleVers.status, "draft"),
            isNotNull(articleVers.expiresAt),
            lt(articleVers.expiresAt, now),
        ))
        .all();

    if (expiredDrafts.length > 0) {
        db.delete(articleVers)
            .where(and(
                eq(articleVers.status, "draft"),
                isNotNull(articleVers.expiresAt),
                lt(articleVers.expiresAt, now),
            ))
            .run();

        await safeUnlinkAll(expiredDrafts.map(v =>
            path.join(STORAGE_ARTICLES, v.articleId, v.filePath)
        ));
    }

    // 2. 回收站过期文章：收集正文文件 + 关联文件（原图+预览图）路径
    const expiredArticles = db
        .select({ id: articles.id })
        .from(articles)
        .where(and(
            eq(articles.status, "trashed"),
            isNotNull(articles.expiresAt),
            lt(articles.expiresAt, now),
        ))
        .all();

    if (expiredArticles.length > 0) {
        const aids = expiredArticles.map(a => a.id);

        // 文章的正文文件（所有版本）
        const vers = db
            .select({ articleId: articleVers.articleId, filePath: articleVers.filePath })
            .from(articleVers)
            .where(inArray(articleVers.articleId, aids))
            .all();

        // 文章关联的文件（原图 + 预览图）
        const articleFiles = db
            .select({ path: files.path, purpose: files.purpose, isPrvw: files.isPrvw })
            .from(files)
            .where(inArray(files.articleId, aids))
            .all();

        // 删文章（CASCADE 删 article_vers / article_tags / files / comments 等 DB 行）
        db.delete(articles).where(inArray(articles.id, aids)).run();

        // 删磁盘文件
        await safeUnlinkAll(vers.map(v =>
            path.join(STORAGE_ARTICLES, v.articleId, v.filePath)
        ));
        await safeUnlinkAll(articleFiles.map(f =>
            path.join(STORAGE_UPLOADS_DIR[f.purpose], f.path)
        ));
    }

    // 3. 过期临时文件（未关联到文章/评论）
    const expiredFiles = db
        .select({ path: files.path, purpose: files.purpose })
        .from(files)
        .where(and(
            isNotNull(files.expiresAt),
            lt(files.expiresAt, now),
        ))
        .all();

    if (expiredFiles.length > 0) {
        db.delete(files)
            .where(and(
                isNotNull(files.expiresAt),
                lt(files.expiresAt, now),
            ))
            .run();

        await safeUnlinkAll(expiredFiles.map(f =>
            path.join(STORAGE_UPLOADS_DIR[f.purpose], f.path)
        ));
    }

    // 4. 过期验证码 / refresh token（无磁盘文件）
    db.delete(verifyCodes).where(lt(verifyCodes.expiresAt, now)).run();
    db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, now)).run();

    // 5. 清理 storage/tmp 下的陈旧文件
    await cleanupTmpDir(now);
}

/** 清理 STORAGE_TMP 下修改时间超过 TMP_MAX_AGE_SEC 的文件 */
async function cleanupTmpDir(nowSec: number): Promise<void> {
    let entries: string[];
    try {
        entries = await readdir(STORAGE_TMP);
    } catch {
        return; // 目录不存在，忽略
    }

    await Promise.all(entries.map(async (name) => {
        const abs = path.join(STORAGE_TMP, name);
        try {
            const st = await stat(abs);
            if (st.isFile() && (nowSec - Math.floor(st.mtimeMs / 1000)) > TMP_MAX_AGE_SEC) {
                await safeUnlink(abs);
            }
        } catch {
            // 文件在遍历期间被删，忽略
        }
    }));
}
