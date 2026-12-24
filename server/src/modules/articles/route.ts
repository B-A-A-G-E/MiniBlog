import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import publicRoutes from "./routes/public.js";
import manageReadRoutes from "./routes/manage-read.js";
import manageWriteRoutes from "./routes/manage-write.js";

const articlesRoutes: FastifyPluginAsyncZod = async (app) => {
    await app.register(publicRoutes);
    await app.register(manageReadRoutes);
    await app.register(manageWriteRoutes);
};

export default articlesRoutes;
export const autoPrefix = "/articles";
