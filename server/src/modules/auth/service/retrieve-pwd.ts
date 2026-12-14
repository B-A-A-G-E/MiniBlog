import { eq, and, isNull } from "drizzle-orm";

import type { Conn } from "@/db/index.js";

import { users } from "@/db/schema.js";
import { hashText } from "@/common/utils/crypto.js";

import type { RetrievePwdBody } from "@Blog/shared/auth/schema.js";
import { UserNotExistsError } from "#/users/error.js";
import { deleteRTByUid } from "../repo.js";

import { verifyCode } from "./verify.js";

export async function retrievePwd(conn: Conn, body: RetrievePwdBody) {
    verifyCode(conn, body.email, "retrieve", body.verifyCode);
    
    const pwdHash = await hashText(body.newPwd)

    conn.transaction(tx => {
        const user = tx.select({ id: users.id })
            .from(users)
            .where(and(eq(users.email, body.email), isNull(users.deletedAt)))
        .get();
        
        if (!user) throw new UserNotExistsError();
        
        tx.update(users)
            .set({ pwdHash })
            .where(eq(users.id, user.id))
        .run();
        
        deleteRTByUid(tx, user.id);
    });
}
