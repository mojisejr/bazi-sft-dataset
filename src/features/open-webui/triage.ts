// Unified triage (Phase 1 of #bazi-chat-enhance): ONE Gemini call that replaces the old
// two-call flow (intent-router + bazi-extractor). It classifies the user's latest message into
// one of the 15 canonical reading topics (NL routing, not just a chip) OR off_topic / chit_chat,
// detects the asked timeframe (today..in_n_years..period), and extracts the four birth fields —
// all in a single schema-constrained response. Downstream consumers keep their existing contracts
// via the derived `classification` (coarse 5-domain intent for the truth-packet fallback) and
// `extraction` (birth fields + completeness) carried on the result.
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { type ChatRunnerSuccess, type NormalizedChatMessage } from "@/features/open-webui/chat-runner";
import { RawInputSchema, type RawInputValue } from "@/lib/bazi/schema-types";
import { TREE_BRANCHES, type TreeBranch } from "@/lib/bazi/knowledge-tree/types";
import { TOPIC_PATH } from "@/lib/bazi/topic-path";
import { getGeminiApiKey } from "@/lib/env";
import { genAiClientOptions } from "@/lib/llm-timeout";

export const DEFAULT_OPEN_WEBUI_TRIAGE_MODEL = "gemini-3.1-flash-lite";

// ───────────────────────────── Topic + timeframe vocab (engine-synced) ─────────────────────────
// The 15 routable reading topics come straight from the engine's TOPIC_PATH (kind === "predict"),
// so this list can never drift from the reading engine.
export const TRIAGE_TOPIC_IDS: readonly string[] = TOPIC_PATH
  .filter((topic) => topic.kind === "predict")
  .map((topic) => topic.id);

// "card_reading" is NOT a chart-reading topic — it is a sibling of off_topic/chit_chat that routes
// the question to an oracle-card draw instead of a Bazi consult. It carries requiresBaziConsult=false.
export const TRIAGE_ROUTE_VALUES: readonly string[] = [
  ...TRIAGE_TOPIC_IDS,
  "card_reading",
  "off_topic",
  "chit_chat",
];

export type TriageRoute = string;

export const TRIAGE_TIMEFRAMES = [
  "today",
  "tomorrow",
  "this_month",
  "this_year",
  "next_year",
  "in_n_years",
  "period",
  "none",
] as const;

export type TriageTimeframe = (typeof TRIAGE_TIMEFRAMES)[number];

// Coarse 5-domain intent retained ONLY for the deterministic truth-packet fallback, which slices
// the chart by domain. The primary answer always comes from the grounded reading, not this.
export type OpenWebUiTruthPacketDomain =
  | "wealth"
  | "love"
  | "career"
  | "health"
  | "general_reading"
  | "chit_chat";

// Back-compat alias: the truth-packet still types its input as a {intent,...} classification.
export type OpenWebUiIntentClassification = {
  intent: OpenWebUiTruthPacketDomain;
  requiresBaziConsult: boolean;
  confidence: number;
};

// Collapse a fine topicId to the coarse domain the fallback truth-packet understands.
const TOPIC_TO_DOMAIN: Record<string, OpenWebUiTruthPacketDomain> = {
  wealth_and_investment: "wealth",
  partnership: "wealth",
  subordinates: "wealth",
  love_partner: "love",
  family: "love",
  career_potential: "career",
  talent: "career",
  education: "career",
  benefactor: "career",
  friends_foes: "career",
  health: "health",
  chart_foundation: "general_reading",
  turning_points: "general_reading",
  colors_directions: "general_reading",
  guardian_deities: "general_reading",
};

export function topicIdToDomain(topicId: TriageRoute): OpenWebUiTruthPacketDomain {
  return TOPIC_TO_DOMAIN[topicId] ?? "general_reading";
}

// ───────────────────────────── Birth extraction shape (folded from bazi-extractor) ─────────────
export type BaziExtractionFieldKey = "birthDate" | "birthTime" | "gender" | "province";

