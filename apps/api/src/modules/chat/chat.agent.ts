import Anthropic from "@anthropic-ai/sdk";
import type { FastifyBaseLogger } from "fastify";
import { env } from "../../config/env.js";
import { SYSTEM_PROMPT, contextMessage, pageSubject } from "./chat.prompt.js";
import { TOOLS, TOOL_STATUS, isToolName, runTool, type ChatCard, type ToolOutcome } from "./chat.tools.js";

/**
 * One assistant turn: a streamed Claude request with a manual tool loop.
 *
 * The loop is hand-written (not the SDK tool runner) because it forwards text
 * deltas, tool status lines and result cards to the browser as they happen,
 * strips pre-fallback blocks before echoing a turn back, and stops at a time
 * budget that fits the API's Vercel function limit.
 *
 * Conversation history arrives from the browser as plain text turns. Earlier
 * turns therefore carry no thinking blocks, so nothing in them can fail the
 * preserved-thinking prefix check; within one turn the prefix (system, tools,
 * messages) is only ever appended to.
 */

/**
 * Claude Haiku 5.5: the cheapest current model, chosen by the user on
 * 2026-11-29. CHAT_MODEL switches to a larger one without a code change.
 */
export const DEFAULT_CHAT_MODEL = "claude-haiku-5-5";

/** Models this code is written for (adaptive thinking, effort, mid-conversation system messages). */
const SUPPORTED_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5", "claude-fable-5-1"]);
/**
 * Models that accept the server-side refusal fallback (`fallbacks: "default"`).
 * Claude Haiku 5.5 has none: there a refusal is answered with a notice.
 */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-opus-5", "claude-fable-5-1"]);
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Model requests per user message: up to three tool rounds, then a final answer. */
const MAX_ROUNDS = 4;
/** Each tool call gets this long before it reports a timeout to the model. */
const TOOL_TIMEOUT_MS = 8_000;
/** The listing prefetch must not hold up the answer for long. */
const PAGE_DATA_TIMEOUT_MS = 3_000;
/** After this, no new tool round starts; the next request must answer. */
const SOFT_DEADLINE_MS = 35_000;
/** The whole turn is aborted here, inside the function's 60 s limit. */
export const HARD_DEADLINE_MS = 52_000;
const MAX_CARDS = 8;

export function chatModel(): string {
  const configured = env.CHAT_MODEL;
  return configured && SUPPORTED_MODELS.has(configured) ? configured : DEFAULT_CHAT_MODEL;
}

/**
 * How much the model thinks. On Claude Haiku 5.5 output costs $0.50 per
 * million tokens, so its default (medium) costs a fraction of a cent more per
 * message, and at low it skips tool searches more often. The larger models run
 * at low, the level Anthropic suggests for chat.
 */
export function chatEffort(model: string): "low" | "medium" | "high" {
  return env.CHAT_EFFORT ?? (model === "claude-haiku-5-5" ? "medium" : "low");
}

export function chatEnabled(): boolean {
  return Boolean(env.ANTHROPIC_API_KEY);
}

let sharedClient: Anthropic | undefined;

function defaultClient(): Anthropic {
  sharedClient ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 45_000 });
  return sharedClient;
}

export type ChatEvent =
  | { type: "status"; text: string }
  | { type: "delta"; text: string }
  /** Replace the answer shown so far with `text` (a round was discarded). */
  | { type: "rewind"; text: string }
  | { type: "cards"; cards: ChatCard[] }
  | { type: "notice"; code: "max_tokens" | "refusal" | "time_limit"; text: string };

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRunOptions {
  /** Plain-text history, oldest first, ending with the new user message. */
  history: ChatTurn[];
  /** Path the visitor has open, e.g. /listing/abc. */
  page: string | null;
  /** Opaque session id, sent as metadata.user_id for abuse monitoring. */
  sessionId: string;
  emit: (event: ChatEvent) => void;
  signal: AbortSignal;
  log: FastifyBaseLogger;
  now?: Date;
  client?: Anthropic;
}

export interface ChatRunResult {
  text: string;
  rounds: number;
  stopReason: string | null;
  model: string;
}

