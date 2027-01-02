// 通用
export const generalCode = {
    INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR",
    BAD_REQUEST: "BAD_REQUEST",
    VALIDATION_ERROR: "VALIDATION_ERROR",
    UNAUTHORIZED: "UNAUTHORIZED",
    NOT_FOUND: "NOT_FOUND",
    CONFLICT: "CONFLICT",
    FORBIDDEN: "FORBIDDEN",
    REQUIRE_AUTHOR: "REQUIRE_AUTHOR"
} as const;

// auth
export const authCode = {
    // 验重
    EMAIL_REGD: "EMAIL_REGD",
    NICKNAME_REGD: "NICKNAME_REGD",
    // 图形验证码
    CAPTCHA_INVALID: "CAPTCHA_INVALID",
    // 邮件发送
    EMAIL_SEND_ERROR: "EMAIL_SEND_ERROR",
    // 邮箱验证码
    VERIFY_CODE_NOT_FOUND: "VERIFY_CODE_NOT_FOUND",
    VERIFY_CODE_EXPIRED: "VERIFY_CODE_EXPIRED",
    VERIFY_CODE_ATTEMPT_OVER: "VERIFY_CODE_ATTEMPT_OVER",
    VERIFY_CODE_INVALID: "VERIFY_CODE_INVALID",
    // 密码
    CREDENTIALS_INVALID: "CREDENTIALS_INVALID",
    ACCOUNT_PWD_INVALID: "ACCOUNT_PWD_INVALID",
    // 刷新
    REFRESH_INVALID: "REFRESH_INVALID",
    REFRESH_TOKEN_REVOKED: "REFRESH_TOKEN_REVOKED",
    // 权限
    ADMIN_REQUIRED: "ADMIN_REQUIRED"
} as const;

// users
export const usersCode = {
    USER_NOT_EXISTS: "USER_NOT_EXISTS"
} as const;

// files
export const filesCode = {
    NO_FILE: "NO_FILE",
    FILE_NOT_EXISTS: "FILE_NOT_EXISTS",
    FILE_MIME_INVALID: "FILE_MIME_INVALID",
    FILE_EXCESSIVE: "FILE_EXCESSIVE", // 文件超限
    FILE_PURPOSE_MISMATCH: "FILE_PURPOSE_MISMATCH",
    REQUIRE_PRVW: "REQUIRE_PRVW"
} as const;

// articles
export const articleCode = {
    ARTICLE_NOT_EXISTS: "ARTICLE_NOT_EXISTS",
    ARTICLE_VER_NOT_EXISTS: "ARTICLE_VER_NOT_EXISTS",
    ARTICLE_SLUG_REGD: "ARTICLE_SLUG_REGD",
    ARTICLE_IMAGE_INVALID: "ARTICLE_IMAGE_INVALID",
    ARTICLE_ARCHIVED: "ARTICLE_ARCHIVED"
} as const;

export const commentCode = {
    COMMENT_NOT_EXISTS: "COMMENT_NOT_EXISTS",
    COMMENT_IMAGE_INVALID: "COMMENT_IMAGE_INVALID",
    COMMENT_HIDDEN_BY_OTHER: "COMMENT_HIDDEN_BY_OTHER"
} as const;

export type ErrorCode =
    | typeof generalCode[keyof typeof generalCode]
    | typeof authCode[keyof typeof authCode]
    | typeof usersCode[keyof typeof usersCode]
    | typeof filesCode[keyof typeof filesCode]
    | typeof articleCode[keyof typeof articleCode]
    | typeof commentCode[keyof typeof commentCode];