const BAZI_EXTRACTION_FIELD_KEYS: readonly BaziExtractionFieldKey[] = [
  "birthDate",
  "birthTime",
  "gender",
  "province",
];

export type OpenWebUiBaziExtraction = {
  fields: {
    birthDate: string | null;
    birthTime: string | null;
    gender: string | null;
    province: string | null;
  };
  missingFields: BaziExtractionFieldKey[];
  isComplete: boolean;
  rawInput: RawInputValue | null;
};

/** เรื่องชีวิต: กิ่งความรู้ที่ใช้ตอบ + ต้องปลอบใจไหม + คำหลักคิดไว้ค้นต้นไม้ (ซินแสนุ้ย 2026-12-23) */
export type OpenWebUiLifeRouting = { branch: TreeBranch | null; counsel: boolean; keywords: string[] };

// ───────────────────────────── Unified triage result ───────────────────────────────────────────
export type OpenWebUiTriageResult = {
  /** One of the 15 reading topic ids, or "off_topic" / "chit_chat". */
  topicId: TriageRoute;
  requiresBaziConsult: boolean;
  timeframe: TriageTimeframe;
  confidence: number;
  extraction: OpenWebUiBaziExtraction;
  /** Coarse-domain classification for downstream back-compat (truth-packet, adapter). */
  classification: OpenWebUiIntentClassification;
  /** กิ่งต้นไม้ความรู้ที่คำถามนี้เข้า (ไม่มี = โมเดลไม่ได้ส่งมา) */
  life?: OpenWebUiLifeRouting;
  /** โทเคน+โมเดลของการเรียก triage — ไว้ log ต้นทุน (route เป็นผู้บันทึก) */
  usage?: { model: string; inTokens: number; outTokens: number };
};

// ───────────────────────────── Zod / JSON schema for the single call ────────────────────────────
const nullableTrimmedString = z
  .union([z.string(), z.null()])
  .transform((value) => {
    if (value === null) {
      return null;
    }

    const trimmed = value.trim();

    return trimmed.length === 0 ? null : trimmed;
  });

const OpenWebUiTriageDraftSchema = z.object({
  topicId: z.enum(TRIAGE_ROUTE_VALUES as [string, ...string[]]),
  requiresBaziConsult: z.boolean(),
  timeframe: z.enum(TRIAGE_TIMEFRAMES),
  confidence: z.number().min(0).max(1),
  birthDate: nullableTrimmedString,
  birthTime: nullableTrimmedString,
  gender: nullableTrimmedString,
  province: nullableTrimmedString,
  // เสริมคำตอบเท่านั้น — ค่าแปลก/ไม่ส่งมา ต้องไม่ทำให้ทั้งแชทล้ม
  lifeBranch: z.enum(TREE_BRANCHES).nullish().catch(null),
  needsCounsel: z.boolean().nullish().catch(false),
  lifeKeywords: z.array(z.string()).nullish().catch(null),
});

type OpenWebUiTriageDraft = z.infer<typeof OpenWebUiTriageDraftSchema>;

const OPEN_WEBUI_TRIAGE_JSON_SCHEMA = {
  type: "object",
  required: [
    "topicId",
    "requiresBaziConsult",
    "timeframe",
    "confidence",
    "birthDate",
    "birthTime",
    "gender",
    "province",
    "lifeBranch",
    "needsCounsel",
    "lifeKeywords",
  ],
  additionalProperties: false,
  properties: {
    topicId: { type: "string", enum: [...TRIAGE_ROUTE_VALUES] },
    requiresBaziConsult: { type: "boolean" },
    timeframe: { type: "string", enum: [...TRIAGE_TIMEFRAMES] },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    birthDate: { type: ["string", "null"] },
    birthTime: { type: ["string", "null"] },
    gender: { type: ["string", "null"] },
    province: { type: ["string", "null"] },
    lifeBranch: { type: ["string", "null"], enum: [...TREE_BRANCHES, null] },
    needsCounsel: { type: "boolean" },
    lifeKeywords: { type: "array", items: { type: "string" }, maxItems: 8 },
  },
} as const;

