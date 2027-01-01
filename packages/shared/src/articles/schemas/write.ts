import { z } from "zod";

import {
    fileIdSchema,
    likeStatusSchema
} from "../../schema.js";
import {
    articleSlugSchema, articleContentSchema,
    titleSchema, summarySchema,
    tagsInputSchema,
} from "./common.js";

//  编辑文章

export const createArticleBodySchema = z.object({
    desiredSlug: articleSlugSchema.optional(),
    tags: tagsInputSchema.optional()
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
    newTags: tagsInputSchema.optional(),
    delTags: tagsInputSchema.optional(),

    title: titleSchema.optional(),
    summary: summarySchema.nullable().optional(),

    content: articleContentSchema.optional()
});
export type UpdateArticleBody = z.infer<typeof updateArticleBodySchema>;

// 评价

export const articleAssmtBodySchema = z.object({
    likeStatus: likeStatusSchema.optional(),
    starred: z.boolean().optional()
});
export type ArticleAssmtBody = z.infer<typeof articleAssmtBodySchema>;
