import { z } from "zod";

import {
    ARTICLE_EVENTS
} from "../constant.js";

import {
    articleIdSchema, userIdSchema, fileIdSchema,
    countSchema, timestampSchema, cursorQuerySchema,
    numCursorQuerySchema,
    likeStatusSchema
} from "../../schema.js";
import {
    articleStatusSchema, articleSlugSchema, articleEventSchema,
    articleVerStatusSchema, articleVerSchema,
    verQuerySchema, titleSchema, summarySchema,
    articleTagSchema
} from "./common.js";

// 获取文章

export const articleIdParamSchema = z.object({
    aid: articleIdSchema
});

export const articleManageQuerySchema = z.object({
    estatus: articleStatusSchema.optional(),
    vstatus: articleVerStatusSchema.optional(),
    ...cursorQuerySchema.shape
});
export type ArticleManageQuery = z.infer<typeof articleManageQuerySchema>;

export const articleEventQuerySchema = z.object({
    scope: z.enum(["all", "entity", "vers"]).optional(),
    ver: verQuerySchema.optional(),
    type: z.enum([ ...ARTICLE_EVENTS, "all" ]).default("all"),
    ...numCursorQuerySchema.shape
}).check(ctx => {
    if (ctx.value.scope != null && ctx.value.ver != null) {
        ctx.issues.push({
            code: "custom",
            message: "不可同时指定范围和版本",
            input: ctx.value
        });
    } else if (ctx.value.scope === undefined && ctx.value.ver === undefined) {
        ctx.issues.push({
            code: "custom",
            message: "必须指定范围和版本中的一项",
            input: ctx.value
        });
    }
});
export type ArticleEventQuery = z.infer<typeof articleEventQuerySchema>;

// 元数据

export const articleMetaSchema = z.object({
    id: articleIdSchema,
    authorId: userIdSchema,

    slug: articleSlugSchema.nullable(),
    desiredSlug: articleSlugSchema.nullable(),
    coverId: fileIdSchema.nullable(),
    tags: z.array(articleTagSchema),

    status: articleStatusSchema,
    currentVer: articleVerSchema,

    viewCount: countSchema,
    editCount: countSchema,
    likeCount: countSchema,
    dislikeCount: countSchema,
    starCount: countSchema,
    commentCount: countSchema,

    createdAt: timestampSchema,
    updatedAt: timestampSchema,
    expiresAt: timestampSchema.nullable()
});
export type ArticleMeta = z.infer<typeof articleMetaSchema>;

export const articleVerMetaSchema = z.object({
    articleId: articleIdSchema,
    ver: articleVerSchema,

    status: articleVerStatusSchema,

    title: titleSchema.nullable(),
    summary: summarySchema.nullable(),

    createdAt: timestampSchema,
    publishedAt: timestampSchema.nullable(),
    expiresAt: timestampSchema.nullable()
});
export type ArticleVerMeta = z.infer<typeof articleVerMetaSchema>;

// 获取元数据

export const articleRespSchema = z.object({
    ...articleMetaSchema.shape,
    
    ver: articleVerSchema,

    title: titleSchema.nullable(),
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema.nullable()
});
export type ArticleResp = z.infer<typeof articleRespSchema>;

export const articleVersRespSchema = z.object({
    entity: articleMetaSchema,
    vers: z.array(articleVerMetaSchema),
    nextCursor: timestampSchema.nullable()
});
export type ArticleVersResp = z.infer<typeof articleVersRespSchema>;

export const articleLimitRespSchema = z.object({
    items: z.array(articleRespSchema),
    nextCursor: articleIdSchema.nullable()
});
export type ArticleLimitResp = z.infer<typeof articleLimitRespSchema>;

export const articleEventsRespSchema = z.object({
    events: z.array(z.object({
        id: z.int(),
        ver: articleVerSchema.nullable(),
        operatorId: userIdSchema.nullable(), // 单作者似乎不需要
        event: articleEventSchema,
        happenedAt: timestampSchema
    })),
    nextCursor: timestampSchema.nullable()
});
export type ArticleEventsResp = z.infer<typeof articleEventsRespSchema>;

// 评价

export const articleAssmtsRespSchema = z.object({
    items: z.array(z.object({
        userId: userIdSchema,
        likeStatus: likeStatusSchema,
        starred: z.boolean(),
        updatedAt: timestampSchema
    })),
    nextCursor: timestampSchema.nullable()
});
export type ArticleAssmtsResp = z.infer<typeof articleAssmtsRespSchema>;
