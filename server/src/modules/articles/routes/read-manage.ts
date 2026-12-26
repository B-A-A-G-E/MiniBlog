import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { z } from "zod/v4";

import {
    articleIdParamSchema,
    articleVerQuerySchema, optionalArticleVerQuerySchema,
    articleManageQuerySchema,
    
    articleVersRespSchema,
    articleRespSchema,

    articleEventQuerySchema,
    articleEventsRespSchema,
    articleLimitRespSchema,

    articleAssmtsRespSchema
} from "@Blog/shared/articles/schemas/index.js";
import { cursorQuerySchema, numCursorQuerySchema,  } from "@Blog/shared/schema.js";

import {
    getArticleMeta,
    getArticleVers,
    getArticleContent,
    getArticlesByStatus,

    getArticleEvents,
    getArticleAssmts
} from "../service/index.js";

const manageReadRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/manage/:aid", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: optionalArticleVerQuerySchema,
            response: {
                200: articleRespSchema
            }
        }
    }, async (req) => {
        return getArticleMeta(app.db, req.params.aid, req.user!.id, req.query.ver);
    });

    app.get("/manage/:aid/versions", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: numCursorQuerySchema,
            response: {
                200: articleVersRespSchema
            }
        }
    }, async (req) => {
        return getArticleVers(app.db, req.params.aid, req.query, req.user!.id);
    });

    app.get("/manage/:aid/content", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: articleVerQuerySchema,
            response: {
                200: z.string()
            }
        }
    }, async (req) => {
        return await getArticleContent(app.db, req.params.aid, req.query.ver, req.user!.id);
    });

    app.get("/manage", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: articleManageQuerySchema,
            response: {
                200: articleLimitRespSchema
            }
        }
    }, async (req) => {
        return getArticlesByStatus(app.db, req.query, req.user!.id);
    });

    app.get("/manage/:aid/events", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: articleEventQuerySchema,
            response: {
                200: articleEventsRespSchema
            }
        }
    }, async (req) => {
        return getArticleEvents(app.db, req.params.aid, req.query, req.user!.id);
    });

    app.get("/manage/:aid/assmts", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: numCursorQuerySchema,
            response: {
                200: articleAssmtsRespSchema
            }
        }
    }, async (req) => {
        return getArticleAssmts(app.db, req.params.aid, req.query, req.user!.id);
    });
};

export default manageReadRoutes;
