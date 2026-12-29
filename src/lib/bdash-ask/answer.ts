// วงถามตอบ: Claude เลือกเครื่องมืออ่าน เซิร์ฟเวอร์อ่านให้ แล้วตรวจคำตอบก่อนแสดง (CIEL mumate-bdash-ask-001 slice 1).
// เขียนวงเองแทน tool runner เพราะต้องคุมจำนวนครั้ง เวลา และการส่งคำตอบที่ไม่ผ่านกลับไปแก้.
import Anthropic from "@anthropic-ai/sdk";

import { RangeTooHeavyError, type Runner } from "@/lib/bdash/live";
import { thRange } from "@/lib/bdash/view";

import { show, type Reading } from "./figures";
import { checkAnswer } from "./guard";
import { askText, MAX_TOOL_CALLS, SYSTEM, TOOL_DEFINITIONS, type Turn } from "./prompt";
import { callTool, TOOL_NAMES, ToolRequestError } from "./tools";

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type Message = Anthropic.Beta.Messages.BetaMessage;
export type Send = (params: Params, signal: AbortSignal) => Promise<Message>;

export const TIME_LIMIT_MS = 30_000;
const MODEL = "claude-sonnet-5-6";
/** คำตอบที่ตัวตรวจหยุด ส่งกลับไปแก้ได้เท่านี้ แล้วบอกว่าตอบไม่ได้ */
const MAX_REWRITES = 2;
const MAX_REQUESTS = MAX_TOOL_CALLS + MAX_REWRITES + 2;

export type Source = { page: string; from: string; to: string; dates: string };
export type Outcome = "answered" | "stopped" | "declined" | "timeout" | "error";
/** ใช้เขียน log: มีชื่อเครื่องมือ จำนวน และเวลา ไม่มีคำถามหรือคำตอบ */
export type Stats = { outcome: Outcome; ms: number; tools: string[]; rewrites: number; requests: number; input: number; cached: number; output: number; error?: string };
export type Answer = { text: string | null; sources: Source[]; stats: Stats };

export type AskInput = {
  question: string;
  turns: readonly Turn[];
  range: { from: string; to: string };
  today: string;
  send: Send;
  run?: Runner;
  fetch?: typeof fetch;
  timeLimitMs?: number;
};

/** ใช้คีย์ของช่องนี้เท่านั้น และตรงไปที่ Anthropic — ไม่ยืม ANTHROPIC_* ที่ส่วนอื่นของ bazi อาจตั้งไว้ */
export function claude(apiKey: string): Send {
  const client = new Anthropic({ apiKey, authToken: null, baseURL: "https://api.anthropic.com", maxRetries: 1, timeout: TIME_LIMIT_MS });
  return (params, signal) => client.beta.messages.create(params, { signal });
}

export async function answerQuestion(input: AskInput): Promise<Answer> {
  const started = Date.now();
  const signal = AbortSignal.timeout(input.timeLimitMs ?? TIME_LIMIT_MS);
  const stats: Stats = { outcome: "error", ms: 0, tools: [], rewrites: 0, requests: 0, input: 0, cached: 0, output: 0 };
  let answer: Omit<Answer, "stats"> = { text: null, sources: [] };
  try {
    answer = await untilAborted(converse(input, stats, signal), signal);
  } catch (e) {
    stats.outcome = signal.aborted ? "timeout" : "error";
    if (!signal.aborted) stats.error = nameOf(e);
  }
  stats.ms = Date.now() - started;
  return { ...answer, stats: { ...stats } };
}

