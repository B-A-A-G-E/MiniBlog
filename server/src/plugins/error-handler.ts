// ai generated
import fp from "fastify-plugin";
import type { FastifyInstance, FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";

import { generalCode } from "@Blog/shared/errors/code.js";

import { AppError } from "@/common/error.js";

interface ErrorBody {
	error: string;
	message: string;
	details?: unknown;
}

export default fp(async (app: FastifyInstance) => {
	app.setErrorHandler(
		(error: FastifyError | AppError, req: FastifyRequest, reply: FastifyReply) => {
			// 自定义业务错误
			if (error instanceof AppError) {
				// 4xx: warn. 5xx: error
				const logFn = error.statusCode >= 500 ? req.log.error : req.log.warn;
				logFn.call(req.log, { code: error.code }, error.message);

				const body: ErrorBody = { error: error.code, message: error.message };
				if (error.details !== undefined) body.details = error.details;
				return reply.status(error.statusCode).send(body);
			}

			// Zod 请求校验错误
			if (hasZodFastifySchemaValidationErrors(error)) {
				req.log.warn({ validation: error.validation }, "schema validation failed");
				return reply.status(400).send({
					error: generalCode.VALIDATION_ERROR,
					message: "请求参数不合法",
					details: error.validation.map((v) => ({
						path: v.instancePath,
						message: v.message,
					})),
				});
			}

			// Fastify 内置错误
			if (error.statusCode && error.statusCode < 500) {
				req.log.warn({ statusCode: error.statusCode }, error.message);
				return reply.status(error.statusCode).send({
					error: error.code ?? generalCode.BAD_REQUEST,
					message: error.message,
				});
			}

			// 未知错误
			req.log.error({ err: error }, "unhandled error");
			return reply.status(500).send({
				error: generalCode.INTERNAL_SERVER_ERROR,
				message: "服务器内部错误",
			});
		},
	);

	// 404 兜底
	app.setNotFoundHandler((req, reply) => {
		reply.status(404).send({
			error: generalCode.NOT_FOUND,
			message: `路由 ${req.method} ${req.url} 不存在`,
		});
	});
});
