import { eq, and } from "drizzle-orm";

import type { UserId } from "@Blog/shared/users/schema.js";
import type { FileId } from "@Blog/shared/files/schema.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";

import { ForbiddenError } from "@/common/error.js";
import { FileNotExistsError } from "../error.js";

export function deleteFileById(conn: Conn, id: FileId, uploaderId: UserId) {
    conn.transaction(tx => {
        const f = tx
        .select({ uploaderId: files.uploaderId })
        .from(files)
        .where(eq(files.id, id))
    .get();
    
    if (!f) throw new FileNotExistsError();
    if (f.uploaderId !== uploaderId) throw new ForbiddenError();
    
    tx.delete(files)
        .where(and(
            eq(files.id, id),
            eq(files.uploaderId, uploaderId)
        ))
    .run();
    });
}
