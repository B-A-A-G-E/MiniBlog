import { z } from "zod";

import {
    MIN_SLUG_LEN, MAX_SLUG_LEN, ARTICLE_STATUSES,
    ARTICLE_EVENTS, MIN_TITLE_LEN, MAX_TITLE_LEN,
    MAX_SUMMARY_LEN,
    MAX_CONTENT_LEN,
    ARTICLE_VER_STATUSES,
    MIN_TAG_LEN, MAX_TAG_LEN
} from "../constant.js";
import { MIN_ARRAY_LEN, MAX_ARRAY_LEN } from "../../constant.js";

export { articleIdSchema, type ArticleId } from "../../schema.js";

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

export const titleSchema = z.string().min(MIN_TITLE_LEN).max(MAX_TITLE_LEN);
export const summarySchema = z.string().min(0).max(MAX_SUMMARY_LEN);
export const verQuerySchema = z.coerce.number().int().min(0);
export const tagsInputSchema = z.preprocess(
    input => Array.isArray(input) ? input : [input],
    z.array(articleTagSchema).min(MIN_ARRAY_LEN).max(MAX_ARRAY_LEN)
);

export const articleVerQuerySchema = z.object({
    ver: verQuerySchema
});
export const optionalArticleVerQuerySchema = z.object({
    ver: verQuerySchema.optional()
});
