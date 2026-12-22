import { z } from "zod";
import { MessageSenderType } from "../enums";
import { isSupabaseObjectUrl } from "./profile";

/** Attachments are files in our own storage; any other link could be a phishing page. */
const attachmentUrl = z.string().max(500).refine(isSupabaseObjectUrl, "Geçersiz ek dosya").nullable().optional();

export const sendMessageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().min(1).max(4000),
  attachmentUrl,
});

export const joinConversationSchema = z.object({
  conversationId: z.string().min(1),
});

export const markReadSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
});

export const restSendMessageSchema = z.object({
  body: z.string().min(1).max(4000),
  attachmentUrl,
});

export const messageCursorSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const messageSenderTypeSchema = z.nativeEnum(MessageSenderType);
