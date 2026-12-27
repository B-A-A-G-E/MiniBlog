import { or, isNull, gt } from "drizzle-orm";

import { files } from "@/db/schema.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

export function fileVisible(now = getTimeInSec()) {
    return or(
        isNull(files.expiresAt),
        gt(files.expiresAt, now)
    );
}
