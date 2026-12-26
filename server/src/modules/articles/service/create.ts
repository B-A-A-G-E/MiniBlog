import { randomUUIDv7 } from "node:crypto";

import { unlink, writeFile, mkdir, access, constants } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES, ARTICLE_FILE_EXTENSION, DRAFT_LIVING_TIME } from "@/common/constant.js";

import { eq, and, max } from "drizzle-orm";
import { articles, articleVers } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import type {
    ArticleId,
    CreateArticleBody,
    CreateDraftBody
} from "@blog/shared/articles/schemas/index.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { ArticleNotExistsError, RequireAuthorError } from "../error.js";
import { FileNotExistsError } from "#/files/error.js";

import { addTags } from "./tag.js";
import { recordArticleEvent } from "./audit.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";
import { verifyExistsAndAuthor } from "./verify.js";

export function createArticle(conn: Conn, body: CreateArticleBody, uid: UserId): ArticleId {
    return conn.transaction(tx => {
        const id = randomUUIDv7();

        tx.insert(articles)
            .values({
                id,
                authorId: uid,
                desiredSlug: body.desiredSlug
            })
        .run();
        
        if (body.tags) addTags(tx, id, body.tags);

        recordArticleEvent(tx, { aid: id, event: "created", uid });
        
        return id;
    });
}

export async function createDraft(conn: Conn, aid: ArticleId, body: CreateDraftBody, uid: UserId) {
    let absPath: string | null = null;
    let basis = null;
    try {
        basis = conn.transaction(tx => {
            const art = verifyExistsAndAuthor(tx, aid, uid, { editCount: articles.editCount });

            const ver = tx
                .select({ ver: max(articleVers.ver) })
                .from(articleVers)
                .where(eq(articleVers.articleId, aid))
            .get();
        
            const newVer = ver && ver.ver ? ver.ver + 1 : 1;
            const relPath = `v${newVer}.${ARTICLE_FILE_EXTENSION}`;

            tx.insert(articleVers)
                .values({
                    articleId: art.id,
                    ver: newVer,
                    status: "draft",
                    title: body.title,
                    summary: body.summary,
                    filePath: relPath,
                    expiresAt: getTimeInSec() + DRAFT_LIVING_TIME
                })
            .run();

            tx.update(articles)
                .set({ editCount: art.editCount + 1 })
                .where(eq(articles.id, aid))
            .run();
            
            return {
                aid: art.id,
                ver: newVer,
                relPath
            };
        });
        
        const dir = path.join(STORAGE_ARTICLES, aid);
        absPath = path.join(dir, basis.relPath);
        await access(dir, constants.F_OK | constants.W_OK)
            .catch(() => mkdir(dir));
        await writeFile(absPath, body.content);


        recordArticleEvent(conn, { aid: aid, ver: basis.ver, event: "created", uid });

    } catch (err) {
        if (absPath) await unlink(absPath).catch (() => {});
        if (basis) {
            conn.delete(articleVers)
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.ver, basis.ver)
                ))
            .run();
        }

        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("articles_article_id")) throw new FileNotExistsError("封面无效");
            }
        }
        throw err;
    }
}
