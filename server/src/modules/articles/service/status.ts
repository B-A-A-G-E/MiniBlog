import { TRASHED_ARTICLE_LIVING_TIME } from "@/common/constant.js";

import { eq, and } from "drizzle-orm";
import { articles } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";

import type {
    ArticleId
} from "@blog/shared/articles/schemas/index.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { recordArticleEvent } from "./audit.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { verifyExistsAndAuthor } from "./verify.js";
import { ArticleNotExistsError } from "../error.js";
import { ConflictError } from "@/common/error.js";
import { articleCode } from "@Blog/shared/errors/code.js";

export function changeArticleVisible(conn: Conn, aid: ArticleId, vis: boolean, uid: UserId) {
    conn.transaction(tx => {
        const art = verifyExistsAndAuthor(tx, aid, uid, { status: articles.status });

        if (art.status === "archived") throw new ConflictError(articleCode.ARTICLE_ARCHIVED, "归档文章不可操作可见性");

        tx.update(articles)
            .set({ status: vis ? "normal" : "hidden" })
            .where(and(
                eq(articles.id, aid),
                eq(articles.authorId, uid)
            ))
        .run();
        
        recordArticleEvent(tx, { aid, event: vis ? "shown" : "hidden", uid });
    });
}

export function setArticleTrashed(conn: Conn, aid: ArticleId, trashed: boolean, force: boolean, uid: UserId) {
    conn.transaction(tx => {
        const art = verifyExistsAndAuthor(tx, aid, uid, { status: articles.status, expiresAt: articles.expiresAt });

        const now = getTimeInSec();
        const expired = !!(art.expiresAt && art.expiresAt < now);

        if (expired && !trashed) throw new ArticleNotExistsError();
        if (art.status === "archived" && trashed) throw new ConflictError(articleCode.ARTICLE_ARCHIVED, "归档文章不可删除");
        if ((art.status === "trashed" && trashed) || (art.status !== "trashed" && !trashed))
            return; // 静默

        tx.update(articles)
            .set({
                status: trashed ? "trashed" : "normal", // 归档文章不可删除
                expiresAt: trashed ? (force ? now : now + TRASHED_ARTICLE_LIVING_TIME) : null
            })
            .where(and(
                eq(articles.id, aid),
                eq(articles.authorId, uid)
            ))
        .run();
        
        recordArticleEvent(tx, { aid, event: trashed ? "trashed" : "restored", uid });
    });
}
