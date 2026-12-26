import { eq, and, isNull } from "drizzle-orm";

import type { UserId } from "@Blog/shared/users/schema.js";
import type { Conn } from "@/db/index.js";
import { users } from "@/db/schema.js";

import type { UnregBody } from "@Blog/shared/auth/schema.js";
import { deleteRTByUid } from "../repo.js";
import { UserNotExistsError } from "#/users/error.js";

import { verifyByCode, verifyByPwd } from "./verify.js";
import { getTimeInSec } from "@/common/utils/timestamp.js";

export async function unregister(conn: Conn, uid: UserId, body: UnregBody) {
    // 验证
    const email = conn.select({ email: users.email }).from(users).where(and(eq(users.id, uid), isNull(users.deletedAt) )).get();
    if (!email) throw new UserNotExistsError();

    if (body.method === "code") verifyByCode(conn, "unregister", { email: email.email, verifyCode: body.verifyCode });
    else if (body.method === "pwd") await verifyByPwd(conn, { email: email.email, pwd: body.pwd });

    conn.transaction(tx => {
        tx.update(users)
            .set({ deletedAt: getTimeInSec() })
            .where(eq(users.id, uid))
        .run();
        
        deleteRTByUid(tx, uid);
    });
}
