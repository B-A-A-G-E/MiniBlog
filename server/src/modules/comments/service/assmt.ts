import { eq, lte, and, desc, sql } from "drizzle-orm";
import type { Conn } from "@/db/index.js";
import { comments, userCommentAssmts } from "@/db/schema.js";
import { SqliteError } from "better-sqlite3";

import type {
    CommentAssmtBody,
    UserCommentAssmtsResp,
    CommentAssmtsResp
} from "@Blog/shared/comments/schema.js";
import type { CommentId, UserId } from "@Blog/shared/schema.js";

import type { LikeStatus, NumCursorQuery } from "@Blog/shared/schema.js";

import { CommentNotExistsError } from "../error.js";
import { UserNotExistsError } from "#/users/error.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { verifyExistsAndAuthor } from "./verify.js";

function calcAssmtDelta(
    origin: LikeStatus | undefined,
    current: LikeStatus | undefined,
): { likeCount: number, dislikeCount: number } {
    const prevLike = origin ?? 0;
    const nextLike = current ?? prevLike;

    const delta = { likeCount: 0, dislikeCount: 0 };

    if (prevLike !== nextLike) {
        if (prevLike === 1) delta.likeCount -= 1;
        else if (prevLike === -1) delta.dislikeCount -= 1;

        if (nextLike === 1) delta.likeCount += 1;
        else if (nextLike === -1) delta.dislikeCount += 1;
    }

    return delta;
}

export function getAssmtsByUid(conn: Conn, query: NumCursorQuery, uid: UserId): UserCommentAssmtsResp {
    const rt = conn.select({
            id: userCommentAssmts.id,
            commentId: userCommentAssmts.commentId,
            hiddenBy: comments.hiddenBy,
            likeStatus: userCommentAssmts.likeStatus,
            updatedAt: userCommentAssmts.updatedAt
        })
        .from(userCommentAssmts)
        .innerJoin(comments, eq(userCommentAssmts.commentId, comments.id))
        .where(and(
            eq(userCommentAssmts.userId, uid),
            query.cursor ? lte(userCommentAssmts.id, query.cursor) : undefined
        )) // 评价后评论可见性可能更改，此处不过滤，返回隐藏者
        .orderBy(desc(userCommentAssmts.id))
        .limit(query.limit + 1)
    .all()
    .map(r => {return {
        id: r.id,
        commentId: r.commentId,
        hiddenBy: r.hiddenBy,
        likeStatus: r.likeStatus,
        updatedAt: r.updatedAt
    }});

    const hasNext = rt.length > query.limit;
    const items = hasNext ? rt.slice(0, query.limit) : rt;
    const nextCursor = hasNext && items.length > 0
        ? rt[rt.length - 1]!.id
        : null;
    
    return { items, nextCursor };
}

export function getCommentAssmts(conn: Conn, cid: CommentId, query: NumCursorQuery, uid: UserId): CommentAssmtsResp {
    return conn.transaction(tx => {
        verifyExistsAndAuthor(tx, cid, uid, {});
        
        const rt = tx.select({
                id: userCommentAssmts.id,
                userId: userCommentAssmts.userId,
                likeStatus: userCommentAssmts.likeStatus,
                updatedAt: userCommentAssmts.updatedAt
            })
            .from(userCommentAssmts)
            .where(and(
                eq(userCommentAssmts.commentId, cid),
                query.cursor ? lte(userCommentAssmts.id, query.cursor) : undefined
            ))
            .orderBy(desc(userCommentAssmts.id))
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

export function updateCommentAssmt(conn: Conn, cid: CommentId, body: CommentAssmtBody, uid: UserId) {
    try {
        conn.transaction(tx => {
            const value = {
                userId: uid,
                commentId: cid,
                likeStatus: body.likeStatus,
                updatedAt: getTimeInSec() // 更新用
            };

            const delta = calcAssmtDelta(
                tx.select({ likeStatus: userCommentAssmts.likeStatus })
                    .from(userCommentAssmts)
                    .where(and(
                        eq(userCommentAssmts.commentId, cid),
                        eq(userCommentAssmts.userId, uid)
                    ))
                .get()?.likeStatus,
                body.likeStatus
            );

            tx.update(comments)
                .set({
                    likeCount: sql`${comments.likeCount} + ${delta.likeCount}`,
                    dislikeCount: sql`${comments.dislikeCount} + ${delta.dislikeCount}`
                })
                .where(eq(comments.id, cid))
            .run();

            tx.insert(userCommentAssmts)
                .values(value)
                .onConflictDoUpdate({
                    target: [userCommentAssmts.userId, userCommentAssmts.commentId],
                    set: value
                })
            .run();
        });
    } catch (err) {
        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("user_comment_assmts.comment_id")) throw new CommentNotExistsError();
            }
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("user_comment_assmts.user_id")) throw new UserNotExistsError();
            }
        }
        throw err;
    }
}
