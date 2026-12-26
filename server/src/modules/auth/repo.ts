import { eq } from "drizzle-orm";

import { JWT_RT_EXP_SEC } from "@/common/constant.js";

import { refreshTokens } from "@/db/schema.js";
import type { Conn } from "@/db/index.js";
import type { UserId } from "@Blog/shared/users/schema.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";


export function insertRefreshToken(conn: Conn, jti: string, uid: UserId) {
    const now = getTimeInSec();

    return conn.insert(refreshTokens).values({
        jti: jti,
        userId: uid,
        expiresAt: now + JWT_RT_EXP_SEC
    }).run();
}

export function deleteRTByJti(conn: Conn, jti: string) {
    return conn.delete(refreshTokens)
        .where(eq(refreshTokens.jti, jti))
    .run();
}

export function deleteRTByUid(conn: Conn, uid: UserId) {
    return conn.delete(refreshTokens)
        .where(eq(refreshTokens.userId, uid))
    .run();
}
