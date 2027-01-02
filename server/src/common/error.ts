import { type ErrorCode, generalCode } from "@Blog/shared/errors/code.js";

export class AppError extends Error {
	public readonly code: string;
	public readonly statusCode: number;
	public readonly details?: unknown;

	constructor(
		code: ErrorCode,
		message: string,
		statusCode = 400,
		details?: unknown,
	) {
		super(message);
		this.name = "AppError";
		this.code = code;
		this.statusCode = statusCode;
		this.details = details;
		Error.captureStackTrace(this, this.constructor);
	}
}

export class InternalServerError extends AppError {
	constructor(code: ErrorCode = generalCode.INTERNAL_SERVER_ERROR, message = "服务器内部错误", statusCode = 500) {
		super(code, message, statusCode);
		this.name = "InternalServerError";
	}
}

export class UnauthorizedError extends AppError {
	constructor(code: ErrorCode = generalCode.UNAUTHORIZED, message = "未登录或登录已过期") {
		super(code, message, 401);
		this.name = "UnauthorizedError";
	}
}

export class NotFoundError extends AppError {
	constructor(code: ErrorCode = generalCode.NOT_FOUND, message = "资源不存在") {
		super(code, message, 404);
		this.name = "NotFoundError";
	}
}

export class ConflictError extends AppError {
	constructor(code: ErrorCode = generalCode.CONFLICT, message = "资源冲突") {
		super(code, message, 409);
		this.name = "ConflictError";
	}
}

export class ForbiddenError extends AppError {
	constructor(code: ErrorCode = generalCode.FORBIDDEN, message = "权限不足") {
		super(code, message, 403);
		this.name = "ForbiddenError";
	}
}

export class RequireAuthorError extends ForbiddenError {
    constructor(message = "仅作者可访问") {
        super(generalCode.REQUIRE_AUTHOR, message);
        this.name = "RequireAuthorError";
    }
}
