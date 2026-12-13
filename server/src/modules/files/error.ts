import { filesCode } from "@blog/shared/errors/code.js";

import { NotFoundError } from "@/common/error.js";

export class FileNotExistsError extends NotFoundError {
    constructor(message = "文件不存在") {
        super(filesCode.FILE_NOT_EXISTS, message);
        this.name = "FileNotExistsError";
    }
}
