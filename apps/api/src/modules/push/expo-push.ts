import { env } from "../../config/env.js";

/** One notification for one phone, as Expo's push service takes it. */
export interface PushMessage {
  to: string;
  title: string;
  body: string;
  /** `url`: the screen of the app that opens on a tap. */
  data: { url: string };
  sound: "default";
  channelId: "default";
}

export type PushTicket = { status: "ok"; id: string } | { status: "error"; details?: { error?: string } };

const TIMEOUT_MS = 10_000;

/** An object, so tests can put a stand-in here. */
export const expoPush = {
  /** One ticket per message, in the same order. */
  async send(messages: PushMessage[]): Promise<PushTicket[]> {
    const res = await fetch(env.EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`expo push answered ${res.status}`);
    const { data } = (await res.json()) as { data?: PushTicket[] };
    return data ?? [];
  },
};