type OpenWebUiTriageConfig = {
  apiKey: string;
  model: string;
};

type OpenWebUiTriagePromptPayload = {
  systemInstruction: string;
  userPrompt: string;
};

type GeminiTriageGenerateContentRequest = {
  model: string;
  contents: string;
  config: {
    systemInstruction: string;
    temperature: number;
    responseMimeType: "application/json";
    responseJsonSchema: typeof OPEN_WEBUI_TRIAGE_JSON_SCHEMA;
    seed: number;
  };
};

type GeminiTriageGenerateContentResponse = {
  text?: string | null;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
};

export type GeminiTriageGenerateContent = (
  request: GeminiTriageGenerateContentRequest,
) => Promise<GeminiTriageGenerateContentResponse>;

export class OpenWebUiTriageError extends Error {
  constructor(
    readonly code:
      | "triage_config_error"
      | "triage_upstream_error"
      | "triage_empty_response"
      | "triage_invalid_response",
    message: string,
  ) {
    super(message);
    this.name = "OpenWebUiTriageError";
  }
}

function formatTriageLine(message: NormalizedChatMessage) {
  const label = message.role === "assistant" ? "Assistant" : "User";

  return `${label}: ${message.content}`;
}

function buildStableSeed(messages: readonly NormalizedChatMessage[]) {
  const source = messages.map((message) => `${message.role}:${message.content}`).join("\n");
  let hash = 0;

  for (const character of source) {
    hash = (hash * 31 + character.charCodeAt(0)) % 2147483647;
  }

  return hash || 17;
}

// Compact topic catalog the classifier routes against. Kept terse to protect the token budget.
const TOPIC_CATALOG_LINES = [
  "chart_foundation = นิสัย/ตัวตน/พื้นฐานดวง/การสื่อสาร (และคำขอดูดวงรวมแบบกว้างไม่เจาะหัวข้อ)",
  "career_potential = อาชีพ/ธุรกิจที่ควรทำ/ความก้าวหน้างาน/เจ้านาย-หัวหน้า/ตำแหน่ง",
  "wealth_and_investment = การเงิน/โชคลาภ/รายได้/ลงทุน/ลูกค้า/การขาย/ยอดขาย",
  "benefactor = ผู้อุปถัมภ์/คนช่วยเหลือ/ผู้ใหญ่หนุน/ครูบาอาจารย์",
  "talent = พรสวรรค์/ความถนัด/จุดเด่นของตัวเอง",
  "family = ครอบครัว/พ่อแม่/ญาติ/ลูก",
  "love_partner = ความรัก/คู่ครอง/แฟน/แต่งงาน/เนื้อคู่",
  "friends_foes = เพื่อน/ศัตรู/คนรอบข้าง/มิตร-คู่แข่ง",
  "partnership = หุ้นส่วน/ร่วมทุน/ทำธุรกิจร่วมกัน",
  "subordinates = ลูกน้อง/บริวาร/ทีมงาน",
  "education = การเรียน/การศึกษา/สายที่ควรเรียน",
  "turning_points = ช่วงเวลา/ปีจร/วัยจร/ช่วงดี-ช่วงต้องระวัง/อนาคต/ดวงปีนี้-ปีหน้า",
  "health = สุขภาพ/โรค/การดูแลร่างกาย",
  "colors_directions = สีมงคล/ทิศมงคล/สีเสื้อ/สีรถ/สีกระเป๋า",
  "guardian_deities = องค์เทพ/สิ่งศักดิ์สิทธิ์ที่คุ้มครอง/ไหว้อะไรดี",
];

