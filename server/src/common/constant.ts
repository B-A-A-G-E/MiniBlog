import path from "node:path";

import { requireEnv, requireEnvInt } from "./utils/env.js";

import { DEFAULT_MAX_FILE_SIZE } from "@Blog/shared/files/constant.js";
import type { FilePurpose } from "@Blog/shared/files/constant.js";

// ENV

export type NodeEnv = "dev" | "production";

const envStr = requireEnv("NODE_ENV"); // dev | production
if (envStr !== "dev" && envStr !== "production") throw new Error("invalid NODE_ENV value");

export const NODE_ENV: NodeEnv = envStr;

// APP LISTEN
export const HOST = requireEnv("HOST");
export const PORT = requireEnvInt("PORT");

// DB
export const DB_PATH = requireEnv("DB_PATH");

// JWT
export const JWT_SECRET = requireEnv("JWT_SECRET");

export const JWT_ISS = requireEnv("JWT_ISS");
export const JWT_AUD = requireEnv("JWT_AUD");
export const JWT_AT_EXP = requireEnv("JWT_AT_EXP");
export const JWT_RT_EXP = requireEnv("JWT_RT_EXP");
export const JWT_RT_EXP_SEC = requireEnvInt("JWT_RT_EXP_SEC");

// CAPTCHA
export const CAPTCHA_SECRET = requireEnv("CAPTCHA_SECRET");

// SMTP
export const SMTP_HOST = requireEnv("SMTP_HOST");
export const SMTP_USER = requireEnv("SMTP_USER");
export const SMTP_LICENSE = requireEnv("SMTP_LICENSE");

// VERIFY CODE
export const VERIFY_CODE_EXP = requireEnvInt("VERIFY_CODE_EXP");
export const VERIFY_CODE_ATTEMPTS = requireEnvInt("VERIFY_CODE_ATTEMPTS");

// FILE

export const PROJ_ROOT = process.cwd();

export const STORAGE_ROOT = path.resolve(PROJ_ROOT, requireEnv("STORAGE_ROOT"));
export const STORAGE_UPLOADS = path.join(STORAGE_ROOT, "uploads");
export const STORAGE_ARTICLES = path.join(STORAGE_ROOT, "articles");
export const STORAGE_TMP = path.join(STORAGE_ROOT, "tmp");

export const STORAGE_UPLOADS_DIR: Record<FilePurpose, string> = {
    avatar: path.join(STORAGE_UPLOADS, "avatars"),
    cover: path.join(STORAGE_UPLOADS, "covers"),
    article: path.join(STORAGE_UPLOADS, "articles"),
    comment: path.join(STORAGE_UPLOADS, "comments")
}

export const MAX_FILE_SIZE = requireEnvInt("MAX_FILE_SIZE"); // bytes
export const MAX_FILE_SIMO = requireEnvInt("MAX_FILE_SIMO");

if (MAX_FILE_SIZE > DEFAULT_MAX_FILE_SIZE) throw new Error("MAX_FILE_SIZE out of range");

// ARTICLE

export const ARTICLE_FILE_EXTENSION = "md";
export const TRASHED_ARTICLE_LIVING_TIME = requireEnvInt("TRASHED_ARTICLE_LIVING_TIME");
//export const DRAFT_LIVING_TIME = requireEnvInt("DRAFT_LIVING_TIME");

// fake

export const USER_GUNMU = "00000000-0000-0000-8000-000000000000"; // 用于解决 uid 为空但又需要传 uid 的问题
