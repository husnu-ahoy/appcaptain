import { env } from "../config/env.js";
import { webUrl } from "./mail/links.js";
import type { MailLogger } from "./mail/send.js";

/**
 * Asks the website to refresh the cached data behind these tags now
 * (POST {web}/api/revalidate), best effort and never awaited by the admin
 * action. Without WEB_REVALIDATE_SECRET the pages refresh by themselves
 * within five minutes.
 */
export function refreshWebsite(tags: string[], log?: MailLogger) {
  const secret = env.WEB_REVALIDATE_SECRET;
  if (!secret) return;
  void fetch(webUrl("/api/revalidate"), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
    body: JSON.stringify({ tags }),
    signal: AbortSignal.timeout(5000),
  })
    .then((res) => {
      if (!res.ok) log?.warn({ status: res.status, tags }, "website refresh refused");
    })
    .catch((err: unknown) => log?.warn({ err, tags }, "website refresh failed"));
}
