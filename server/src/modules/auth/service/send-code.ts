import { randomInt } from "node:crypto";
import { createTransport } from "nodemailer";
import { isNull, eq, and } from "drizzle-orm";

import { authCode } from "@Blog/shared/errors/code.js";
import { SMTP_HOST, SMTP_USER, SMTP_LICENSE, VERIFY_CODE_EXP } from "@/common/constant.js";
import type { SendCodeBody } from "@Blog/shared/auth/schema.js";
import { MAX_VERIFY_CODE_LEN } from "@Blog/shared/auth/constant.js";

import { AppError } from "@/common/error.js";

import type { Conn } from "@/db/index.js";
import { users, verifyCodes } from "@/db/schema.js";

import { UserNotExistsError } from "#/users/error.js";


import { EmailRegdError } from "../error.js";
import { verifyCaptcha } from "./captcha.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";

// 开启 smtp
const transport = createTransport({
    host: SMTP_HOST,
    secure: true,
    port: 465,
    auth: {
        user: SMTP_USER,
        pass: SMTP_LICENSE
    }
});

class EmailSendError extends AppError {
    constructor(message: string, statusCode: number = 500) {
        super(authCode.EMAIL_SEND_ERROR, message, statusCode);
        this.name = "EmailSendError";
    }
}

function generateNumericCode(length = MAX_VERIFY_CODE_LEN) {
    // 生成 0 ~ 10^length - 1 的随机数，补零到指定长度
    const max = 10 ** length;
    return randomInt(0, max).toString().padStart(length, '0');
}

async function sendEmail(email: string, code: string) {
    const mailOption = {
        from: SMTP_USER,
        to: email,
        subject: "邮箱验证",
        html: `mj67上的验证码：${code}。若非本人操作，请忽略。`
    };

    try {
        await transport.sendMail(mailOption);
    } catch (err: any) {
        throw new EmailSendError("验证码邮件发送失败", 500);
    }
}

export async function sendCode(conn: Conn, body: SendCodeBody) {
    verifyCaptcha(body.capId, body.capInput); // 校验图形验证码
    
    // 邮箱验重
    const emailExists = conn
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, body.email), isNull(users.deletedAt)))
    .get();

    if (body.purpose === "register" && emailExists) {
        throw new EmailRegdError();
    } else if ((body.purpose === "login" || body.purpose === "reset" || body.purpose === "unregister") && !emailExists) {
        throw new UserNotExistsError();
    }

    const code = generateNumericCode();

    // 缓存验证码
    const sentAt = getTimeInSec();
    const newCode: typeof verifyCodes.$inferInsert = {
        email: body.email,
        code: code,
        purpose: body.purpose,
        sentAt: sentAt,
        expiresAt: sentAt + VERIFY_CODE_EXP,
        attempts: 0
    };

    conn.insert(verifyCodes)
        .values(newCode)
        .onConflictDoUpdate({
            target: [verifyCodes.email, verifyCodes.purpose],
            set: newCode
        })
    .run();

    await sendEmail(body.email, code); // 发送验证码邮件
}