export function buildOpenWebUiTriagePromptPayload(
  input: Pick<ChatRunnerSuccess, "triageMessages" | "latestUserMessage">,
): OpenWebUiTriagePromptPayload {
  const triageTranscript = input.triageMessages
    .filter((message) => message.role !== "system")
    .map(formatTriageLine)
    .join("\n\n");

  return {
    systemInstruction: [
      "You triage the user's latest message for a Thai Bazi (ปาจื่อ) fortune assistant.",
      "Return ONLY JSON matching the provided schema. Every field must be present.",
      "",
      "## topicId — route the question to ONE reading topic, or refuse/smalltalk:",
      ...TOPIC_CATALOG_LINES,
      // ไพ่เสี่ยงทาย: คำถามที่ "ผังปาจื่อตอบเป็นรูปธรรมไม่ได้" — ต้องเปิดไพ่แทน ไม่ใช่ขึ้นดวง (ซินแสนุ้ยสั่ง)
      "card_reading = เรื่องที่วิชาปาจื่ออ่านจากผังชะตาไม่ได้ ต้องเสี่ยงทายด้วยไพ่ — ตั้ง requiresBaziConsult=false. ครอบคลุม:",
      "  • ลี้ลับ/วิญญาณ/ลาง/ของขลัง/สิ่งเร้นลับ เช่น 'รถมีสิ่งไม่ดีตามมาไหม' / 'ในรถมีอะไรผิดปกติไหม' / 'บ้านมีอะไรไหม'",
      "  • ของ/คน/สัตว์หาย จะได้คืน/เจอไหม เช่น 'ของหายจะได้คืนไหม' / 'แมวหายจะกลับมาไหม' / 'หมาหายไปสองวันแล้ว จะได้เจอไหม' / 'กระเป๋าตังค์หายจะได้คืนมั้ย' — ห้ามสับสนกับ colors_directions/turning_points เด็ดขาด แม้ข้อความจะสั้น/กำกวม เรื่องหา-ของ-คน-สัตว์ที่หายไปคือ card_reading เสมอ",
      "  • การกระทำ/ความรู้สึกที่ซ่อนอยู่ของคนอื่น 'เฉพาะเรื่องหนึ่ง ๆ' เช่น 'เขาจะโทรมาไหม' / 'ดีลนี้อีกฝ่ายจะเอาด้วยไหม'",
      "  • เหตุการณ์ yes/no เฉพาะจุดครั้งเดียว เช่น 'จะได้งานนี้ไหม' / 'สอบผ่านไหม' / 'ดีลนี้จะปิดได้ไหม' / 'จะถูกหวยไหม'",
      "  • ตัวเลือกเฉพาะกิจ 'เอาอันไหนดี/ควรทำสิ่งนี้ไหม' ที่ผังดวงให้ได้แค่แนวโน้มกว้าง ไม่ชี้ผลจริง",
      "  • ผู้ใช้ขอเสี่ยงทาย/เปิดไพ่/จับไพ่ตรง ๆ เช่น 'ขอเปิดไพ่หน่อย' / 'เสี่ยงทายให้หน่อย' / 'จับไพ่ให้ที'",
      "off_topic = คำถามที่ไม่เกี่ยวกับการดูดวงปาจื่อเลย (เช่น เขียนโค้ด, ข่าว, ความรู้ทั่วไป, คำนวณเลข, แปลภาษา) — ตั้ง requiresBaziConsult=false.",
      "chit_chat = ทักทาย/คุยเล่น/ขอบคุณ/ถามว่าคุยอะไรได้บ้าง — ตั้ง requiresBaziConsult=false.",
      "Routing hints: ลูกค้า/การขาย→wealth_and_investment; เจ้านาย/หัวหน้า→career_potential; สีเสื้อ/สีรถ/สีมงคล/สีอะไรดี→colors_directions; อนาคต/ปีนี้/ปีหน้า/ช่วงนี้→turning_points.",
      // #6 (2026-09-13): กัน false off_topic — คำถามชีวิตประจำวันสั้น ๆ ยังเป็นการดูดวง อย่าปัดเป็น off_topic
      "IMPORTANT: DEFAULT to one of the 15 reading topics. Use off_topic ONLY when the message is clearly unrelated to fortune-telling (เขียนโค้ด/ข่าว/คณิต/แปลภาษา/ความรู้ทั่วไป).",
      // ซินแสนุ้ย 2026-09-20: ข้อยกเว้นของ 'default เข้าดวง' — เหตุการณ์เฉพาะจุด/ลี้ลับ ต้องเข้า card_reading
      "EXCEPTION to the default: if the question is a one-off yes/no event, a supernatural/hidden matter, a lost item, or another person's concealed action on a specific matter — things the birth chart cannot pin down (only vague tendencies) — route to card_reading (NOT a chart topic). The chart reads life patterns over time; cards read a specific point-in-time or off-destiny matter.",
      "Short day questions like 'วันนี้ดีไหม' / 'พรุ่งนี้เป็นไง' / 'ช่วงนี้ดวงเป็นยังไง' / 'ดูดวงให้หน่อย' → turning_points (NOT off_topic, NOT chit_chat, NOT card_reading — these are chart tendencies).",
      // #7 (2026-09-17): คำถามปลายเปิดเรื่องการตัดสินใจ/วางแผนชีวิต = งานหลักของซินแส อย่าปัดเป็น chit_chat
      "Open-ended life-decision questions — 'ช่วงนี้ควรทำอะไร' / 'วางแผนยังไงดี' / 'ตัดสินใจยังไงดี' / 'เอายังไงดี' / 'ควรไปต่อหรือพอ' — route to turning_points (or chart_foundation if it is about who they are), NOT chit_chat/off_topic/card_reading. requiresBaziConsult=true. (These are broad life direction, which the chart reads — cards are only for a single concrete event the chart cannot determine.)",
      // ซินแสนุ้ย 2026-10-15: ชี้แนะ/แผนงาน/ตัดสินใจ/ขอความเห็น "เรื่องเจาะจง" → เซียมซีเคี้ยงคุง (card_reading)
      "BUT a decision / plan / opinion about a SPECIFIC matter — 'ควรลาออกไหม' / 'ควรรับงานนี้ไหม' / 'แผนเปิดร้านกาแฟดีไหม' / 'เลือกงาน A หรือ B ดี' / 'ขอความเห็นเรื่องเปลี่ยนสายงาน' — route to card_reading (requiresBaziConsult=false). Only vague life-direction questions with no concrete matter stay on turning_points.",
      "'วันนี้ใส่เสื้อสีอะไรดี' / 'สีอะไรมงคล' / 'ควรไปทิศไหน' → colors_directions. 'ควรกินอะไร/ดูแลสุขภาพ' → health.",
      "When unsure between a reading topic and off_topic/chit_chat for a fortune-flavored question, choose the reading topic. But when a fortune-flavored question is a concrete one-off event / supernatural / lost-item / another-person's-secret matter, choose card_reading over a chart topic.",
      "requiresBaziConsult=true for any of the 15 reading topics; false for card_reading, off_topic, and chit_chat.",
      "",
      "## timeframe — when is the user asking about:",
      "today=วันนี้, tomorrow=พรุ่งนี้, this_month=เดือนนี้, this_year=ปีนี้, next_year=ปีหน้า, in_n_years=อีกหลายปี/ปีเฉพาะข้างหน้า, period=ช่วงวัย/วัยจร/ช่วงนี้แบบกว้าง, none=ไม่ระบุเวลา.",
      "",
      "## birth fields — extract ONLY what the user explicitly stated; never guess:",
      "If a field is not stated, set it null.",
      "Normalize birthDate to ISO YYYY-MM-DD (Buddhist year พ.ศ. → Gregorian by subtracting 543).",
      "Normalize birthTime to 24-hour HH:mm.",
      "gender = the user's stated gender exactly (e.g. 'ชาย','หญิง','male','female').",
      "province = Thai province as written; do not append 'จังหวัด'.",
      "",
      "## life knowledge — which branch of the teacher's knowledge tree helps this person (independent of topicId):",
      "lifeBranch: love=คู่รัก/ครอบครัว/ลูก/เพื่อน, work=งาน/ธุรกิจ/เจ้านาย, money=เงิน/หนี้/ใช้จ่าย, health=สุขภาพกาย/การพักผ่อน, mind=เครียด/เศร้า/กังวล/หมดไฟ/แผลใจ, self=นิสัย/วินัย/ความมั่นใจ/เป้าหมาย/เริ่มใหม่, dharma=กรรม/บุญ/ธรรมะ/เต๋า/ปล่อยวาง, home=บ้าน/ความเป็นระเบียบ, sinsae=ดวงเปลี่ยนได้ไหม/วิถีซินแส. null when none fits.",
      "needsCounsel=true ONLY when the user shares distress/hurt/worry about their own life, or asks how to cope with / get through a life problem. false for plain fortune questions (การเงินเดือนหน้าเป็นยังไง, เนื้อคู่เมื่อไหร่), colours, dates, numbers, cards, dreams, greetings.",
      "lifeKeywords: when needsCounsel=true, 4-8 short Thai words naming the ideas that would help this person, not the event itself (e.g. ปล่อยวาง, ให้อภัย, สติ, คุณค่าในตัวเอง, เริ่มใหม่, วินัยการเงิน). Otherwise [].",
      "",
      "confidence = your certainty (0..1) in the topicId routing.",
    ].join("\n"),
    userPrompt: [
      "Triage the latest user message using this short transcript for context.",
      triageTranscript,
      `Latest user message: ${input.latestUserMessage.content}`,
    ].join("\n\n"),
  };
}

