// ai generated
import fp from "fastify-plugin";
import type { FastifyInstance, FastifyRequest } from "fastify";

import { eq, isNull, and } from "drizzle-orm";
import { users } from "@/db/schema.js";

import { verifyToken } from "@/common/utils/token.js";
import { authCode } from "@Blog/shared/errors/code.js";
import { type UserRole, userRoleSchema } from "@Blog/shared/users/schema.js";
import { type UserId, userIdSchema } from "@Blog/shared/schema.js";

import { UnauthorizedError, ForbiddenError } from "@/common/error.js";

declare module "fastify" {
	interface FastifyRequest {
		user?: { id: UserId, role: UserRole };
	}
	interface FastifyInstance {
		authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
		requireAdmin: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
		optionalAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
	}
}

export default fp(async (app: FastifyInstance) => {
	app.decorateRequest("user", undefined);

	async function parseToken(req: FastifyRequest): Promise<{ id: UserId, role: UserRole } | null> {
		const auth = req.headers.authorization;
		if (!auth?.startsWith("Bearer ")) return null;
		const token = auth.slice(7);
		const rt = await verifyToken(token, "access");
		if (!rt.ok) return null;
		const uid = userIdSchema.safeParse(rt.payload.sub);
		if (!uid.success) return null;
		const role = userRoleSchema.safeParse(rt.payload.role);
		if (!role.success) return null;

		// 检验用户是否存在
		const user = app.db
			.select({ id: users.id })
			.from(users)
			.where(and(
				eq(users.id, uid.data),
				isNull(users.deletedAt)
			))
		.get();
		if (!user) return null;

		return { id: uid.data, role: role.data };
	}

	// 必须登录
	app.decorate("authenticate", async (req) => {
		const user = await parseToken(req);
		if (!user) throw new UnauthorizedError();
		req.user = user;
	});

	// 管理员登录
	app.decorate("requireAdmin", async (req) => {
		const user = await parseToken(req);
		if (!user) throw new UnauthorizedError();
		if (user.role !== "admin") throw new ForbiddenError(authCode.ADMIN_REQUIRED, "需要管理员权限");
		req.user = user;
	});

	// 可选登录
	app.decorate("optionalAuth", async (req) => {
		const user = await parseToken(req);
		if (user) req.user = user;
	});
});
