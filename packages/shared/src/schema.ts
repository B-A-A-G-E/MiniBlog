import { z } from "zod";

import { MIN_LIMIT_SIZE, MAX_LIMIT_SIZE, DEFAULT_LIMIT_SIZE } from "./constant.js";

export const idSchema = z.uuidv7();
export const countSchema = z.int().nonnegative();
export const timestampSchema = z.int();


export const userIdSchema = idSchema;
export type UserId = z.infer<typeof userIdSchema>;

export const fileIdSchema = idSchema;
export type FileId = z.infer<typeof fileIdSchema>;

export const articleIdSchema = idSchema;
export type ArticleId = z.infer<typeof articleIdSchema>;

export const commentIdSchema = idSchema;
export type CommentId = z.infer<typeof commentIdSchema>;


export const likeStatusSchema = z.union([z.literal(0), z.literal(1), z.literal(-1)]);
export type LikeStatus = z.infer<typeof likeStatusSchema>;


export const cursorQuerySchema = z.object({
    cursor: idSchema.optional(), // uuidv7 包含时间信息，可直接使用
    limit: z.coerce.number().int().min(MIN_LIMIT_SIZE).max(MAX_LIMIT_SIZE).default(DEFAULT_LIMIT_SIZE)
});
export type CursorQuery = z.infer<typeof cursorQuerySchema>;

export const numCursorQuerySchema = z.object({
    cursor: z.coerce.number().int().optional(),
    limit: z.coerce.number().int().min(MIN_LIMIT_SIZE).max(MAX_LIMIT_SIZE).default(DEFAULT_LIMIT_SIZE)
});
export type NumCursorQuery = z.infer<typeof numCursorQuerySchema>;


export const offsetQuerySchema = z.object({
    offset: z.coerce.number().int().nonnegative().optional(), // uuidv7 包含时间信息，可直接使用
    limit: z.coerce.number().int().min(MIN_LIMIT_SIZE).max(MAX_LIMIT_SIZE).default(DEFAULT_LIMIT_SIZE)
});
export type OffsetQuery = z.infer<typeof offsetQuerySchema>;