export function getOpenWebUiTriageConfig(
  raw: Partial<NodeJS.ProcessEnv> = process.env,
): OpenWebUiTriageConfig {
  let apiKey: string;

  try {
    apiKey = getGeminiApiKey(raw);
  } catch (error) {
    throw new OpenWebUiTriageError(
      "triage_config_error",
      error instanceof Error ? error.message : "GEMINI_API_KEY is required for the Open WebUI triage.",
    );
  }

  const model = raw.OPEN_WEBUI_TRIAGE_MODEL?.trim() || DEFAULT_OPEN_WEBUI_TRIAGE_MODEL;

  if (!model) {
    throw new OpenWebUiTriageError(
      "triage_config_error",
      "OPEN_WEBUI_TRIAGE_MODEL must be a non-empty string when provided.",
    );
  }

  return { apiKey, model };
}

function createTriageGenerateContent(config: OpenWebUiTriageConfig): GeminiTriageGenerateContent {
  const ai = new GoogleGenAI(genAiClientOptions(config.apiKey));

  return async (request) => ai.models.generateContent(request);
}

/** วันเกิดที่ระบบมีอยู่แล้ว — timeUnknown = birthTime เป็นยามสมมุติ 12:00 ไม่ใช่เวลาเกิดจริง */
export type KnownBirth = Partial<OpenWebUiBaziExtraction["fields"]> & { timeUnknown?: boolean };

