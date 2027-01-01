import { z } from "zod";

import {
    cursorQuerySchema,
    commentIdSchema, userIdSchema, articleIdSchema,
    likeStatusSchema,
    countSchema,
    timestampSchema,
    buildLimitSchema,
    assmtIdSchema
} from "../schema.js";

import { COMMENT_STATUSES, MAX_CONTENT_LEN } from "./constant.js";

export const commentSatusSchema = z.enum(COMMENT_STATUSES);
export type CommentStatus = z.infer<typeof commentSatusSchema>;

export const commentContentSchema = z.string().max(MAX_CONTENT_LEN);
export type CommentContent = z.infer<typeof commentContentSchema>;

// 获取评论

export const commentIdParamSchema = z.object({
    cid: commentIdSchema
});
export type CommentIdParam = z.infer<typeof commentIdParamSchema>;

export const commentQuerySchema = z.discriminatedUnion("by", [
    z.object({ by: z.literal("aid"), id: articleIdSchema, ...cursorQuerySchema.shape }),
    z.object({ by: z.literal("pcid"), id: commentIdSchema, ...cursorQuerySchema.shape })
]);
export type CommentQuery = z.infer<typeof commentQuerySchema>;

export const commentRespSchema = z.object({
    id: commentIdSchema,
    articleId: articleIdSchema,
    userId: userIdSchema,
    parentId: commentIdSchema.nullable(),

    content: commentContentSchema,
    
    likeCount: countSchema,
    dislikeCount: countSchema,
    status: commentSatusSchema,
    createdAt: timestampSchema
});
export type CommentResp = z.infer<typeof commentRespSchema>;

export const commentLimitRespSchema = buildLimitSchema(commentRespSchema, "cursor", commentIdSchema);
export type CommentLimitResp = z.infer<typeof commentLimitRespSchema>;

// 发布评论

export const createCommentBodySchema = z.discriminatedUnion("target", [
    z.object({
        target: z.literal("aid"),
        id: articleIdSchema,
        content: commentContentSchema
    }),
    z.object({
        target: z.literal("pcid"),
        id: commentIdSchema,
        content: commentContentSchema
    })
]);
export type CreateCommentBody = z.infer<typeof createCommentBodySchema>;

// 评价

export const commentAssmtBodySchema = z.object({
    likeStatus: likeStatusSchema.optional()
});
export type CommentAssmtBody = z.infer<typeof commentAssmtBodySchema>;

export const userCommentAssmtsRespSchema = buildLimitSchema(
    z.object({
        id: assmtIdSchema,
        commentId: commentIdSchema,
        likeStatus: likeStatusSchema,
        updatedAt: timestampSchema
    }),
    "cursor",
    assmtIdSchema
);
export type UserCommentAssmtsResp = z.infer<typeof userCommentAssmtsRespSchema>;

export const commentAssmtsRespSchema = buildLimitSchema(
    z.object({
        id: assmtIdSchema,
        userId: userIdSchema,
        likeStatus: likeStatusSchema,
        updatedAt: timestampSchema
    }),
    "cursor",
    assmtIdSchema
);
export type CommentAssmtsResp = z.infer<typeof commentAssmtsRespSchema>;
