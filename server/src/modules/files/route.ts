import path from "path";
import { createReadStream } from "node:fs";

import type { SendOptions } from "@fastify/static";
import type { MultipartFile, MultipartValue } from "@fastify/multipart";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { AppError, ForbiddenError } from "@/common/error.js";
import { NODE_ENV, STORAGE_UPLOADS_DIR } from "@/common/constant.js";

import {
    fileQuerySchema, fileRespSchema,
    fileIdParamSchema,
    fileUploadFieldsSchema, fileUploadRespSchema
} from "@blog/shared/files/schema.js"

import {
    deleteFileById,
    getFileById, getFilesByAid, getFilesByCid, getFilesByPrvwIds,
    uploadSingleFile
} from "./service/index.js";

import { getArticleById } from "#/articles/repo.js";

import { filesCode, generalCode } from "@blog/shared/errors/code.js";

// multipart 与 fastify-type-provider-zod 的类型增强不兼容，需自行声明

declare module "fastify" {
  interface FastifyRequest {
    file: (options?: object) => Promise<MultipartFile>;
    files: (options?: object) => AsyncIterableIterator<MultipartFile>;
  }
}

declare module "fastify" {
  interface FastifyReply {
    sendFile(filename: string, rootPath?: string): FastifyReply;
    sendFile(filename: string, options?: SendOptions): FastifyReply;
  }
}

const filesRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/", {
        config: { rateLimit: { max: 200, timeWindow: "1 minute" } },
        schema: {
            querystring: fileQuerySchema,
            response: {
                200: fileRespSchema
            }
        }
    }, async (req) => {
        return (
            req.query.by === "articleId" ? getFilesByAid(app.db, req.query.id) :
            req.query.by === "commentId" ? getFilesByCid(app.db, req.query.id) :
            getFilesByPrvwIds(app.db, req.query.ids)
        );
    });

    app.get("/:fid", {
        config: { rateLimit: { max: 300, timeWindow: "1 minute" } },
        preHandler: app.optionalAuth,
        schema: {
            params: fileIdParamSchema
        }
    }, async (req, reply) => {
        const file = getFileById(app.db, req.params.fid);

        if (file.uploaderId !== req.user?.id) {
            if (file.articleId) {
                const article = getArticleById(app.db, file.articleId);
                if (!article || (article.status !== "normal" && article.status !== "archived"))
                    throw new ForbiddenError(generalCode.FORBIDDEN, "无权访问该文件");
            }
        }

        reply.header("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
        reply.header("Content-Type", file.mime);
        reply.header("Cache-Control", "public, max-age=3600");

        if (NODE_ENV === "production") {
            reply.header("X-Accel-Redirect", `/protected-files/${file.path}`);
            return reply.code(200).send();
        }
        return reply.send(createReadStream(path.join(STORAGE_UPLOADS_DIR[file.purpose], file.path)));
    });

    app.get("/:fid/download", {
        config: { rateLimit: { max: 150, timeWindow: "1 minute" } },
        preHandler: app.authenticate,
        schema: {
            params: fileIdParamSchema
        }
    }, async (req, reply) => {
        const file = getFileById(app.db, req.params.fid);

        // 鉴权
        if (file.uploaderId !== req.user!.id) {
            if (file.articleId) {
                const article = getArticleById(app.db, file.articleId);
                if (!article || (article.status !== "normal" && article.status !== "archived"))
                    throw new ForbiddenError(generalCode.FORBIDDEN, "无权访问该文件");
            }
            // 评论文件之后处理
        }
        
        // 生产环境：返回 X-Accel-Redirect，交给 Nginx
        if (NODE_ENV === "production") {
            reply.header("X-Accel-Redirect", `/protected-files/${file.path}`);
            reply.header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
            return reply.code(200).send();
        }

        // 开发环境：Fastify 直接流式返回
        reply.header("Content-Length", file.size);
        reply.header("Content-Type", file.mime ?? "application/octet-stream");
        reply.header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
        return reply.send(createReadStream(path.join(STORAGE_UPLOADS_DIR[file.purpose], file.path)));
    });

    app.post("/single", {
        config: { rateLimit: { max: 50, timeWindow: "1 minute" } },
        preHandler: app.authenticate,
        schema: {
            response: {
                201: fileUploadRespSchema
            }
        }
    }, async (req) => {
        const file = await req.file();
        if (!file) throw new AppError(filesCode.NO_FILE, "未上传文件", 400);

        const fields = fileUploadFieldsSchema.parse({
            purpose: (file.fields.purpose as MultipartValue)?.value ?? null,
            articleId: (file.fields.articleId as MultipartValue)?.value ?? null,
            commentId: (file.fields.commentId as MultipartValue)?.value ?? null
        });

        return await uploadSingleFile(app.db, req.user!.id, file, fields);
    });

    app.delete("/:fid", {
        preHandler: app.authenticate,
        schema: {
            params: fileIdParamSchema
        }
    }, async (req) => {
        deleteFileById(app.db, req.params.fid, req.user!.id);
        return { ok: true };
    })
}

export default filesRoutes;
export const autoPrefix = "/files";
