import { sql } from "drizzle-orm";
import * as t from "drizzle-orm/sqlite-core";
import { createSelectSchema, createInsertSchema, createUpdateSchema } from "drizzle-zod";

import { SEND_CODE_PURPOSES } from "@blog/shared/auth/constant.js";
import { MAX_NICKNAME_LEN, MAX_SIGNATURE_LEN, MIN_NICKNAME_LEN, USER_ROLES } from "@blog/shared/users/constant.js";
import type { UserId, UserRole } from "@blog/shared/users/schema.js";
import { FILE_PURPOSES } from "@blog/shared/files/constant.js";
import type { FilePurpose, FileId, FileMime } from "@blog/shared/files/schema.js";
import {
    ARTICLE_EVENTS, ARTICLE_STATUSES, ARTICLE_VER_STATUSES,
    MAX_SLUG_LEN, MAX_SUMMARY_LEN, MAX_TAG_LEN, MAX_TITLE_LEN,
    MIN_SLUG_LEN, MIN_TAG_LEN, MIN_TITLE_LEN
} from "@blog/shared/articles/constant.js";
import type { ArticleStatus, ArticleId, ArticleEvent, ArticleVerStatus } from "@blog/shared/articles/schema.js";
import { COMMENT_STATUSES } from "@blog/shared/comments/constant.js";
import type { CommentId } from "@blog/shared/comments/schema.js";

function createTableSchema(table: t.SQLiteTable) {
    return {
        ss: createSelectSchema(table),
        is: createInsertSchema(table),
        us: createUpdateSchema(table)
    };
}

