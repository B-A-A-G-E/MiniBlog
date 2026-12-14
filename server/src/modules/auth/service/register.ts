import { randomUUIDv7 } from "node:crypto";
import { isNull, eq, and, or } from "drizzle-orm";

import type { RegBody, RegResp } from "@Blog/shared/auth/schema.js";

import type { Conn } from "@/db/index.js";
import { users } from "@/db/schema.js";
import { hashText } from "@/common/utils/crypto.js";
import { issueAccessToken, issueRefreshToken } from "@/common/utils/token.js";

import { NicknameRegdError } from "../error.js";

import { EmailRegdError } from "../error.js";
import { insertRefreshToken } from "../repo.js";

import { verifyCode } from "./verify.js";

export async function register(conn: Conn, body: RegBody): Promise<RegResp> {
    // 校验验证码
    verifyCode(conn, body.email, "register", body.verifyCode);
    
    // 事务前异步生成信息
    const id = randomUUIDv7();
    const pwdHash = await hashText(body.pwd);
    const jti = randomUUIDv7();
    const at = await issueAccessToken(id, "user");
    const rt = await issueRefreshToken(id, "user", jti);


    return conn.transaction(tx => {
        // 可能会遇到并发冲突
        // 再次验重
        const userExists = tx
            .select({ email: users.email, nickname: users.nickname })
            .from(users)
            .where(and(isNull(users.deletedAt), or(
                eq(users.email, body.email),
                eq(users.nickname, body.nickname)
            )))
            .limit(2)
        .all();
        
        for (const user of userExists) {
            if (user.email === body.email) throw new EmailRegdError();
            if (user.nickname === body.nickname) throw new NicknameRegdError();
        }

        // 插入用户
        tx.insert(users).values({
            id,
            email: body.email,
            pwdHash: pwdHash,
            nickname: body.nickname
        }).run();

        // 插入 refreshToken
        insertRefreshToken(tx, jti, id);

        return {
            id,
            nickname: body.nickname,
            accessToken: at,
            refreshToken: rt
        };
    });
}
