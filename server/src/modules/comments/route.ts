import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import {
    commentAssmtBodySchema,
    commentAssmtsRespSchema,
    commentIdParamSchema,
    commentLimitRespSchema,
    commentQuerySchema,
    commentRespSchema,
    createCommentBodySchema,
    userCommentAssmtsRespSchema
} from "@Blog/shared/comments/schema.js";
import { numCursorQuerySchema } from "@Blog/shared/schema.js";
import z from "zod";

const commentsRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/:cid", {
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema,
            response: {
                200: commentRespSchema
            }
        }
    }, async (req) => {
    });

    app.get("/", {
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: commentQuerySchema,
            response: {
                200: commentLimitRespSchema
            }
        }
    }, async (req) => {
    });

    app.get("/assmts/me", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            querystring: numCursorQuerySchema,
            response: {
                200: userCommentAssmtsRespSchema
            }
        }
    }, async (req) => {
    });

    app.get("/:cid/assmts", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema,
            querystring: numCursorQuerySchema,
            response: {
                200: commentAssmtsRespSchema
            }
        }
    }, async (req) => {
    });

    app.post("/", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: createCommentBodySchema
        }
    }, async (req) => {
    });

    app.patch("/:cid/vis", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema,
            body: z.object({ vis: z.boolean() })
        }
    }, async (req) => {
        return { ok: true };
    });

    app.delete("/:cid", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema
        }
    }, async (req) => {
        return { ok: true };
    });

    app.put("/:cid/assmts", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema,
            body: commentAssmtBodySchema
        }
    }, async (req) => {
        return { ok: true };
    });
};

export default commentsRoutes;
export const autoPrefix = "/comments";
