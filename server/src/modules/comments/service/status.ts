import { eq } from "drizzle-orm";
import type { Conn } from "@/db/index.js";
import { comments } from "@/db/schema.js";

import type { CommentId, UserId } from "@Blog/shared/schema.js";

import { verifyExistsAndAuthor } from "./verify.js";
import { ConflictError } from "@/common/error.js";
import { commentCode } from "@Blog/shared/errors/code.js";

export function changeCommentVisible(conn: Conn, cid: CommentId, vis: boolean, uid: UserId) {
    conn.transaction(tx => {
        const cmt = verifyExistsAndAuthor(tx, cid, uid, { hiddenBy: comments.hiddenBy }, "either");

        if (cmt.hiddenBy && cmt.hiddenBy !== uid)
            throw new ConflictError(commentCode.COMMENT_HIDDEN_BY_OTHER, "评论已被他人隐藏");

        tx.update(comments)
            .set({ hiddenBy: vis ? null : uid })
            .where(eq(comments.id, cid))
        .run();
    });
}
