import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { z } from "zod/v4";

import {
    slugParamSchema,
    articleVerQuerySchema, optionalArticleVerQuerySchema,
    articleQuerySchema,
    articleSearchQuerySchema,

    publicArticleRespSchema,
    publicArticleVersRespSchema,

    publicArticleLimitRespSchema,

    userArticleAssmtsRespSchema
} from "@Blog/shared/articles/schemas/index.js";
import { numCursorQuerySchema } from "@Blog/shared/schema.js";

import {
    getPublicArticleMeta,
    getPublicArticleVers,
    getPublicArticleContent,
    getPublicArticlesByAuthor,
    searchPublicArticles,
    getAssmtsByUid
} from "../service/index.js";

const readPublicRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/:slug", {
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            params: slugParamSchema,
            querystring: optionalArticleVerQuerySchema,
            response: {
                200: publicArticleRespSchema
            }
        }
    }, async (req) => {
        return getPublicArticleMeta(app.db, req.params.slug, req.query.ver);
    });

    app.get("/:slug/versions", {
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: slugParamSchema,
            querystring: numCursorQuerySchema,
            response: {
                200: publicArticleVersRespSchema
            }
        }
    }, async (req) => {
        return getPublicArticleVers(app.db, req.params.slug, req.query);
    });

    app.get("/:slug/content", {
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            params: slugParamSchema,
            querystring: articleVerQuerySchema,
            response: {
                200: z.string()
            }
        }
    }, async (req) => {
        return await getPublicArticleContent(app.db, req.params.slug, req.query.ver);
    });

    app.get("/", {
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: articleQuerySchema,
            response: {
                200: publicArticleLimitRespSchema
            }
        }
    }, async (req) => {
        return getPublicArticlesByAuthor(app.db, req.query);
    });

    app.get("/search", {
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            querystring: articleSearchQuerySchema,
            response: {
                200: publicArticleLimitRespSchema
            }
        }
    }, async (req) => {
        return searchPublicArticles(app.db, req.query);
    });

    app.get("/assmts/me", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            querystring: numCursorQuerySchema,
            response: {
                200: userArticleAssmtsRespSchema
            }
        }
    }, async (req) => {
        return getAssmtsByUid(app.db, req.query, req.user!.id);
    });
};

export default readPublicRoutes;