type Message = Anthropic.Beta.BetaMessage;
type MessageParam = Anthropic.Beta.BetaMessageParam;
type ContentBlock = Anthropic.Beta.BetaContentBlock;

/** Turns the browser's text history into API messages plus the per-request system note. */
export function buildMessages(history: ChatTurn[], page: string | null, now: Date, pageData?: string | null): MessageParam[] {
  const messages: MessageParam[] = history.map((turn, index) => {
    if (turn.role === "assistant") return { role: "assistant", content: [{ type: "text", text: turn.content }] };
    // Cache breakpoint on the newest question: the next turn (and this turn's
    // tool rounds) read the whole conversation up to here from the cache.
    const last = index === history.length - 1;
    return {
      role: "user",
      content: [{ type: "text", text: turn.content, ...(last ? { cache_control: { type: "ephemeral" as const } } : {}) }],
    };
  });
  messages.push({ role: "system", content: contextMessage(now, page, pageData) });
  return messages;
}

/** Longest listing summary put into the per-request note (≈1.5k tokens). */
const PAGE_DATA_MAX_CHARS = 6_000;

/**
 * On a listing or experience page, loads that listing's details up front (the
 * same output as get_boat_details / get_experience_details) so the first answer
 * about "this boat" needs no extra model round and cannot pick the wrong boat.
 * Any failure just leaves the note without it; the model can still call the tool.
 */
export async function loadPageData(page: string | null, run: typeof runTool = runTool): Promise<string | null> {
  const subject = pageSubject(page);
  if (!subject) return null;
  const outcome = await withTimeout(
    subject.kind === "boat" ? run("get_boat_details", { boat_id: subject.id }) : run("get_experience_details", { experience_id: subject.id }),
    PAGE_DATA_TIMEOUT_MS
  ).catch(() => null);
  if (!outcome || outcome.isError || !outcome.content) return null;
  return outcome.content.length > PAGE_DATA_MAX_CHARS ? null : outcome.content;
}

/**
 * Content to echo back as the assistant turn. After a mid-output fallback the
 * blocks before the last `fallback` marker came from the model that declined:
 * only their text may be sent back (refusals-and-fallback docs).
 */
export function echoableContent(content: ContentBlock[]): ContentBlock[] {
  let boundary = -1;
  content.forEach((block, index) => {
    if (block.type === "fallback") boundary = index;
  });
  if (boundary === -1) return content;
  return content.filter((block, index) => (index < boundary ? block.type === "text" : index > boundary));
}

