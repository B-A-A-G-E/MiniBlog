import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod/v4";

import {
    publicProfileRespSchema,
    userSearchQuerySchema, userLimitRespSchema,
    selfProfileRespSchema,
    profilePatchSchema
} from "@Blog/shared/users/schema.js";
import { userIdSchema } from "@Blog/shared/schema.js";

import {
    getPublicProfile,
    getSelfProfile,
    searchUser,
    updateProfile
} from "./service.js";

const usersRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/me", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
        schema: {
            response: {
                200: selfProfileRespSchema
            }
        }
    }, async (req) => {
        return getSelfProfile(app.db, req.user!.id);
    });

    app.get("/:uid", {
        config: { rateLimit: { max: 200, timeWindow: "1 minute" } },
        schema: {
            params: z.object({ uid: userIdSchema }),
            response: {
                200: publicProfileRespSchema
            }
        }
    }, async (req) => {
        return getPublicProfile(app.db, req.params.uid);
    });

    app.get("/search", {
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            querystring: userSearchQuerySchema,
            response: {
                200: userLimitRespSchema
            }
        }
    }, async (req) => {
        return searchUser(app.db, req.query);
    });

    app.patch("/me", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: profilePatchSchema
        }
    }, async (req) => {
        updateProfile(app.db, req.user!.id, req.body);
        return { ok: true };
    });
};

export default usersRoutes;
export const autoPrefix = "/users";