async function converse(input: AskInput, stats: Stats, signal: AbortSignal): Promise<Omit<Answer, "stats">> {
  const readings: Reading[] = [];
  const messages: Params["messages"] = [{ role: "user", content: askText(input.question, input.turns, input.range, input.today) }];
  const nothing = (outcome: Outcome) => {
    stats.outcome = outcome;
    return { text: null, sources: [] };
  };

  while (stats.requests < MAX_REQUESTS) {
    signal.throwIfAborted();
    stats.requests++;
    const reply = await input.send(
      {
        model: MODEL,
        max_tokens: 4_000,
        output_config: { effort: "low" },
        // คำขอที่ตัวกันของรุ่นนี้ปฏิเสธ ให้รุ่นสำรองของ Anthropic ตอบแทนในคำขอเดียวกัน
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        cache_control: { type: "ephemeral" },
        system: SYSTEM,
        tools: TOOL_DEFINITIONS,
        messages,
      },
      signal,
    );
    stats.input += reply.usage.input_tokens + (reply.usage.cache_creation_input_tokens ?? 0);
    stats.cached += reply.usage.cache_read_input_tokens ?? 0;
    stats.output += reply.usage.output_tokens;
    messages.push({ role: "assistant", content: reply.content }); // ส่งกลับครบทุกก้อนรวม thinking ห้ามแก้

    if (reply.stop_reason === "tool_use") {
      const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
      for (const block of reply.content) if (block.type === "tool_use") results.push(await readFor(block, readings, input, stats, signal));
      messages.push({ role: "user", content: results });
      continue;
    }
    if (reply.stop_reason !== "end_turn") return nothing(reply.stop_reason === "refusal" ? "declined" : "stopped");

    const raw = reply.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    const { text, problems } = raw ? checkAnswer(raw, readings) : { text: "", problems: ["ไม่มีคำตอบ"] };
    if (!problems.length) {
      stats.outcome = "answered";
      return { text, sources: sourcesOf(raw, readings) };
    }
    if (stats.rewrites >= MAX_REWRITES) return nothing("stopped");
    stats.rewrites++;
    messages.push({ role: "user", content: `ระบบยังไม่แสดงคำตอบนี้ เพราะ\n${problems.map((p) => `- ${p}`).join("\n")}\nเขียนคำตอบใหม่ทั้งหมดให้ถูกกติกา ไม่ต้องพูดถึงการแก้นี้` });
  }
  return nothing("stopped");
}

async function readFor(
  block: Anthropic.Beta.Messages.BetaToolUseBlock,
  readings: Reading[],
  input: AskInput,
  stats: Stats,
  signal: AbortSignal,
): Promise<Anthropic.Beta.Messages.BetaToolResultBlockParam> {
  const failed = (why: string) => ({ type: "tool_result" as const, tool_use_id: block.id, is_error: true, content: why });
  if (stats.tools.length >= MAX_TOOL_CALLS) return failed(`ใช้เครื่องมือครบ ${MAX_TOOL_CALLS} ครั้งแล้ว ตอบจากที่อ่านมา`);
  signal.throwIfAborted();
  stats.tools.push(TOOL_NAMES.includes(block.name) ? block.name : "unknown");
  try {
    const reading = await callTool(`r${readings.length + 1}`, block.name, block.input, { today: input.today, run: input.run, fetch: input.fetch });
    readings.push(reading);
    return { type: "tool_result", tool_use_id: block.id, content: resultText(reading) };
  } catch (e) {
    if (e instanceof ToolRequestError) return failed(e.message);
    if (e instanceof RangeTooHeavyError) return failed("ช่วงนี้ยาวเกินกว่าจะอ่านได้ทันเวลา ลองช่วงที่สั้นลง");
    stats.error = nameOf(e);
    return failed("อ่านข้อมูลส่วนนี้ไม่ได้ในตอนนี้");
  }
}

/** สิ่งเดียวที่ Claude ได้เห็นจากฐานข้อมูล */
export function resultText(r: Reading): string {
  const lines = Object.entries(r.figures).map(([key, f]) => `${r.ref}.${key} | ${f.label} | ${show(f.value, f.unit)}${f.partial ? " | ไม่ครบช่วง ห้ามเทียบ" : ""}`);
  return [...lines, ...r.notes.map((x) => `หมายเหตุ: ${x}`)].join("\n");
}

/** หน้าที่ตัวเลขในคำตอบมาจาก พร้อมช่วงเดียวกัน */
function sourcesOf(raw: string, readings: readonly Reading[]): Source[] {
  const cited = new Set([...raw.matchAll(/\[\[(.+?)\]\]/g)].flatMap((m) => m[1].match(/\br\d+(?=\.)/g) ?? []));
  const found = new Map<string, Source>();
  for (const r of readings) if (r.page && cited.has(r.ref)) found.set(`${r.page}|${r.from}|${r.to}`, { page: r.page, from: r.from, to: r.to, dates: thRange(r.from, r.to) });
  return [...found.values()];
}

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    work.then(resolve, reject);
  });
}

/** ชื่อชนิดของข้อผิดพลาดเท่านั้น ข้อความอาจมีข้อมูลที่ไม่ควรอยู่ใน log */
const nameOf = (e: unknown): string => (e instanceof Anthropic.APIError && e.status ? `claude_${e.status}` : e instanceof Error ? e.constructor.name : "unknown");
