import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod/v4";

import {
    userIdSchema, publicProfileRespSchema,
    userSearchQuerySchema, userLimitRespSchema,
    selfProfileRespSchema,
    profilePatchSchema
} from "@blog/shared/users/schema.js";

import {
    getPublicProfile,
    getSelfProfile,
    searchUser,
    updateProfile
} from "./service.js";

const usersRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/me", {
        preHandler: app.authenticate,
        schema: {
            response: {
                200: selfProfileRespSchema
            }
        }
    }, async (req) => {
        return getSelfProfile(app.db, req.user!.id);
    });

    app.get("/:uid", {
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
