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
import { commentIdSchema, cursorQuerySchema, numCursorQuerySchema } from "@Blog/shared/schema.js";
import z from "zod";

import {
    getAssmtsByUid,
    getCommentAssmts,
    getCommentsByAid,
    getCommentsByPcid,
    getCommentsByUid,
    
    createComment,
    changeCommentVisible,
    updateCommentAssmt
} from "./service/index.js";

const commentsRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/", {
        preHandler: app.optionalAuth,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: commentQuerySchema,
            response: {
                200: commentLimitRespSchema
            }
        }
    }, async (req) => {
        return req.query.by === "aid"
            ? getCommentsByAid(app.db, req.query, req.user?.id)
            : getCommentsByPcid(app.db, req.query, req.user?.id);
    });

    app.get("/me", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: cursorQuerySchema,
            response: {
                200: commentLimitRespSchema
            }
        }
    }, async (req) => {
        return getCommentsByUid(app.db, req.query, req.user!.id);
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
        return getAssmtsByUid(app.db, req.query, req.user!.id);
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
        return getCommentAssmts(app.db, req.params.cid, req.query, req.user!.id);
    });

    app.post("/", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: createCommentBodySchema,
            response: {
                200: commentIdSchema
            }
        }
    }, async (req) => {
        return createComment(app.db, req.body, req.user!.id);
    });

    app.patch("/:cid/vis", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: commentIdParamSchema,
            body: z.object({ vis: z.boolean() })
        }
    }, async (req) => {
        changeCommentVisible(app.db, req.params.cid, req.body.vis, req.user!.id);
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
        updateCommentAssmt(app.db, req.params.cid, req.body, req.user!.id);
        return { ok: true };
    });
};

export default commentsRoutes;
export const autoPrefix = "/comments";
