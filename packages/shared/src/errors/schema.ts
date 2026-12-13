import { z } from "zod";

import { errorCode } from "./code";

export const errorRespSchema = z.object({
	error: z.enum(Object.values(errorCode)),
	message: z.string(),
	details: z.unknown().optional(),
});
export type ErrorResp = z.infer<typeof errorRespSchema>;
