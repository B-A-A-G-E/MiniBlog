import { randomUUIDv7 } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";

import type { UserRole } from "@Blog/shared/users/schema.js";
import type { LoginBody, LoginResp } from "@Blog/shared/auth/schema.js";

import type { Conn } from "@/db/index.js";
import { users } from "@/db/schema.js";
import { issueAccessToken, issueRefreshToken } from "@/common/utils/token.js";

import { UserNotExistsError } from "#/users/error.js";

import { insertRefreshToken } from "../repo.js";

import { verifyByCode, verifyByPwd } from "./verify.js";

export async function login(conn: Conn, body: LoginBody): Promise<LoginResp> {
    let user: { id: string, nickname: string, role: string } | undefined;
    // 验证
    if (body.method === "code") {
        verifyByCode(conn, "login", { email: body.email, verifyCode: body.verifyCode });
        user = conn
            .select({
                id: users.id,
                nickname: users.nickname,
                role: users.role
            })
            .from(users)
            .where(and(isNull(users.deletedAt), eq(users.email, body.email)))
        .get();
    }
    else if (body.method === "pwd") user = await verifyByPwd(conn, { email: body.email, pwd: body.pwd });
    
    if (!user) throw new UserNotExistsError();

    const jti = randomUUIDv7();
    const at = await issueAccessToken(user.id, user.role as UserRole);
    const rt = await issueRefreshToken(user.id, user.role as UserRole, jti);
    insertRefreshToken(conn, jti, user.id);

    return {
        id: user.id,
        nickname: user.nickname,
        accessToken: at,
        refreshToken: rt
    };
}
