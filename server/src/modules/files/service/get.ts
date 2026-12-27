import { eq, gt, isNull, inArray, and, or } from "drizzle-orm";

import type { FileId, FileResp } from "@Blog/shared/files/schema.js";
import type { ArticleId } from "@Blog/shared/articles/schemas/index.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";
import { fileVisible } from "../repo.js";

import type { CommentId } from "@Blog/shared/comments/schema.js";

import { FileNotExistsError } from "../error.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

export function getFileById(conn: Conn, id: FileId): typeof files.$inferSelect {
    const file = conn.select().from(files).where(and((fileVisible(), eq(files.id, id)))).get();
    if (!file) throw new FileNotExistsError();
    return file;
}

export function getFilesByAid(conn: Conn, id: ArticleId): FileResp {
    return conn
        .select({ originId: files.id, prvwId: files.prvwId })
        .from(files)
        .where(and(
            fileVisible(),
            eq(files.articleId, id),
            eq(files.isPrvw, false),
            or(isNull(files.expiresAt), gt(files.expiresAt, getTimeInSec()))
        ))
    .all();
}

export function getFilesByCid(conn: Conn, id: CommentId): FileResp {
    return conn
        .select({ originId: files.id, prvwId: files.prvwId })
        .from(files)
        .where(and(
            fileVisible(),
            eq(files.commentId, id),
            eq(files.isPrvw, false),
            or(isNull(files.expiresAt), gt(files.expiresAt, getTimeInSec()))
        ))
    .all();
}

export function getFilesByPrvwIds(conn: Conn, ids: FileId[]): FileResp {
    return (conn
        .select({ originId: files.id, prvwId: files.prvwId })
        .from(files)
        .where(and(
            fileVisible(),
            inArray(files.prvwId, ids),
            eq(files.isPrvw, false)
        ))
    .all());
}
