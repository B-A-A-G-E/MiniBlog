import { z } from "zod";

import {
    ARTICLE_SEARCH_MATCHES
} from "../constant.js";

import {
    articleSlugSchema, articleIdSchema, articleTagSchema,
    articleVerSchema,
    summarySchema, titleSchema,
    tagsInputSchema
} from "./common.js";
import { countSchema, fileIdSchema, timestampSchema, userIdSchema } from "../../schema.js";
import { cursorQuerySchema } from "../../schema.js";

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
    match: z.enum(ARTICLE_SEARCH_MATCHES).default("title"),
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
    hasNext: z.boolean()
});
export type PublicArticleVersResp = z.infer<typeof publicArticleVersRespSchema>;

export const publicArticleLimitRespSchema = z.object({
    results: z.array(publicArticleRespSchema),
    nextCursor: articleIdSchema.nullable()
});
export type PublicArticleLimitResp = z.infer<typeof publicArticleLimitRespSchema>;
