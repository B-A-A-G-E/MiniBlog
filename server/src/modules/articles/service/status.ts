import { TRASHED_ARTICLE_LIVING_TIME } from "@/common/constant.js";

import { eq, and } from "drizzle-orm";
import { articles } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";

import type {
    ArticleId
} from "@blog/shared/articles/schemas/index.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { ArticleNotExistsError } from "../error.js";

import { recordArticleEvent } from "./audit.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { verifyExistsAndAuthor } from "./verify.js";

export function changeArticleVisible(conn: Conn, aid: ArticleId, vis: boolean, uid: UserId) {
    conn.transaction(tx => {
        verifyExistsAndAuthor(tx, aid, uid, {});

        tx.update(articles)
            .set({ status: vis ? "normal" : "hidden" }) // 归档文章不可隐藏
            .where(and(
                eq(articles.id, aid),
                eq(articles.authorId, uid)
            ))
        .run();
        
        recordArticleEvent(tx, { aid, event: vis ? "shown" : "hidden", uid });
    });
}

export function setArticleTrashed(conn: Conn, aid: ArticleId, trashed: boolean, uid: UserId) {
    conn.transaction(tx => {
        verifyExistsAndAuthor(tx, aid, uid, {});

        tx.update(articles)
            .set({
                status: trashed ? "trashed" : "normal", // 归档文章不可删除
                expiresAt: trashed ?  getTimeInSec() + TRASHED_ARTICLE_LIVING_TIME : null
            })
            .where(and(
                eq(articles.id, aid),
                eq(articles.authorId, uid)
            ))
        .run();
        
        recordArticleEvent(tx, { aid, event: trashed ? "trashed" : "restored", uid });
    });
}