function mergeBirthFields(
  draft: OpenWebUiTriageDraft,
  existing?: KnownBirth,
): OpenWebUiBaziExtraction["fields"] {
  const pick = (key: BaziExtractionFieldKey) => {
    const drafted = draft[key];

    if (drafted !== null) {
      return drafted;
    }

    const existingValue = existing?.[key];

    if (typeof existingValue === "string") {
      const trimmed = existingValue.trim();

      return trimmed.length === 0 ? null : trimmed;
    }

    return null;
  };

  return {
    birthDate: pick("birthDate"),
    birthTime: pick("birthTime"),
    gender: pick("gender"),
    province: pick("province"),
  };
}

export function buildBaziExtractionResult(
  fields: OpenWebUiBaziExtraction["fields"],
  timeUnknown = false,
): OpenWebUiBaziExtraction {
  const missingFields = BAZI_EXTRACTION_FIELD_KEYS.filter((key) => fields[key] === null);
  const isComplete = missingFields.length === 0;
  let rawInput: RawInputValue | null = null;

  if (isComplete) {
    rawInput = RawInputSchema.parse({
      birthDate: fields.birthDate,
      birthTime: fields.birthTime,
      gender: fields.gender,
      province: fields.province,
      ...(timeUnknown ? { timeUnknown: true } : {}),
    });
  }

  return { fields, missingFields, isComplete, rawInput };
}

