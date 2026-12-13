import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { fastifyNodeCron } from "@node-cron/fastify";

import { cleanupExpiredData } from "@/tasks/cleanup.js";

export default fp(async (app: FastifyInstance) => {
    await app.register(fastifyNodeCron, {
        tasks: [
            {
                cron: "0 0 * * *",
                name: "cleanup-expired-data",
                run: () => cleanupExpiredData(app.log),
                noOverlap: true
            }
        ]
    });
});
