import { usersCode } from "@blog/shared/errors/code.js";

import { NotFoundError } from "@/common/error.js";

export class UserNotExistsError extends NotFoundError {
    constructor(message = "用户不存在") {
        super(usersCode.USER_NOT_EXISTS, message);
        this.name = "UserNotExistsError";
    }
}
