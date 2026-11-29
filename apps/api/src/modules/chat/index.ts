import type { FastifyInstance } from "fastify";
import { env } from "../../config/env.js";
import { chatRoutes, logChatConfig } from "./chat.controller.js";

/** Ahoy Asistan, the customer chat on the web (see chat.controller.ts). */
export async function chatModule(app: FastifyInstance) {
  logChatConfig(app, env.NODE_ENV === "production" || process.env.VERCEL === "1");
  await app.register(chatRoutes);
}
