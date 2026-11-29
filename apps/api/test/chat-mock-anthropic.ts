import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A local stand-in for POST /v1/messages that streams the same SSE events as
 * the Claude API. Tests point the SDK at it with ANTHROPIC_BASE_URL, so the
 * real SDK stream parser runs and no request leaves the machine.
 */

export type MockBlock =
  | { type: "text"; text: string }
  | { type: "thinking"; signature?: string }
  | { type: "tool_use"; id: string; name: string; input?: unknown; rawJson?: string };

export interface MockTurn {
  blocks: MockBlock[];
  stopReason?: "end_turn" | "tool_use" | "refusal" | "max_tokens";
  /** Answer with this HTTP error instead of a stream. */
  status?: number;
}

export interface RecordedRequest {
  url: string;
  headers: IncomingHttpHeaders;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

export async function startMockAnthropic(script: (request: RecordedRequest, index: number) => MockTurn) {
  const requests: RecordedRequest[] = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const request: RecordedRequest = { url: req.url ?? "", headers: req.headers, body: JSON.parse(raw || "{}") };
    requests.push(request);
    const turn = script(request, requests.length - 1);

    if (turn.status && turn.status !== 200) {
      res.writeHead(turn.status, { "content-type": "application/json", "x-should-retry": "false" });
      res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "mock failure" } }));
      return;
    }

    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send("message_start", {
      type: "message_start",
      message: {
        id: `msg_mock_${requests.length}`,
        type: "message",
        role: "assistant",
        model: request.body.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 120, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      },
    });
    turn.blocks.forEach((block, index) => {
      if (block.type === "text") {
        send("content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "", citations: null } });
        // Split into a few pieces so the client sees several deltas.
        const pieces = block.text.match(/.{1,12}/gsu) ?? [""];
        for (const piece of pieces) {
          send("content_block_delta", { type: "content_block_delta", index, delta: { type: "text_delta", text: piece } });
        }
      } else if (block.type === "thinking") {
        send("content_block_start", { type: "content_block_start", index, content_block: { type: "thinking", thinking: "", signature: "" } });
        send("content_block_delta", { type: "content_block_delta", index, delta: { type: "signature_delta", signature: block.signature ?? "sig-mock" } });
      } else {
        send("content_block_start", { type: "content_block_start", index, content_block: { type: "tool_use", id: block.id, name: block.name, input: {} } });
        send("content_block_delta", {
          type: "content_block_delta",
          index,
          delta: { type: "input_json_delta", partial_json: block.rawJson ?? JSON.stringify(block.input ?? {}) },
        });
      }
      send("content_block_stop", { type: "content_block_stop", index });
    });
    send("message_delta", {
      type: "message_delta",
      delta: { stop_reason: turn.stopReason ?? "end_turn", stop_sequence: null },
      usage: { output_tokens: 42 },
    });
    send("message_stop", { type: "message_stop" });
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Parses an SSE body into the JSON events of its `data:` lines (comments skipped). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseEvents(body: string): any[] {
  return body
    .split("\n\n")
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.startsWith("data: "))
    .map((chunk) => JSON.parse(chunk.slice(6)));
}
