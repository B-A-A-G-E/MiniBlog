import { readFile } from "node:fs/promises";
import path from "node:path";

import { eq, and } from "drizzle-orm";
import { articles, articleVers } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type {
    ArticleId
} from "@blog/shared/articles/schemas/index.js";
import type { UserId } from "@blog/shared/users/schema.js";
import { fileIdSchema } from "@Blog/shared/files/schema.js";
import type { FileId } from "@Blog/shared/files/schema.js";

import { AppError } from "@/common/error.js";
import { articleCode } from "@Blog/shared/errors/code.js";
import { ArticleNotExistsError, ArticleSlugRegdError, ArticleVerNotExistsError, RequireAuthorError } from "../error.js";

import { verifyFileUsable } from "#/files/service/index.js";
import { recordArticleEvent } from "./audit.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { STORAGE_ARTICLES } from "@/common/constant.js";
import { verifyExistsAndAuthor } from "./verify.js";

const FILE_URL_RE = /\/api\/files\/([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/gi;

function verifyArticleContentImages(
    conn: Conn,
    content: string,
    aid: ArticleId,
    uid: UserId,
): FileId[] {
    // 白名单：拒绝外部 URL 的图片引用
    // 匹配 <img src="..." /> 和 ![alt](...) 中的 src/url
    const externalImgRe = /(?:!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src=["']([^"']+)["'])/gi;
    let m: RegExpExecArray | null;
    while ((m = externalImgRe.exec(content)) !== null) {
        const url = m[1] ?? m[2];
        if (url && !url.startsWith("/api/files/")) {
            throw new AppError(
                articleCode.ARTICLE_IMAGE_INVALID,
                `文章正文图片必须使用 /api/files/ 路径，不允许外部 URL：${url}`,
                400,
            );
        }
    }

    // 提取所有 fid（去重）
    const fids = new Set<string>();
    FILE_URL_RE.lastIndex = 0;  // 全局正则复用前重置 lastIndex
    while ((m = FILE_URL_RE.exec(content)) !== null) {
        const fid = m[1];
        if (fid !== undefined) fids.add(fid);
    }

    // 逐个校验
    const result: FileId[] = [];
    for (const raw of fids) {
        const parsed = fileIdSchema.safeParse(raw);
        if (!parsed.success) {
            throw new AppError(articleCode.ARTICLE_IMAGE_INVALID, `非法的文件 ID：${raw}`, 400);
        }
        const fid = parsed.data;

        // verifyFileUsable 内部会校验：文件存在、purpose 匹配、归属、关联实体、是否过期
        verifyFileUsable(conn, fid, "article", aid);

        result.push(fid);
    }

    return result;
}

export async function submitVer(conn: Conn, aid: ArticleId, uid: UserId) {
    try {
        const now = getTimeInSec();

        // 放在 UPDATE article_vers 无法确认是文章还是版本不存在，放在 UPDATE articles 会被前一条 UPDATE 截断
        const { ver, fp } = conn.transaction(tx => {
            verifyExistsAndAuthor(tx, aid, uid, {});
            
            const ver = tx
                .select({
                    ver: articleVers.ver,
                    fp: articleVers.filePath })
                .from(articleVers)
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.status, "draft") // 草稿一定为最新版
                ))
            .get();
            
            if (!ver) throw new ArticleVerNotExistsError();

            return { ver: ver.ver, fp: ver.fp };
        });
        
        verifyArticleContentImages(
            conn,
            await readFile(
                path.join(STORAGE_ARTICLES, aid, fp),
                { encoding: "utf-8" }
            ),
            aid,
            uid
        );
        
        conn.transaction(tx => {
            const vbasis = tx.update(articleVers)
                .set({
                    status: "published",
                    publishedAt: now,
                    expiresAt: null
                })
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.ver, ver)
                ))
                .returning()
            .get();
            
            tx.update(articles)
                .set({
                    slug: articles.desiredSlug,
                    currentVer: vbasis.ver,
                    updatedAt: now
                })
                .where(eq(articles.id, aid))
            .run(); // aid 不存在的情况已被处理

            recordArticleEvent(tx, { aid, ver: vbasis.ver, event: "submitted", uid });
            recordArticleEvent(tx, { aid, ver: vbasis.ver, event: "published", uid });
        });
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
                if (err.message.includes("articles.slug")) throw new ArticleSlugRegdError();
            }
        }
        throw err;
    }
}