function withTimeout(promise: Promise<ToolOutcome>, ms: number): Promise<ToolOutcome> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<ToolOutcome>((resolve) => {
    timer = setTimeout(() => resolve({ content: "The tool timed out. Tell the user the information could not be loaded right now.", isError: true }), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function runChatTurn(options: ChatRunOptions): Promise<ChatRunResult> {
  const { emit, log, signal } = options;
  const client = options.client ?? defaultClient();
  const model = chatModel();
  const startedAt = Date.now();
  const pageData = await loadPageData(options.page);
  const messages = buildMessages(options.history, options.page, options.now ?? new Date(), pageData);

  let answer = "";
  let stopReason: string | null = null;
  let rounds = 0;
  let jsonRetries = 0;
  const seenCards = new Set<string>();
  let cardCount = 0;

  while (rounds < MAX_ROUNDS) {
    const lastRound = rounds === MAX_ROUNDS - 1 || Date.now() - startedAt > SOFT_DEADLINE_MS;
    rounds++;
    const answerBeforeRound = answer;
    let needsBreak = answer.length > 0;

    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: env.CHAT_MAX_TOKENS,
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        tools: TOOLS,
        messages,
        output_config: { effort: chatEffort(model) },
        // Automatic breakpoint for the growing tail of this turn's tool rounds.
        cache_control: { type: "ephemeral" },
        metadata: { user_id: options.sessionId },
        ...(lastRound ? { tool_choice: { type: "none" as const } } : {}),
        ...(FALLBACK_MODELS.has(model) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
      },
      { signal }
    );

    let message: Message;
    try {
      for await (const event of stream) {
        if (event.type === "content_block_start") {
          const block = event.content_block;
          if (block.type === "tool_use") {
            emit({ type: "status", text: isToolName(block.name) ? TOOL_STATUS[block.name] : "Bakıyorum…" });
          } else if (block.type === "fallback") {
            log.warn({ from: block.from.model, to: block.to.model }, "chat: fallback model took over");
          }
        } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          let text = event.delta.text;
          if (needsBreak && text.trim()) {
            text = `\n\n${text.replace(/^\s+/, "")}`;
            needsBreak = false;
          }
          answer += text;
          emit({ type: "delta", text });
        }
      }
      message = await stream.finalMessage();
      jsonRetries = 0;
    } catch (err) {
      // With eager input streaming an unparseable tool input rejects the
      // stream; that case alone is retried. API errors (and aborts) go up.
      if (err instanceof Anthropic.APIError || signal.aborted || jsonRetries++ >= 1) throw err;
      log.warn({ err }, "chat: tool input was not valid JSON, retrying the round");
      if (answer !== answerBeforeRound) {
        answer = answerBeforeRound;
        emit({ type: "rewind", text: answer });
      }
      rounds--;
      continue;
    }

    stopReason = message.stop_reason;
    const usage = message.usage;
    log.info(
      {
        chat: {
          model: message.model,
          round: rounds,
          stop: stopReason,
          input: usage.input_tokens,
          cacheRead: usage.cache_read_input_tokens,
          cacheWrite: usage.cache_creation_input_tokens,
          output: usage.output_tokens,
          tools: message.content.filter((b) => b.type === "tool_use").map((b) => (b as Anthropic.Beta.BetaToolUseBlock).name),
        },
      },
      "chat: model round"
    );

    if (stopReason === "refusal") {
      // The whole fallback chain declined. Whatever streamed this round is a
      // partial answer and must not stand.
      answer = answerBeforeRound;
      emit({ type: "rewind", text: answer });
      emit({
        type: "notice",
        code: "refusal",
        text: "Bu isteğe yardımcı olamıyorum. Tekne kiralama, deneyimler ya da rezervasyonla ilgili başka bir sorunu yanıtlayabilirim.",
      });
      break;
    }

    const toolUses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");

    if (stopReason === "max_tokens") {
      // A tool input cut off at max_tokens can still parse; never run it.
      emit({
        type: "notice",
        code: "max_tokens",
        text: toolUses.length ? "Yanıtı hazırlarken sınırı aştım. Soruyu biraz daraltıp tekrar sorar mısın?" : "Yanıt uzun olduğu için burada kesildi.",
      });
      break;
    }

    if (stopReason !== "tool_use" || toolUses.length === 0) break;

    messages.push({ role: "assistant", content: echoableContent(message.content) });

    const outcomes = await Promise.all(
      toolUses.map((call) =>
        withTimeout(
          runTool(call.name, call.input).catch((err: unknown) => {
            log.error({ err, tool: call.name }, "chat: tool failed");
            return { content: "The tool failed. Tell the user the information could not be loaded right now.", isError: true };
          }),
          TOOL_TIMEOUT_MS
        )
      )
    );

    const cards: ChatCard[] = [];
    for (const outcome of outcomes) {
      for (const card of outcome.cards ?? []) {
        const key = `${card.kind}:${card.id}`;
        if (seenCards.has(key) || cardCount >= MAX_CARDS) continue;
        seenCards.add(key);
        cardCount++;
        cards.push(card);
      }
    }
    if (cards.length) emit({ type: "cards", cards });

    // All results go back in one user message, in call order.
    messages.push({
      role: "user",
      content: toolUses.map((call, index) => ({
        type: "tool_result" as const,
        tool_use_id: call.id,
        content: outcomes[index]!.content,
        ...(outcomes[index]!.isError ? { is_error: true } : {}),
      })),
    });

    if (Date.now() - startedAt > HARD_DEADLINE_MS) {
      emit({ type: "notice", code: "time_limit", text: "Yanıt beklenenden uzun sürdü. Soruyu tekrar sorar mısın?" });
      break;
    }
  }

  return { text: answer, rounds, stopReason, model };
}
