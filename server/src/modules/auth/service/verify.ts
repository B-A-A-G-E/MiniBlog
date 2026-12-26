import { eq, and, isNull } from "drizzle-orm";

import { authCode } from "@Blog/shared/errors/code.js";
import type { SendCodePurpose, VerifyByCodeBody, VerifyByPwdBody } from "@Blog/shared/auth/schema.js";
import { VERIFY_CODE_ATTEMPTS } from "@/common/constant.js";

import { AppError, NotFoundError, UnauthorizedError } from "@/common/error.js";
import { verifyText } from "@/common/utils/crypto.js";
import { users, verifyCodes } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

class AccountPwdInvalidError extends UnauthorizedError {
    constructor(message = "账户或密码错误") {
        super(authCode.ACCOUNT_PWD_INVALID, message);
        this.name = "AccountPwdInvalidError";
    }
}

export function verifyCode(conn: Conn, email: string, purpose: SendCodePurpose, code: string) {
    const vc = conn
        .select()
        .from(verifyCodes)
        .where(and(
            eq(verifyCodes.email, email),
            eq(verifyCodes.purpose, purpose)
        ))
    .get();
    
    const now = getTimeInSec();
    if (!vc) throw new NotFoundError(authCode.VERIFY_CODE_NOT_FOUND, "请先获取验证码");
    if (vc.expiresAt < now) throw new AppError(authCode.VERIFY_CODE_EXPIRED, "验证码已过期", 400);
    if (vc.attempts >= VERIFY_CODE_ATTEMPTS) throw new AppError(authCode.VERIFY_CODE_ATTEMPT_OVER, "尝试次数过多");
    if (code !== vc.code) {
        conn.update(verifyCodes)
        .set({ attempts: vc.attempts + 1 })
        .where(and(
            eq(verifyCodes.email, email),
            eq(verifyCodes.purpose, purpose)
        )).run();
        throw new AppError(authCode.VERIFY_CODE_INVALID, "验证码错误", 400);
    }
    conn.delete(verifyCodes).where(and(
            eq(verifyCodes.email, email),
            eq(verifyCodes.purpose, purpose)
        )).run();
}

export function verifyByCode(conn: Conn, purpose: SendCodePurpose, body: VerifyByCodeBody) {
    verifyCode(conn, body.email, purpose, body.verifyCode);
}

export async function verifyByPwd(conn: Conn, body: VerifyByPwdBody) {
    const user = conn.select({
            pwdHash: users.pwdHash,
            id: users.id,
            nickname: users.nickname,
            role: users.role
        })
        .from(users)
        .where(and(isNull(users.deletedAt), eq(users.email, body.email)))
    .get();
    if (!user || !user.pwdHash) {
        await verifyText(body.pwd, "jjsqjwjw qmzzmnq jdgdhfm kyfxkrb xsfkdyhcswd ndktgmgmbjq gzxcncdgd yzfcbc"); // 解决时序差异造成的枚举风险（依据返回时间短判断用户未注册或未设置密码）
        throw new AccountPwdInvalidError();
    } else if (!await verifyText(body.pwd, user.pwdHash)) {
        throw new AccountPwdInvalidError();
    }

    return { id: user.id, nickname: user.nickname, role: user.role };
}
