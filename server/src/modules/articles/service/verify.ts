import { eq, and, SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

import type { Conn } from "@/db/index.js";
import { articles } from "@/db/schema.js";
import { articleVisible } from "../repo.js";

import type { ArticleId, UserId } from "@Blog/shared/schema.js";

import { RequireAuthorError } from "@/common/error.js";
import { ArticleNotExistsError } from "../error.js";
import { articleCode, generalCode } from "@Blog/shared/errors/code.js";

/**
* @param fields  不应包含 articles.id, articles.authorId
*/

export function safeVerifyExists
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    aid: ArticleId,
    fields: T
) {
    const art = conn.select({
            ...fields,
            id: articles.id
        })
        .from(articles)
        .where(and(
            articleVisible(),
            eq(articles.id, aid)
        ))
    .get();

    return art ?? null;
}

export function verifyExists
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    aid: ArticleId,
    fields: T
) {
    const art = safeVerifyExists(conn, aid, fields);
    if (!art) throw new ArticleNotExistsError();
    return art;
}

export function safeVerifyExistsAndAuthor
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    aid: ArticleId,
    uid: UserId,
    fields: T
) {
    const art = safeVerifyExists(conn, aid, { ...fields, authorId: articles.authorId });

    if (!art) return { art: null, code: articleCode.ARTICLE_NOT_EXISTS };
    else if (art.authorId !== uid) return { art: null, code: generalCode.REQUIRE_AUTHOR };
    
    return { art, code: null };
}

export function verifyExistsAndAuthor
<T extends Record<string, SQL | SQLiteColumn>>(
    conn: Conn,
    aid: ArticleId,
    uid: UserId,
    fields: T
) {
    const rt = safeVerifyExistsAndAuthor(conn, aid, uid, fields);

    if (rt.code === articleCode.ARTICLE_NOT_EXISTS) throw new ArticleNotExistsError();
    else if (rt.code === generalCode.REQUIRE_AUTHOR) throw new RequireAuthorError();
    
    return rt.art;
}
