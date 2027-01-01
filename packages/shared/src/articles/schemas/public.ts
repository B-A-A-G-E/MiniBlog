import { z } from "zod";

import {
    ARTICLE_SEARCH_MATCHES
} from "../constant.js";

import {
    articleSlugSchema, articleTagSchema,
    articleVerSchema,
    summarySchema, titleSchema,
    tagsInputSchema,
    articleStatusSchema
} from "./common.js";
import {
    countSchema, timestampSchema, likeStatusSchema,
    fileIdSchema, articleIdSchema, userIdSchema,
    cursorQuerySchema, numCursorQuerySchema,
    buildLimitSchema,
    assmtIdSchema
} from "../../schema.js";

// 获取文章

export const slugParamSchema = z.object({
    slug: articleSlugSchema
});

export const articleQuerySchema = z.object({
    uid: userIdSchema,
    ...cursorQuerySchema.shape
});
export type ArticleQuery = z.infer<typeof articleQuerySchema>;

export const articleSearchQuerySchema = z.object({
    text: z.string(),
    tags: tagsInputSchema.optional(),
    match: z.enum(ARTICLE_SEARCH_MATCHES),
    ...cursorQuerySchema.shape
});
export type ArticleSearchQuery = z.infer<typeof articleSearchQuerySchema>;

// 元数据

export const publicArticleMetaSchema = z.object({
    id: articleIdSchema,
    authorId: userIdSchema,

    slug: articleSlugSchema,
    coverId: fileIdSchema.nullable(),
    tags: z.array(articleTagSchema),
    
    currentVer: articleVerSchema,

    viewCount: countSchema,
    editCount: countSchema,
    likeCount: countSchema,
    dislikeCount: countSchema,
    starCount: countSchema,
    commentCount: countSchema
});
export type PublicArticleMeta = z.infer<typeof publicArticleMetaSchema>;

export const publicArticleVerMetaSchema = z.object({
    articleId: articleIdSchema,
    ver: articleVerSchema,

    title: titleSchema,
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema,
});
export type PublicArticleVerMeta = z.infer<typeof publicArticleVerMetaSchema>;

// 获取元数据

export const publicArticleRespSchema = z.object({
    ...publicArticleMetaSchema.shape,
    
    ver: articleVerSchema,

    title: titleSchema,
    summary: summarySchema.nullable(),

    publishedAt: timestampSchema
});
export type PublicArticleResp = z.infer<typeof publicArticleRespSchema>;

export const publicArticleVersRespSchema = z.object({
    entity: publicArticleMetaSchema,
    vers: z.array(publicArticleVerMetaSchema),
    nextCursor: articleVerSchema.nullable()
});
export type PublicArticleVersResp = z.infer<typeof publicArticleVersRespSchema>;

export const publicArticleLimitRespSchema = buildLimitSchema(publicArticleRespSchema, "cursor", articleIdSchema);
export type PublicArticleLimitResp = z.infer<typeof publicArticleLimitRespSchema>;

// 评价

export const userArticleAssmtsRespSchema = buildLimitSchema(
    z.object({
        id: z.int(),
        slug: articleSlugSchema,
        articleStatus: articleStatusSchema,
        likeStatus: likeStatusSchema,
        starred: z.boolean(),
        updatedAt: timestampSchema
    }),
    "cursor",
    assmtIdSchema
);
export type UserArticleAssmtsResp = z.infer<typeof userArticleAssmtsRespSchema>;
