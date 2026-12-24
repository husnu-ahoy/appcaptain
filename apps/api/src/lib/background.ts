import { waitUntil } from "@vercel/functions";

interface BackgroundLogger {
  error(obj: unknown, msg?: string): void;
}

/**
 * Work that must not hold up the answer. On Vercel the function stays alive until it ends (within
 * maxDuration); elsewhere it simply runs on. A failure is logged and never reaches the request.
 */
export function runInBackground(name: string, work: () => Promise<unknown>, log: BackgroundLogger): void {
  waitUntil(
    (async () => {
      try {
        await work();
      } catch (err) {
        log.error({ err, work: name }, "background work failed");
      }
    })()
  );
}
