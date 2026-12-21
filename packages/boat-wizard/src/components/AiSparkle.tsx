"use client";

import { cn } from "@ahoy/ui";

/**
 * Yapay zekâyla yazılan yerlerde görünen küçük simge: yuvarlak köşeli mavi kare içinde
 * iki parıltı. `busy` iken parıltılar yavaşça yanıp söner.
 */
export function AiSparkle({ size = 20, busy = false, className }: { size?: number; busy?: boolean; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id="ahoy-ai-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="7" fill="url(#ahoy-ai-bg)" />
      <path
        d="M10.5 5.5c.5 2.9 1.6 4 4.5 4.5-2.9.5-4 1.6-4.5 4.5-.5-2.9-1.6-4-4.5-4.5 2.9-.5 4-1.6 4.5-4.5Z"
        fill="#fff"
        className={busy ? "animate-pulse" : undefined}
      />
      <path
        d="M16.2 13.2c.3 1.5.8 2 2.3 2.3-1.5.3-2 .8-2.3 2.3-.3-1.5-.8-2-2.3-2.3 1.5-.3 2-.8 2.3-2.3Z"
        fill="#fff"
        opacity=".9"
        className={busy ? "animate-pulse [animation-delay:400ms]" : undefined}
      />
    </svg>
  );
}
