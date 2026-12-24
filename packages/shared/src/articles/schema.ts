import { z } from "zod";

import {
    MIN_SLUG_LEN, MAX_SLUG_LEN, ARTICLE_STATUSES,
    ARTICLE_EVENTS, MIN_TITLE_LEN, MAX_TITLE_LEN,
    MAX_SUMMARY_LEN,
    MAX_CONTENT_LEN,
    ARTICLE_VER_STATUSES,
    ARTICLE_SEARCH_MATCHES,
    MIN_TAG_LEN, MAX_TAG_LEN
} from "./constant.js";
import {
    articleIdSchema, userIdSchema, fileIdSchema,
    countSchema, timestampSchema, cursorQuerySchema
} from "../schema.js";

export { articleIdSchema, type ArticleId } from "../schema.js";

export const articleSlugSchema = z.string().min(MIN_SLUG_LEN).max(MAX_SLUG_LEN);
export type ArticleSlug = z.infer<typeof articleSlugSchema>;

export const articleVerSchema = z.number().int().min(0);
export type ArticleVer = z.infer<typeof articleVerSchema>;

export const articleStatusSchema = z.enum(ARTICLE_STATUSES);
export type ArticleStatus = z.infer<typeof articleStatusSchema>;

export const articleVerStatusSchema = z.enum(ARTICLE_VER_STATUSES);
export type ArticleVerStatus = z.infer<typeof articleVerStatusSchema>;

export const articleEventSchema = z.enum(ARTICLE_EVENTS);
export type ArticleEvent = z.infer<typeof articleEventSchema>;

export const articleContentSchema = z.string().max(MAX_CONTENT_LEN);
export type ArticleContent = z.infer<typeof articleContentSchema>;

export const articleTagSchema = z.string().min(MIN_TAG_LEN).max(MAX_TAG_LEN);
export type ArticleTag = z.infer<typeof articleTagSchema>;

const titleSchema = z.string().min(MIN_TITLE_LEN).max(MAX_TITLE_LEN);
const summarySchema = z.string().min(0).max(MAX_SUMMARY_LEN);
const verQuerySchema = z.coerce.number().int().min(0);

// 获取文章

export const slugParamSchema = z.object({
    slug: articleSlugSchema
});

export const articleIdParamSchema = z.object({
    aid: articleIdSchema
});

export const articleVerQuerySchema = z.object({
    ver: verQuerySchema
});
export const optionalArticleVerQuerySchema = z.object({
    ver: verQuerySchema.optional()
});

export const articleQuerySchema = z.object({
    uid: userIdSchema,
    ...cursorQuerySchema.shape
});
export type ArticleQuery = z.infer<typeof articleQuerySchema>;

export const articleSearchQuerySchema = z.object({
    text: z.string(),
    match: z.enum(ARTICLE_SEARCH_MATCHES).default("title"),
    ...cursorQuerySchema.shape
});
export type ArticleSearchQuery = z.infer<typeof articleSearchQuerySchema>;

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
    ...cursorQuerySchema.shape
}).check(ctx => {
    if (ctx.value.scope != null && ctx.value.ver != null) {
        ctx.issues.push({
            code: "custom",
            message: "不可同时指定范围和版本",
            input: ctx.value
        });
    }
});
export type ArticleEventQuery = z.infer<typeof articleEventQuerySchema>;

// 元数据

export const publicArticleMetaSchema = z.object({
    id: articleIdSchema,
    authorId: userIdSchema,

    slug: articleSlugSchema,
    coverId: fileIdSchema.nullable(),
    
    currentVer: articleVerSchema,

    viewCount: countSchema,
    editCount: countSchema,
    likeCount: countSchema,
    dislikeCount: countSchema,
    starCount: countSchema,
    commentCount: countSchema
});
export type PublicArticleMeta = z.infer<typeof publicArticleMetaSchema>;

export const articleMetaSchema = z.object({
    id: articleIdSchema,
    authorId: userIdSchema,

    slug: articleSlugSchema.nullable(),
    desiredSlug: articleSlugSchema.nullable(),
    coverId: fileIdSchema.nullable(),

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

export const publicArticleVerMetaSchema = z.object({
    articleId: articleIdSchema,
    ver: articleVerSchema,

    title: titleSchema,
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema,
});
export type PublicArticleVerMeta = z.infer<typeof publicArticleVerMetaSchema>;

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

export const publicArticleRespSchema = z.object({
    ...publicArticleMetaSchema.shape,
    
    ver: articleVerSchema,

    title: titleSchema,
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema
});
export type PublicArticleResp = z.infer<typeof publicArticleRespSchema>;

export const articleRespSchema = z.object({
    ...articleMetaSchema.shape,
    
    ver: articleVerSchema,

    title: titleSchema.nullable(),
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema.nullable()
});
export type ArticleResp = z.infer<typeof articleRespSchema>;

export const publicArticleVersRespSchema = z.object({
    entity: publicArticleMetaSchema,
    vers: z.array(publicArticleVerMetaSchema),
    hasNext: z.boolean()
});
export type PublicArticleVersResp = z.infer<typeof publicArticleVersRespSchema>;

export const articleVersRespSchema = z.object({
    entity: articleMetaSchema,
    vers: z.array(articleVerMetaSchema),
    hasNext: z.boolean()
});
export type ArticleVersResp = z.infer<typeof articleVersRespSchema>;

export const publicArticleLimitRespSchema = z.object({
    results: z.array(publicArticleRespSchema),
    nextCursor: articleIdSchema.nullable()
});
export type PublicArticleLimitResp = z.infer<typeof publicArticleLimitRespSchema>;

export const articleLimitRespSchema = z.object({
    results: z.array(articleRespSchema),
    nextCursor: articleIdSchema.nullable()
});
export type ArticleLimitResp = z.infer<typeof articleLimitRespSchema>;

export const articleEventsRespSchema = z.object({
    events: z.array(z.object({
        ver: articleVerSchema.nullable(),
        operatorId: userIdSchema, // 单作者似乎不需要
        event: articleEventSchema,
        happenedAt: timestampSchema
    })),
    nextCursor: timestampSchema.nullable()
});
export type ArticleEventsResp = z.infer<typeof articleEventsRespSchema>;

//  编辑文章

export const createArticleBodySchema = z.object({
    desiredSlug: articleSlugSchema.optional()
});
export type CreateArticleBody = z.infer<typeof createArticleBodySchema>;

export const createDraftBodySchema = z.object({
    title: titleSchema,
    summary: summarySchema.optional(),
    content: articleContentSchema
});
export type CreateDraftBody = z.infer<typeof createDraftBodySchema>;

export const updateArticleBodySchema = z.object({
    desiredSlug: articleSlugSchema.optional(),
    coverId: fileIdSchema.nullable().optional(),

    title: titleSchema.optional(),
    summary: summarySchema.nullable().optional(),

    content: articleContentSchema.optional()
});
export type UpdateArticleBody = z.infer<typeof updateArticleBodySchema>;
