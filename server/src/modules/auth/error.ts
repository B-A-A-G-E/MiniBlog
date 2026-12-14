import { ConflictError } from "@/common/error.js";
import { authCode } from "@Blog/shared/errors/code.js";

export class EmailRegdError extends ConflictError {
    constructor(message = "邮箱已被注册") {
        super(authCode.EMAIL_REGD, message);
        this.name = "EmailRegdError";
    }
}

export class NicknameRegdError extends ConflictError {
    constructor(message = "昵称已被注册") {
        super(authCode.NICKNAME_REGD, message);
        this.name = "NicknameRegdError";
    }
}
