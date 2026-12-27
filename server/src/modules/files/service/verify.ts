import { eq, and } from "drizzle-orm";

import type { FileId, FilePurpose } from "@Blog/shared/files/schema.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";
import { fileVisible } from "../repo.js";

import { filesCode } from "@Blog/shared/errors/code.js";
import { AppError } from "@/common/error.js";
import { FileNotExistsError } from "../error.js";
import type { ArticleId } from "@Blog/shared/articles/schemas/index.js";
import type { CommentId } from "@Blog/shared/comments/schema.js";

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
