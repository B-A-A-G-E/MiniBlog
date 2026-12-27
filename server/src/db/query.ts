import { sql, Column } from "drizzle-orm";

export function escapeLikePattern(input: string): string {
    return input
        .replace(/\\/g, "\\\\")
        .replace(/%/g, "\\%")
        .replace(/_/g, "\\_");
}

export function buildLikeSql(column: Column, pattern: string) {
    return sql`${column} LIKE ${pattern} ESCAPE '\\'`;
}
