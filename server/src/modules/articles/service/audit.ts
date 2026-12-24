import { articleEvents } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type {
    ArticleEvent,
    ArticleId
} from "@Blog/shared/articles/schemas/index.js";
import type { UserId } from "@Blog/shared/users/schema.js";

import { ArticleNotExistsError } from "../error.js";
import { UserNotExistsError } from "#/users/error.js";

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
