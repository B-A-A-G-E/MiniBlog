import { eq, and } from "drizzle-orm";

import type { FilePurpose } from "@Blog/shared/files/schema.js";
import type { FileId, ArticleId, CommentId, UserId } from "@Blog/shared/schema.js";

import type { Conn } from "@/db/index.js";
import { articles, comments, files } from "@/db/schema.js";
import { fileVisible } from "../repo.js";

import { articleCode, filesCode, generalCode } from "@Blog/shared/errors/code.js";
import { AppError, ForbiddenError } from "@/common/error.js";
import { FileNotExistsError } from "../error.js";
import { ArticleNotExistsError } from "#/articles/error.js";
import { CommentNotExistsError } from "#/comments/error.js";

import { safeVerifyExistsAndAuthor as safeVerifyArticle } from "#/articles/service/verify.js";
import { safeVerifyExistsAndAuthor as safeVerifyComment } from "#/comments/service/verify.js";

export function verifyFileUsable(conn: Conn, id: FileId, purpose: FilePurpose, aid?: ArticleId, cid?: CommentId) {
    const f = conn
        .select({
            prvwId: files.prvwId,
            purpose: files.purpose,
            aid: files.articleId,
            cid: files.commentId
        })
        .from(files)
        .where(and(
            fileVisible(),
            eq(files.id, id)
        ))
    .get();
    
    if (!f) throw new FileNotExistsError();

    if (f.purpose !== purpose || f.aid !== (aid ?? null) || f.cid !== (cid ?? null))
        throw new AppError(filesCode.FILE_PURPOSE_MISMATCH, "设定的文件用途与实际不符", 422);
    if (f.prvwId)
        throw new AppError(filesCode.REQUIRE_PRVW, "应使用预览图", 422);
}

export function verifyFileAccessible(conn: Conn, file: typeof files.$inferSelect, uid: UserId) {
    if (file.uploaderId !== uid) { // 上传者有权访问自己的文件
        if (file.articleId) {
            const artRt = safeVerifyArticle(
                conn,
                file.articleId,
                uid,
                { status: articles.status, currentVer: articles.currentVer }
            );
            if (artRt.code === articleCode.ARTICLE_NOT_EXISTS) throw new ArticleNotExistsError();
            if (
                artRt.code === generalCode.REQUIRE_AUTHOR
                && (artRt.art.status !== "normal" && artRt.art.status !== "archived" || artRt.art.currentVer === 0)
            ) throw new ForbiddenError(generalCode.FORBIDDEN, "无权访问该文件");
        } else if (file.commentId) {
            const cmtRt = safeVerifyComment(conn, file.commentId, uid, { hiddenBy: comments.hiddenBy }, "either");
            if (cmtRt.code === "NOT_EXISTS") throw new CommentNotExistsError();
            if (cmtRt.code === "REQUIRE_EITHER" && cmtRt.cmt?.hiddenBy) throw new ForbiddenError(generalCode.FORBIDDEN, "无权访问该文件");
        }
    }
}
