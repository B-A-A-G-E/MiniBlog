import { z } from "zod";

import { fileIdSchema, articleIdSchema } from "../schema.js";
import { commentIdSchema } from "../comments/schema.js";
import { FILE_PURPOSES, FILE_MIMES } from "./constant.js";
import { MIN_ARRAY_LEN, MAX_ARRAY_LEN } from "../constant.js";

export type { FileMime, FilePurpose } from "./constant.js";

export { fileIdSchema, type FileId } from "../schema.js";

export const fileMimeSchema = z.enum(FILE_MIMES);

export const filePurposeSchema = z.enum(FILE_PURPOSES);

// 获取文件

export const fileIdParamSchema = z.object({
    fid: fileIdSchema,
});

export const fileQuerySchema = z.discriminatedUnion("by", [
    z.object({ by: z.literal("articleId"), id: articleIdSchema }),
    z.object({ by: z.literal("commentId"), id: commentIdSchema }),
    z.object({ by: z.literal("prvwIds"), ids: z.preprocess(
        input => Array.isArray(input) ? input : [input],
        z.array(fileIdSchema).min(MIN_ARRAY_LEN).max(MAX_ARRAY_LEN))
    }),
]);
export type FileQuery = z.infer<typeof fileQuerySchema>;

export const fileRespSchema = z.array(z.object({
    originId: fileIdSchema,
    prvwId: fileIdSchema.nullable()
}));
export type FileResp = z.infer<typeof fileRespSchema>;

// 上传文件

export const fileUploadFieldsSchema = z.object({
    purpose: filePurposeSchema,
    articleId: articleIdSchema.nullable(),
    commentId: commentIdSchema.nullable()
}).check(ctx => {
    if (ctx.value.articleId != null && ctx.value.commentId != null) {
        ctx.issues.push({
            code: "custom",
            message: "文件最多属于文章和评论的其中一项",
            input: ctx.value
        });
    }
});
export type FileUploadFields = z.infer<typeof fileUploadFieldsSchema>;

export const fileUploadRespSchema = z.object({
    id: fileIdSchema,
    prvwId: fileIdSchema.nullable(),
    filename: z.string(),
    size: z.int().nonnegative()
});
export type FileUploadResp = z.infer<typeof fileUploadRespSchema>;

// 元数据

export const fileMetaRespSchema = z.object({
    id: fileIdSchema,
    filename: z.string(),
    size: z.number().int().nonnegative(),
    mime: fileMimeSchema,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    prvwId: fileIdSchema.nullable(),
    createdAt: z.number().int(),
    expiresAt: z.number().int().nullable(),
});
export type FileMetaResp = z.infer<typeof fileMetaRespSchema>;
