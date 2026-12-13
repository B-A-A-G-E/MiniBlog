import { articleEvents } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type {
    ArticleEvent,
    ArticleId
} from "@blog/shared/articles/schema.js";
import type { UserId } from "@blog/shared/users/schema.js";
import { fileIdSchema } from "@blog/shared/files/schema.js";
import type { FileId } from "@blog/shared/files/schema.js";

import { AppError } from "@/common/error.js";
import { ArticleNotExistsError } from "../error.js";
import { UserNotExistsError } from "#/users/error.js";
import { articleCode } from "@blog/shared/errors/code.js";

import { verifyFileUsable } from "#/files/service/verify.js";

const FILE_URL_RE = /\/api\/files\/([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/gi;

export function verifyArticleContentImages(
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

export function recordArticleEvent(conn: Conn, { aid, ver, event, uid }: { aid: ArticleId, ver?: number, event: ArticleEvent, uid: UserId }) {
    try {
        conn.insert(articleEvents)
            .values({
                articleId: aid,
                articleVer: ver,
                operatorId: uid,
                event: event,
            })
        .run();
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("article_events.article_id")) throw new ArticleNotExistsError();
                if (err.message.includes("article_events.operator_id")) throw new UserNotExistsError();
            }
        }
        throw err;
    }
}
