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

export function changeArticleVisible(conn: Conn, aid: ArticleId, vis: boolean, uid: UserId) {
    const rt = conn
        .update(articles)
        .set({ status: vis ? "normal" : "hidden" }) // 归档文章不可隐藏
        .where(and(
            eq(articles.id, aid),
            eq(articles.authorId, uid)
        ))
    .run();
    
    recordArticleEvent(conn, { aid, event: vis ? "shown" : "hidden", uid });
    
    if (rt.changes === 0) throw new ArticleNotExistsError();
}

export function setArticleTrashed(conn: Conn, aid: ArticleId, trashed: boolean, uid: UserId) {
    const rt = conn.update(articles)
        .set({
            status: trashed ? "trashed" : "normal", // 归档文章不可删除
            expiresAt: trashed ?  Math.floor(new Date().getTime() / 1000) + TRASHED_ARTICLE_LIVING_TIME : null
        })
        .where(and(
            eq(articles.id, aid),
            eq(articles.authorId, uid)
        ))
    .run();
    
    recordArticleEvent(conn, { aid, event: trashed ? "trashed" : "restored", uid });

    if (!rt) throw new ArticleNotExistsError();
}