export const users = t.sqliteTable("users", {
    id: t.text().primaryKey().notNull(),

    email: t.text().notNull(),
    pwdHash: t.text(),
    
    nickname: t.text().notNull(),
    signature: t.text(),
    role: t.text().$type<UserRole>().notNull().default("user"),
    avatarId: t.text().$type<FileId | null>(),

    createdAt: t.integer().notNull().default(sql`(unixepoch())`),
    deletedAt: t.integer()
}, (table) => [
    t.check("check_users_nickname", sql`LENGTH(${table.nickname}) BETWEEN ${sql.raw(String(MIN_NICKNAME_LEN))} AND ${sql.raw(String(MAX_NICKNAME_LEN))}`),
    t.check("check_users_signature", sql`${table.signature} IS NULL OR LENGTH(${table.signature}) <= ${sql.raw(String(MAX_SIGNATURE_LEN))}`),
    t.check("check_users_role", sql`${table.role} IN (${sql.join(USER_ROLES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.uniqueIndex("idx_users_email_alive").on(table.email).where(sql`${table.deletedAt} IS NULL`),
    t.uniqueIndex("idx_users_nickname_alive").on(table.nickname).where(sql`${table.deletedAt} IS NULL`)
]);
export const {
    ss: userSelectSchema,
    is: userInsertSchema,
    us: userUpdateSchema
} = createTableSchema(users);

export const articles = t.sqliteTable("articles", {
    id: t.text().$type<ArticleId>().primaryKey().notNull(),
    authorId: t.text().$type<UserId>().notNull(),

    slug: t.text(),
    desiredSlug: t.text(),

    coverId: t.text().$type<FileId | null>(),

    status: t.text().$type<ArticleStatus>().notNull().default("normal"),
    currentVer: t.integer().notNull().default(0),

    viewCount: t.integer().notNull().default(0),
    editCount: t.integer().notNull().default(0),
    likeCount: t.integer().notNull().default(0),
    dislikeCount: t.integer().notNull().default(0),
    starCount: t.integer().notNull().default(0),
    commentCount: t.integer().notNull().default(0),

    createdAt: t.integer().notNull().default(sql`(unixepoch())`),
    updatedAt: t.integer().notNull().default(sql`(unixepoch())`),
    expiresAt: t.integer()
}, (table) => [
    t.check("check_articles_slug", sql`${table.slug} IS NULL OR LENGTH(${table.slug}) BETWEEN ${sql.raw(String(MIN_SLUG_LEN))} AND ${sql.raw(String(MAX_SLUG_LEN))}`),
    t.check("check_articles_desired_slug", sql`${table.desiredSlug} IS NULL OR LENGTH(${table.desiredSlug}) BETWEEN ${sql.raw(String(MIN_SLUG_LEN))} AND ${sql.raw(String(MAX_SLUG_LEN))}`),
    t.check("check_articles_status", sql`${table.status} IN (${sql.join(ARTICLE_STATUSES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.foreignKey({
        columns: [table.authorId],
        foreignColumns: [users.id]
    }),
    t.index("idx_articles_author").on(table.authorId, table.status),
    t.index("idx_articles_updated").on(sql`${table.updatedAt} DESC`).where(sql`${table.expiresAt} IS NULL`),
    t.uniqueIndex("idx_articles_slug_alive").on(table.slug),
    t.index("idx_articles_expires").on(table.expiresAt).where(sql`${table.expiresAt} IS NOT NULL`),
    t.index("idx_articles_desired_slug").on(table.desiredSlug)
]);
export const {
    ss: articleSelectSchema,
    is: articleInsertSchema,
    us: articleUpdateSchema
} = createTableSchema(articles);

export const articleVers = t.sqliteTable("article_vers", {
    articleId: t.text().$type<ArticleId>().notNull(),
    ver: t.integer().notNull(),
    
    status: t.text().$type<ArticleVerStatus>().notNull(),

    title: t.text().notNull(),
    summary: t.text(),
    filePath: t.text().notNull(),
    
    createdAt: t.integer().notNull().default(sql`(unixepoch())`),
    publishedAt: t.integer(),
    expiresAt: t.integer()
}, (table) => [
    t.check("check_article_vers_status", sql`${table.status} IN (${sql.join(ARTICLE_VER_STATUSES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.check("check_article_vers_title", sql`LENGTH(${table.title}) BETWEEN ${sql.raw(String(MIN_TITLE_LEN))} AND ${sql.raw(String(MAX_TITLE_LEN))}`),
    t.check("check_article_vers_summary", sql`${table.summary} IS NULL OR LENGTH(${table.summary}) <= ${sql.raw(String(MAX_SUMMARY_LEN))}`),
    t.primaryKey({ columns: [table.articleId, table.ver] }),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade"),
    t.index("idx_article_vers_expires").on(table.expiresAt).where(sql`${table.expiresAt} IS NOT NULL`)
]);
export const {
    ss: articleVerSelectSchema,
    is: articleVerInsertSchema,
    us: articleVerUpdateSchema
} = createTableSchema(articleVers);

export const articleTags = t.sqliteTable("article_tags", {
    articleId: t.text().$type<ArticleId>().notNull(),
    tag: t.text().notNull()
}, (table) => [
    t.check("check_article_tags_tag", sql`LENGTH(${table.tag}) BETWEEN ${sql.raw(String(MIN_TAG_LEN))} AND ${sql.raw(String(MAX_TAG_LEN))}`),
    t.primaryKey({ columns: [table.articleId, table.tag] }),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade")
]);
export const {
    ss: articleTagSelectSchema,
    is: articleTagInsertSchema,
    us: articleTagUpdateSchema
} = createTableSchema(articleTags);

export const articleEvents = t.sqliteTable("article_events", {
    id: t.integer().primaryKey({ autoIncrement: true }),
    articleId: t.text().$type<ArticleId>().notNull(),
    articleVer: t.integer(),
    operatorId: t.text().$type<UserId | null>(),
    
    event: t.text().$type<ArticleEvent>().notNull(),

    happenedAt: t.integer().notNull().default(sql`(unixepoch())`)
}, (table) => [
    t.check("check_article_events_event", sql`${table.event} IN (${sql.join(ARTICLE_EVENTS.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade"),
    t.foreignKey({
        columns: [table.operatorId],
        foreignColumns: [users.id]
    }),
    t.index("idx_article_events_article").on(table.articleId, table.id)
]);
export const {
    ss: articleEventSelectSchema,
    is: articleEventInsertSchema,
    us: articleEventUpdateSchema
} = createTableSchema(articleEvents);

export const userArticleAssmts = t.sqliteTable("user_article_assmts", {
    userId: t.text().$type<UserId>().notNull(),
    articleId: t.text().$type<ArticleId>().notNull(),

    likeStatus: t.integer().notNull().default(0),
    stared: t.integer({ mode: "boolean" }).notNull().default(false),

    updatedAt: t.integer().notNull().default(sql`(unixepoch())`)
}, (table) => [
    t.check("check_user_article_assmts_like_status", sql`${table.likeStatus} IN (0, 1, -1)`),
    t.check("check_user_article_assmts_stared", sql`${table.stared} IN (0, 1)`),
    t.primaryKey({ columns: [table.userId, table.articleId] }),
    t.foreignKey({
        columns: [table.userId],
        foreignColumns: [users.id]
    }),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade")
]);
export const {
    ss: userArticleAssmtsSelectSchema,
    is: userArticleAssmtsInsertSchema,
    us: userArticleAssmtsUpdateSchema
} = createTableSchema(userArticleAssmts);

export const files = t.sqliteTable("files", {
    id: t.text().$type<FileId>().primaryKey().notNull(),
    uploaderId: t.text().$type<UserId>().notNull(),
    
    purpose: t.text().$type<FilePurpose>().notNull(),
    articleId: t.text().$type<ArticleId | null>(),
    commentId: t.text().$type<CommentId | null>(),

    filename: t.text().notNull(),
    path: t.text().notNull(),
    size: t.integer().notNull(),
    mime: t.text().$type<FileMime>().notNull(),
    width: t.integer().notNull(),
    height: t.integer().notNull(),

    prvwId: t.text().$type<FileId | null>(),
    isPrvw: t.integer({ mode: "boolean" }).notNull().default(false),

    createdAt: t.integer().notNull().default(sql`(unixepoch())`),
    expiresAt: t.integer()
}, (table) => [
    t.check("check_files_purpose", sql`${table.purpose} IN (${sql.join(FILE_PURPOSES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.check("check_files_article_comment_only_one_not_null", sql`${table.articleId} IS NULL OR ${table.commentId} IS NULL`),
    t.check("check_files_prvw_consistency", sql`${table.isPrvw} = false OR (${table.isPrvw} = true AND ${table.prvwId} IS NULL)`),
    t.foreignKey({
        columns: [table.uploaderId],
        foreignColumns: [users.id]
    }),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade"),
    t.foreignKey({
        columns: [table.commentId],
        foreignColumns: [comments.id]
    }).onDelete("cascade"),
    t.foreignKey({
        columns: [table.prvwId],
        foreignColumns: [table.id]
    }).onDelete("set null"),
    t.index("idx_files_uploader").on(table.uploaderId),
    t.index("idx_files_article").on(table.articleId),
    t.index("idx_files_expires").on(table.expiresAt).where(sql`${table.expiresAt} IS NOT NULL`),
    t.index("idx_files_prvw").on(table.prvwId).where(sql`${table.prvwId} IS NOT NULL`),
]);
export const {
    ss: fileSelectSchema,
    is: fileInsertSchema,
    us: fileUpdateSchema
} = createTableSchema(files);

export const comments = t.sqliteTable("comments", {
    id: t.text().$type<CommentId>().primaryKey().notNull(),
    articleId: t.text().$type<ArticleId>().notNull(),
    userId: t.text().$type<UserId>().notNull(),
    parentId: t.text().$type<CommentId>(),

    content: t.text().notNull(),
    likes: t.integer().notNull().default(0),
    dislikes: t.integer().notNull().default(0),
    status: t.text().notNull().default("visible"),
    createdAt: t.integer().notNull().default(sql`(unixepoch())`)
}, (table) => [
    t.check("check_comments_status", sql`${table.status} IN (${sql.join(COMMENT_STATUSES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.foreignKey({
        columns: [table.articleId],
        foreignColumns: [articles.id]
    }).onDelete("cascade"),
    t.foreignKey({
        columns: [table.userId],
        foreignColumns: [users.id]
    }),
    t.foreignKey({
        columns: [table.parentId],
        foreignColumns: [table.id]
    }).onDelete("cascade"),
    t.index("idx_comments_article_time").on(table.articleId, sql`${table.createdAt} DESC`)
]);
export const {
    ss: commentSelectSchema,
    is: commentInsertSchema,
    us: commentUpdateSchema
} = createTableSchema(comments);

export const userCommentAssmts = t.sqliteTable("user_comment_assmts", {
    userId: t.text().$type<UserId>().notNull(),
    commentId: t.text().$type<CommentId | null>().notNull(),
    likeStatus: t.integer().notNull().default(0),
    updatedAt: t.integer().notNull().default(sql`(unixepoch())`)
}, (table) => [
    t.check("check_user_comment_assmts_like_status", sql`${table.likeStatus} IN (0, 1, -1)`),
    t.primaryKey({ columns: [table.userId, table.commentId] }),
    t.foreignKey({
        columns: [table.userId],
        foreignColumns: [users.id]
    }),
    t.foreignKey({
        columns: [table.commentId],
        foreignColumns: [comments.id]
    }).onDelete("cascade")
]);
export const {
    ss: userCommentAssmtsSelectSchema,
    is: userCommentAssmtsInsertSchema,
    us: userCommentAssmtsUpdateSchema
} = createTableSchema(userCommentAssmts);

export const verifyCodes = t.sqliteTable("verify_codes", {
    email: t.text().notNull(),
    code: t.text().notNull(),
    purpose: t.text().notNull(),

    sentAt: t.integer().notNull().default(sql`(unixepoch())`),
    expiresAt: t.integer().notNull(),
    attempts: t.integer().notNull().default(0)
}, (table) => [
    t.check("check_verify_codes_purpose", sql`${table.purpose} IN (${sql.join(SEND_CODE_PURPOSES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.primaryKey({ columns: [table.email, table.purpose] })
]);
export const {
    ss: verifyCodeSelectSchema,
    is: verifyCodeInsertSchema,
    us: verifyCodeUpdateSchema
} = createTableSchema(verifyCodes);

export const refreshTokens = t.sqliteTable("refresh_tokens", {
    jti: t.text().primaryKey().notNull(),
    userId: t.text().$type<UserId>().notNull(),
    userRole: t.text().$type<UserRole>().notNull().default("user"),
    
    expiresAt: t.integer().notNull(),
    createdAt: t.integer().notNull().default(sql`(unixepoch())`)
}, (table) => [
    t.check("check_users_role", sql`${table.userRole} IN (${sql.join(USER_ROLES.map(s => sql.raw(`'${s}'`)), sql`, `)})`),
    t.foreignKey({
        columns: [table.userId],
        foreignColumns: [users.id]
    }).onDelete("cascade"),
    t.index("idx_rt_user").on(table.userId),
    t.index("idx_rt_expires").on(table.expiresAt)
]);
export const {
    ss: refreshTokenSelectSchema,
    is: refreshTokenInsertSchema,
    us: refreshTokenUpdateSchema
} = createTableSchema(refreshTokens);
