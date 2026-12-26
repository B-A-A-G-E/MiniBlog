import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ARTICLES } from "@/common/constant.js";

import { eq, and } from "drizzle-orm";
import { articles, articleVers } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import { SqliteError } from "better-sqlite3";

import { verifyFileUsable } from "#/files/service/index.js";

import type {
    ArticleId,
    UpdateArticleBody
} from "@blog/shared/articles/schemas/index.js";
import type { UserId } from "@blog/shared/users/schema.js";

import { ArticleNotExistsError, ArticleVerNotExistsError, RequireAuthorError } from "../error.js";
import { FileNotExistsError } from "#/files/error.js";

import { addTags, deleteTags } from "./tag.js";
import { recordArticleEvent } from "./audit.js";
import { verifyExistsAndAuthor } from "./verify.js";

// ?!屎屎!?
export async function updateArticle(conn: Conn, aid: ArticleId, body: UpdateArticleBody, uid: UserId) {
    let absPath: string | null = null;
    let oldContent: string | null = null;
    try {
        const { editCount, ver, filePath } = conn.transaction(tx => {
            const art = verifyExistsAndAuthor(tx, aid, uid, { editCount: articles.editCount });

            const rt = tx
                .select({
                    ver: articleVers.ver,
                    filePath: articleVers.filePath
                })
                .from(articleVers)
                .where(and(
                    eq(articleVers.articleId, aid),
                    eq(articleVers.status, "draft")
                ))
            .get();
            if (!rt && (body.title !== undefined || body.summary !== undefined || body.content !== undefined))
                throw new ArticleVerNotExistsError("当前文章不存在草稿"); // 仅当需要更新版本内容时抛错；若无草稿应调用新建草稿接口，故抛错
            return { editCount: art.editCount, ver: rt?.ver, filePath: rt?.filePath };
        });
        
        if (filePath) {
            absPath = path.join(STORAGE_ARTICLES, aid, filePath);
            oldContent = await readFile(absPath, { encoding: "utf-8" });
            if (body.content) await writeFile(absPath, body.content); // 更新正文
        }

        conn.transaction(tx => {
            if (body.coverId) verifyFileUsable(tx, body.coverId, "cover", aid);
            tx.update(articles)
                .set({
                    desiredSlug: body.desiredSlug,
                    coverId: body.coverId,
                    editCount: editCount + 1
                })
                .where(eq(articles.id, aid))
            .run();
            if (body.title !== undefined || body.summary !== undefined) {
                tx.update(articleVers)
                    .set({
                        title: body.title,
                        summary: body.summary,
                    })
                    .where(and(
                        eq(articleVers.articleId, aid),
                        eq(articleVers.status, "draft")
                    ))
                .run();
            } // 当只有 body.content !== undefined 时 UPDATE SET 仍全为空，故不使用 ver 或 filePath 判断

            if (body.delTags) deleteTags(tx, aid, body.delTags);
            if (body.newTags) addTags(tx, aid, body.newTags);

            if (body.desiredSlug !== undefined || body.coverId !== undefined)
                recordArticleEvent(tx, { aid, event: "updated", uid });
            if (ver)
                recordArticleEvent(tx, { aid, ver: ver, event: "updated", uid });
        });
    } catch (err) {
        if (absPath && oldContent) await writeFile(absPath, oldContent); // 改回原文

        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("articles.article_id")) throw new FileNotExistsError("封面无效");
            }
        }
        throw err;
    }
}
