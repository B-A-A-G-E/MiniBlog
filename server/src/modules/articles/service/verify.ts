import { eq, and, SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

import type { Conn } from "@/db/index.js";
import { articles } from "@/db/schema.js";
import { articleVisible } from "../repo.js";

import type { ArticleId } from "@Blog/shared/articles/schemas/index.js";
import type { UserId } from "@Blog/shared/users/schema.js";

import { ArticleNotExistsError, RequireAuthorError } from "../error.js";

export function verifyExistsAndAuthor
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    aid: ArticleId,
    uid: UserId, fields: T
) {
    const art = conn.select({
            ...fields,
            id: articles.id,
            authorId: articles.authorId
        })
        .from(articles)
        .where(and(
            articleVisible(),
            eq(articles.id, aid)
        ))
    .get();

    if (!art) throw new ArticleNotExistsError();
    else if (art.authorId !== uid) throw new RequireAuthorError();
    
    return art;
}
