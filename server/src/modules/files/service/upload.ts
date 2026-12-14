import path from "node:path";
import { randomUUIDv7 } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";
import { unlink, stat } from "node:fs/promises";

import sharp from "sharp";
import type { Metadata } from "sharp";
import type { MultipartFile } from "@fastify/multipart";

import { filesCode, generalCode } from "@Blog/shared/errors/code.js";
import type { UserId } from "@Blog/shared/users/schema.js";
import { PRVW_PREFIX, FILE_LIMITS, PRVW_OPTS } from "@Blog/shared/files/constant.js";
import type { FileMime, FilePurpose, FileUploadFields, FileUploadResp } from "@Blog/shared/files/schema.js";
import { fileMimeSchema } from "@Blog/shared/files/schema.js";

import { STORAGE_UPLOADS_DIR } from "@/common/constant.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";

import { SqliteError } from "better-sqlite3";
import { AppError, InternalServerError } from "@/common/error.js";
import { UserNotExistsError } from "#/users/error.js";
import { ArticleNotExistsError } from "#/articles/error.js";
import { getArticleById } from "@/modules/articles/repo.js";

sharp.cache({ files: 0 }); // 关闭 sharp 文件缓存

class FileMimeInvalidError extends AppError {
    constructor(message = "文件类型暂不支持") {
        super(filesCode.FILE_MIME_INVALID, message, 415);
        this.name = "FileMimeInvalidError";
    }
}

function createFileInfo(filename: string) {
    const ext = path.extname(filename); // 获取文件类型，用于重新生成文件名
    const id = randomUUIDv7();
    const storedName = id + ext; // 磁盘内存储的文件名（fid.ext）
    const filePath = storedName; // 存相对路径，目前与 storedName 相同

    return { ext, id, filePath };
}

function verifyFileMeta(purpose: FilePurpose, meta: Metadata, size: number): FileMime {
    // 校验真实 mime，发生在初验后
    const realMime = fileMimeSchema.safeParse(`image/${meta.format}`);
    if (!realMime.success || !FILE_LIMITS[purpose].allowedMimes.includes(realMime.data))
        throw new FileMimeInvalidError();

    const limit = FILE_LIMITS[purpose];

    if (meta.width == null || meta.height == null) {
        throw new FileMimeInvalidError("无法读取图片尺寸"); // 确保安全
    }
    
    if (
        size > limit.maxSize ||
        (limit.maxWidth && meta.width > limit.maxWidth) ||
        (limit.maxHeight && meta.height > limit.maxHeight)
    ) throw new AppError(filesCode.FILE_EXCESSIVE, "文件超限");

    return realMime.data;
}

async function tryGenPrvw(purpose: FilePurpose, sourceMeta: Metadata, sourcePath: string) {
    const limit = FILE_LIMITS[purpose];
    if (!limit.genPrvw) return null;

    const opt = PRVW_OPTS[purpose];

    if (!sourceMeta.width || !sourceMeta.height) return null;
    if ( // 当前字段不参加判断 || 参加判断时 (文件对应字段值 ?? 0) < 当前字段
        (opt.thresholdWidth === 0 || (sourceMeta.width ?? 0) < opt.thresholdWidth) &&
        (opt.thresholdHeight === 0 || (sourceMeta.height ?? 0) < opt.thresholdHeight)
    ) return null;

    const prvwInfo = createFileInfo(`prvw.${opt.format}`); // 直接传入后缀时 path.extname(后缀) 返回 ""，所以必须加文件名
    const absPath = path.join(STORAGE_UPLOADS_DIR[purpose], prvwInfo.filePath);
    await sharp(sourcePath)
        .resize({
            width: opt.width,
            height: opt.height,
            fit: opt.fit,
            withoutEnlargement: true,  // 原图比目标小则不放大
        })
        .toFormat(opt.format, { quality: opt.quality })
        .toFile(absPath); // 交由编排函数处理异常
    
    return prvwInfo;
}