// Normalize the raw model draft into the coherent unified result (consult flag follows topicId).
export function normalizeTriageDraft(
  draft: OpenWebUiTriageDraft,
  existing?: KnownBirth,
): OpenWebUiTriageResult {
  const isReadingTopic =
    draft.topicId !== "off_topic" && draft.topicId !== "chit_chat" && draft.topicId !== "card_reading";
  const requiresBaziConsult = isReadingTopic && draft.requiresBaziConsult !== false;
  const extraction = buildBaziExtractionResult(
    mergeBirthFields(draft, existing),
    // ผู้ใช้เพิ่งบอกเวลาเกิดในแชต = รู้เวลาแล้ว
    existing?.timeUnknown === true && draft.birthTime === null,
  );
  const domain: OpenWebUiTruthPacketDomain = isReadingTopic
    ? topicIdToDomain(draft.topicId)
    : "chit_chat";

  return {
    topicId: draft.topicId,
    requiresBaziConsult,
    timeframe: draft.timeframe,
    confidence: draft.confidence,
    extraction,
    classification: {
      intent: domain,
      requiresBaziConsult,
      confidence: draft.confidence,
    },
    ...(draft.lifeBranch || draft.needsCounsel
      ? {
        life: {
          branch: draft.lifeBranch ?? null,
          counsel: draft.needsCounsel ?? false,
          keywords: (draft.lifeKeywords ?? []).map((k) => k.trim().slice(0, 40)).filter(Boolean).slice(0, 8),
        },
      }
      : {}),
  };
}

export async function runOpenWebUiTriage(
  input: Pick<ChatRunnerSuccess, "triageMessages" | "latestUserMessage">,
  options: {
    env?: Partial<NodeJS.ProcessEnv>;
    generateContent?: GeminiTriageGenerateContent;
    existing?: KnownBirth;
  } = {},
): Promise<OpenWebUiTriageResult> {
  const config = getOpenWebUiTriageConfig(options.env);
  const promptPayload = buildOpenWebUiTriagePromptPayload(input);
  const generateContent = options.generateContent ?? createTriageGenerateContent(config);

  let draft: OpenWebUiTriageDraft;
  let usage: OpenWebUiTriageResult["usage"];

  try {
    const response = await generateContent({
      model: config.model,
      contents: promptPayload.userPrompt,
      config: {
        systemInstruction: promptPayload.systemInstruction,
        temperature: 0,
        responseMimeType: "application/json",
        responseJsonSchema: OPEN_WEBUI_TRIAGE_JSON_SCHEMA,
        seed: buildStableSeed(input.triageMessages),
      },
    });

    const u = response.usageMetadata;
    usage = {
      model: config.model,
      inTokens: u?.promptTokenCount ?? 0,
      outTokens: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0),
    };

    const responseText = response.text?.trim();

    if (!responseText) {
      throw new OpenWebUiTriageError(
        "triage_empty_response",
        "Gemini returned an empty triage response for Open WebUI chat.",
      );
    }

    draft = OpenWebUiTriageDraftSchema.parse(JSON.parse(responseText) as unknown);
  } catch (error) {
    if (error instanceof OpenWebUiTriageError) {
      throw error;
    }

    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      throw new OpenWebUiTriageError("triage_invalid_response", error.message);
    }

    throw new OpenWebUiTriageError(
      "triage_upstream_error",
      error instanceof Error ? error.message : "Gemini request failed for Open WebUI triage.",
    );
  }

  return { ...normalizeTriageDraft(draft, options.existing), usage };
}