export async function uploadSingleFile(conn: Conn, uploaderId: UserId, file: MultipartFile, fields: FileUploadFields): Promise<FileUploadResp> {
    let absPath: string | null = null, absPrvwPath: string | null = null; // 原文件和预览图的绝对路径

    try {
        // 校验可用性
        if (fields.purpose === "article" || fields.purpose === "cover") {
            if (!fields.articleId || !getArticleById(conn, fields.articleId))
                throw new ArticleNotExistsError();
        } /*else if (fields.purpose === "comment") {
            if (!fields.commentId || !getCommentById(conn, fields.commentId))
                throw new CommentNotExistsError();
        }*/
        // 初验 mime
        const clientMime = fileMimeSchema.safeParse(file.mimetype);
        if (!clientMime.success || !FILE_LIMITS[fields.purpose].allowedMimes.includes(clientMime.data))
            throw new FileMimeInvalidError();

        const fileInfo = createFileInfo(file.filename);
        absPath = path.join(STORAGE_UPLOADS_DIR[fields.purpose], fileInfo.filePath);

        await pipeline(file.file, createWriteStream(absPath)); // 流式写入磁盘
        const fileMeta = await sharp(absPath).metadata(); // 获取真实元信息
        const fileSize = (await stat(absPath)).size;
        const fileMime = verifyFileMeta(fields.purpose, fileMeta, fileSize); // 校验文件元数据

        // 生成预览图
        const prvwInfo = await tryGenPrvw(fields.purpose, fileMeta, absPath);
        absPrvwPath = (prvwInfo ? path.join(STORAGE_UPLOADS_DIR[fields.purpose], prvwInfo.filePath) : null);
        const prvwMeta = (prvwInfo && absPrvwPath ? await sharp(absPrvwPath).metadata() : null);
        const prvwSize = (absPrvwPath ? (await stat(absPrvwPath)).size : null);

        if (prvwInfo) {
            if (prvwSize == null || !prvwMeta || prvwMeta.width == null || prvwMeta.height == null)
                throw new InternalServerError(generalCode.INTERNAL_SERVER_ERROR, "预览图生成错误");
        }

        // 落库
        conn.transaction(tx => {
            // 预览图
            if (prvwInfo && prvwMeta && absPrvwPath && prvwSize !== null) {
                tx.insert(files).values({
                    id: prvwInfo.id,
                    uploaderId,
                    purpose: fields.purpose,
                    articleId: fields.articleId,
                    commentId: fields.commentId,
                    filename: PRVW_PREFIX + file.filename,
                    path: prvwInfo.filePath,
                    size: prvwSize,
                    width: prvwMeta.width,
                    height: prvwMeta.height,
                    isPrvw: true,
                    mime: `image/${PRVW_OPTS[fields.purpose].format}` 
                }).run();
            }
            // 原文件
            tx.insert(files).values({
                id: fileInfo.id,
                uploaderId,
                purpose: fields.purpose,
                articleId: fields.articleId,
                commentId: fields.commentId,
                filename: file.filename,
                path: fileInfo.filePath,
                size: fileSize,
                width: fileMeta.width,
                height: fileMeta.height,
                prvwId: prvwInfo?.id ?? null,
                isPrvw: false,
                mime: fileMime
            }).run();
        });

        return { id: fileInfo.id, prvwId: prvwInfo?.id ?? null, filename: file.filename, size: fileSize };
    } catch (err) {
        if (absPath) unlink(absPath).catch (() => {});
        if (absPrvwPath) unlink(absPrvwPath).catch (() => {});

        if (err instanceof SqliteError) {
            if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
                if (err.message.includes("files.uploader_id")) throw new UserNotExistsError();
                if (err.message.includes("files.article_id")) throw new ArticleNotExistsError();
            }
        }
        console.log(err);
        throw err;
    }
}
