import { describe, expect, test } from "vitest";

import { isLifeCounsel, resolveLifeKnowledge, routeForCounsel } from "@/features/open-webui/life-counsel";
import { isAbuseMessage } from "@/features/open-webui/life-counsel-block";
import { buildOpenWebUiGeminiPromptPayload, generateGeminiAssistantReply } from "@/features/open-webui/gemini-adapter";
import { normalizeTriageDraft, type OpenWebUiTriageResult } from "@/features/open-webui/triage";
import { cleanBody, parseLeaf } from "@/lib/bazi/knowledge-tree/parse";
import { buildTreeIndex } from "@/lib/bazi/knowledge-tree/search";
import { branchesFromText, formatTreePick, pickFromTree, wantsLifeCounsel } from "@/lib/bazi/knowledge-tree/select";
import { getKnowledgeTreeIndex, invalidateKnowledgeTree } from "@/lib/bazi/knowledge-tree/tree.server";
import type { TreeLeaf } from "@/lib/bazi/knowledge-tree/types";

// ข้อความตัวอย่างแต่งขึ้นเพื่อเทส — เนื้อหาจริงอยู่ใน DB เท่านั้น (repo เปิดสาธารณะ)
const pad = (text: string) => `${text} ${"ค่อย ๆ ทำไปทีละก้าวแล้วจะเห็นทางเดินต่อได้เอง ".repeat(3)}`;
const leaf = (p: Partial<TreeLeaf> & Pick<TreeLeaf, "id" | "branch" | "title" | "body">): TreeLeaf => ({
  tier: "owner", use: "counsel", lens: null, ...p, body: pad(p.body),
});
const LEAVES: TreeLeaf[] = [
  leaf({ id: "love", branch: "love", title: "อกหักแล้วลุกขึ้นใหม่", body: "อกหัก เลิกกัน ปล่อยมือ จากกันด้วยดี" }),
  leaf({ id: "money", branch: "money", title: "หลักปลดหนี้", body: "หนี้ ชำระ รายจ่าย วางแผน ออม" }),
  leaf({ id: "work", branch: "work", title: "เริ่มใหม่หลังตกงาน", body: "ตกงาน ทักษะ โอกาส เริ่มใหม่" }),
  leaf({ id: "tao", branch: "dharma", lens: "tao", title: "น้ำไหลตามทาง", body: "เต๋า ธรรมชาติ ปล่อยวาง สมดุล" }),
  leaf({ id: "buddha", branch: "dharma", lens: "buddha", title: "อยู่กับปัจจุบัน", body: "สติ เมตตา ให้อภัย ทุกข์ ปัจจุบัน" }),
  leaf({ id: "self", branch: "self", lens: "mindset", title: "ลงมือทีละนิด", body: "ความคิด ลงมือ เปลี่ยน เริ่ม ล้มเหลว บทเรียน" }),
  leaf({ id: "guilt", branch: "dharma", lens: "buddha", use: "know", title: "กรรมเก่ากับความอกหัก", body: "อกหัก กรรมเก่า ทุกข์ ปล่อยวาง สติ" }),
  leaf({ id: "festival", branch: "dharma", lens: "buddha", use: "know", title: "ตรุษจีนกับโคมแดง", body: "ตรุษจีน โคมแดง ประเพณี ตรุษจีน" }),
  leaf({ id: "01_จิตแพทย์/รู้จักตัวตน/MBTI_16.md", branch: "mind", lens: "mindset", use: "know", tier: "general", title: "MBTI 16 แบบ", body: "mbti infp ฟังคุณค่า ย่อยเป็นก้าวเล็ก estj ชอบแผนชัด" }),
  leaf({ id: "page", branch: "self", use: "know", tier: "reference", title: "ปรัชญาสโตอิก", body: "สโตอิก ปรัชญา สโตอิก" }),
];
const index = buildTreeIndex(LEAVES);

function triage(over: Partial<Parameters<typeof normalizeTriageDraft>[0]> = {}, born = false): OpenWebUiTriageResult {
  return normalizeTriageDraft({
    topicId: "chit_chat", requiresBaziConsult: false, timeframe: "none", confidence: 0.9,
    birthDate: born ? "1990-01-02" : null, birthTime: born ? "08:00" : null,
    gender: born ? "หญิง" : null, province: born ? "กรุงเทพมหานคร" : null,
    lifeBranch: null, needsCounsel: false, lifeKeywords: [], ...over,
  });
}

describe("คำถามเลือกกิ่งเอง", () => {
  test.each([
    ["แฟนบอกเลิก ทำใจไม่ได้เลย", "love"],
    ["เป็นหนี้เยอะมาก ไม่รู้จะทำยังไงดี", "money"],
    ["โดนไล่ออกจากงาน กลัวไปหมด", "work"],
    ["เครียดจนนอนไม่หลับ", "mind"],
    ["ลูกดื้อมาก รับมือยังไงดี", "love"],
    ["แม่ป่วยหนัก เสียใจมาก", "health"],
  ])("%s → %s", (message, branch) => {
    expect(wantsLifeCounsel(message)).toBe(true);
    expect(branchesFromText(message)).toContain(branch);
  });

  test.each(["สวัสดีค่ะ", "วันนี้ใส่เสื้อสีอะไรดี", "การเงินเดือนหน้าเป็นยังไง", "เนื้อคู่จะเจอเมื่อไหร่", "ลูกค้าจะเยอะไหม"])(
    "คำถามดวง/ทักทาย ไม่เข้าโหมดปลอบใจ: %s",
    (message) => {
      expect(wantsLifeCounsel(message)).toBe(false);
      expect(pickFromTree(index, message, { counsel: false })).toBeNull();
    },
  );

  test("ให้คำปรึกษา = เนื้อเรื่องนั้น + เต๋า + พุทธ + mindset และไม่หยิบใบ 'กรรมเก่า' มาโทษคนถาม", () => {
    const pick = pickFromTree(index, "แฟนบอกเลิก ทำใจไม่ได้เลย", { counsel: true })!;
    const ids = pick.hits.map((h) => h.chunk.leaf.id);
    expect(ids[0]).toBe("love");
    expect(ids).toEqual(expect.arrayContaining(["tao", "buddha", "self"]));
    expect(ids).not.toContain("guilt");
    expect(formatTreePick(pick)).toContain("[มุมเต๋า]");
  });

  test("กิ่งและคำหลักคิดจาก triage พาไปถูกใบแม้ประโยคไม่มีคำตรงตัว", () => {
    const pick = pickFromTree(index, "ตื่นมาก็ไม่อยากลุก", { counsel: true, branch: "money", keywords: ["หนี้", "วางแผน"] })!;
    expect(pick.branches).toEqual(["money"]);
    expect(pick.hits[0].chunk.leaf.id).toBe("money");
  });

  test("ถามความรู้ตรง ๆ ได้ใบของซินแสเท่านั้น ไม่เอาใบจากเพจไปอ้างว่าเป็นของซินแส", () => {
    const small = buildTreeIndex([...LEAVES, ...Array.from({ length: 60 }, (_, i) => leaf({ id: `x${i}`, branch: "self", title: `เรื่องอื่น ${i}`, body: "กาแฟ แก้ว โต๊ะ" }))]);
    expect(pickFromTree(small, "ตรุษจีนคืออะไร", { counsel: false })?.hits[0].chunk.leaf.id).toBe("festival");
    expect(pickFromTree(small, "สโตอิกคืออะไร", { counsel: false })).toBeNull();
  });
});

describe("MBTI", () => {
  const hasMbti = (pick: ReturnType<typeof pickFromTree>) => Boolean(pick?.hits.some((h) => h.chunk.leaf.id.includes("MBTI_")));
  test.each(["MBTI คืออะไร", "หนูเป็น INFP เหมาะกับงานแบบไหน", "แฟนเป็นestj คุยยังไงดี"])("พูดถึง MBTI → แนบความรู้พร้อมข้อห้ามตัดสินคน: %s", (message) => {
    const pick = pickFromTree(index, message, { counsel: false })!;
    expect(pick.mode).toBe("know");
    expect(hasMbti(pick)).toBe(true);
    expect(formatTreePick(pick)).toContain("ไม่ใช่วิชาของซินแส");
  });
  test("ทุกข์ใจและบอก MBTI มาด้วย → ยังปลอบใจก่อน แล้วค่อยแนบบุคลิกหนึ่งท่อน", () => {
    const pick = pickFromTree(index, "แฟนบอกเลิก หนูเป็น INFP ทำใจไม่ได้", { counsel: true })!;
    expect(pick.hits[0].chunk.leaf.id).toBe("love");
    expect(hasMbti(pick)).toBe(true);
  });
  test("ไม่ได้พูดถึง MBTI → ไม่หยิบมา", () => {
    const pick = pickFromTree(index, "แฟนบอกเลิก ทำใจไม่ได้เลย", { counsel: true })!;
    expect(hasMbti(pick)).toBe(false);
    expect(formatTreePick(pick)).not.toContain("MBTI");
  });
});

describe("อ่านไฟล์ต้นไม้", () => {
  const body = "เนื้อหาหลักของใบนี้ ".repeat(12);
  test("ตัดบรรทัดกำกับ ลิงก์ เครดิต และหัวข้อที่ไม่ใช้", () => {
    const raw = `# ชื่อใบ\n\n> กิ่ง: 09 › วิธีคิด\n> วันที่: 2569-12-21\n\n## หัวข้อ (โพสต์ 2 ธ.ค., Cr. Someone)  〔ชุด 2 · a.md〕\n${body}\nhttps://example.com\n\n## มุทรา 12 แบบ\nท่ามือ\n\n## ต่อ\nจบ\n\n---\nดูเพิ่ม: [x](y.md)`;
    const parsed = parseLeaf("09_พัฒนาตัวเอง/วิธีคิด/ชื่อใบ.md", raw, "owner")!;
    expect(parsed).toMatchObject({ branch: "self", title: "ชื่อใบ", lens: "mindset", use: "counsel", tier: "owner" });
    expect(parsed.body).toContain("## ต่อ");
    expect(parsed.body).not.toMatch(/Cr\.|〔|example\.com|ดูเพิ่ม|กิ่ง:|มุทรา|ท่ามือ/);
    expect(cleanBody("โชค 3 ชั้น ฟ้า ดิน คน\nอื่น")).toBe("อื่น");
  });

  test("ใบที่ซินแสบอกว่าไม่ใช่วิชาของตน → ความรู้รอบตัว ใช้เมื่อถามเท่านั้น และตัดเลขอ้างอิง/แหล่งที่มา", () => {
    const raw = `# MBTI: x\n\n> ค้นจากเว็บ ไม่ใช่วิชาหรือคำสอนของเจ้าของ\n\n## ใช้จริง [ความเห็น Claude] [3]\n${body} (Claude แต่ง) [12]\n\n## แหล่งที่มา\n1. Someone 1989`;
    const parsed = parseLeaf("01_จิตแพทย์/รู้จักตัวตน/MBTI_x.md", raw, "owner")!;
    expect(parsed).toMatchObject({ tier: "general", use: "know" });
    expect(parsed.body).toContain("## ใช้จริง");
    expect(parsed.body).not.toMatch(/Claude|\[\d+\]|แหล่งที่มา|Someone/);
  });

  test("ใบยาวที่แบ่งด้วยเลขข้อ → เลขข้อเป็นหัวข้อ, ใบสั้นคงเดิม", () => {
    const item = (n: number) => `${n}. ข้อคิดที่ ${n}\n${body.repeat(3)}`;
    const long = parseLeaf("09_พัฒนาตัวเอง/วินัย/ยาว.md", `# ยาว\n${Array.from({ length: 12 }, (_, i) => item(i + 1)).join("\n")}`, "owner")!;
    expect(long.body).toContain("## ข้อคิดที่ 2");
    const short = parseLeaf("09_พัฒนาตัวเอง/วินัย/สั้น.md", `# สั้น\n1. ข้อแรก\n${body}`, "owner")!;
    expect(short.body).toContain("1. ข้อแรก");
  });

  test.each([
    ["ตำราผูกดวง", "02_ซินแส_MUMATE/12เชี่ยงแซ/ตารางเชี่ยงแซ.md"],
    ["วิธีอ่านดวงจร", "02_ซินแส_MUMATE/ดวงชะตา/อ่านดวงจร_รากแก้วของดวง.md"],
    ["คาถา", "04_ศาสนา/พุทธศาสนา/คำอธิษฐานและบทสวด/คาถาเงินล้าน.md"],
    ["ลงทุน", "08_การเงิน/ความรู้รอบตัว_อ่านผ่านๆ/M3_ลงทุน_หุ้น.md"],
    ["สารบัญ", "09_พัฒนาตัวเอง/README.md"],
  ])("ไม่นำเข้า %s", (_label, path) => {
    expect(parseLeaf(path, `# x\n${body}`, "owner")).toBeNull();
  });
});

describe("เส้นทางในแชท", () => {
  test("ทุกข์ใจ + รู้วันเกิด → ขึ้นดวงหัวข้อที่ตรงเรื่อง", () => {
    const t = triage({ topicId: "card_reading", lifeBranch: "love", needsCounsel: true }, true);
    expect(isLifeCounsel("เขาไปแล้ว", t)).toBe(true);
    routeForCounsel("แฟนบอกเลิก ทำใจไม่ได้", t, { keepCards: false });
    expect(t).toMatchObject({ topicId: "love_partner", requiresBaziConsult: true, classification: { intent: "love", requiresBaziConsult: true } });
  });

  test("ทุกข์ใจ + ยังไม่รู้วันเกิด → ปลอบใจก่อน ไม่ทวงวันเกิด", () => {
    const t = triage({ topicId: "career_potential", requiresBaziConsult: true });
    routeForCounsel("โดนไล่ออก เครียดมาก", t, { keepCards: false });
    expect(t.classification.requiresBaziConsult).toBe(false);
  });

  test("ผู้ใช้ขอไพ่เอง → ไม่ดึงออกจากไพ่", () => {
    const t = triage({ topicId: "card_reading" }, true);
    routeForCounsel("ท้อมาก ขอเปิดไพ่หน่อย", t, { keepCards: true });
    expect(t.topicId).toBe("card_reading");
  });

  test("triage ส่งค่ากิ่งแปลก/ไม่ส่งมา → แชทยังทำงาน", () => {
    expect(triage().life).toBeUndefined();
    expect(triage({ lifeBranch: "mind", needsCounsel: true, lifeKeywords: [" สติ ", ""] }).life).toEqual({ branch: "mind", counsel: true, keywords: ["สติ"] });
  });

  test("โหลดต้นไม้ไม่ได้ → ไม่มีใบแนบ แต่ไม่ล้ม", async () => {
    invalidateKnowledgeTree();
    const empty = () => getKnowledgeTreeIndex(async () => { throw new Error("db down"); });
    await expect(resolveLifeKnowledge("ท้อมาก", triage(), true, empty)).resolves.toEqual({ counsel: null, knowledge: null });
    invalidateKnowledgeTree();
  });
});

describe("คำสั่งที่ส่งให้โมเดล", () => {
  const prompt = (content: string, executionContext: Record<string, unknown>) => {
    const message = { role: "user" as const, content };
    return buildOpenWebUiGeminiPromptPayload({
      normalizedMessages: [message], triageMessages: [message], latestUserMessage: message,
      executionContext: executionContext as never,
    }).userPrompt;
  };
  const chart = {
    intentClassification: { intent: "love", requiresBaziConsult: true, confidence: 0.9 }, topicId: "love_partner",
    baziConsult: { rawInput: { birthDate: "1990-01-02", birthTime: "08:00", gender: "หญิง", province: "กรุงเทพมหานคร" }, truthPacket: "ผลอ่าน" },
  };

  test("โหมดให้คำปรึกษาแทนกฎ 'ไม่ปลอบใจ' และไม่โดนปัดเป็น off-topic", () => {
    const withTree = prompt("ท้อมาก", { ...chart, lifeCounsel: "[มุมเต๋า] น้ำไหล" });
    expect(withTree).toContain("โหมดให้คำปรึกษา");
    expect(withTree).toContain("[มุมเต๋า] น้ำไหล");
    expect(withTree).not.toContain("ไม่ปลอบใจลอยๆ");
    expect(prompt("ดวงความรักเป็นไง", chart)).toContain("ไม่ปลอบใจลอยๆ");
    expect(prompt("ท้อมาก", { intentClassification: { intent: "chit_chat", requiresBaziConsult: false, confidence: 0.9 }, topicId: "off_topic", lifeCounsel: "x" }))
      .not.toContain("off_topic_refusal");
  });

  test("ถูกทำร้าย → บล็อกความปลอดภัย ไม่สอนให้ทน ไม่แนบต้นไม้", () => {
    const text = prompt("สามีตบตีเวลาเมา หนูต้องทนไหม", { intentClassification: { intent: "chit_chat", requiresBaziConsult: false, confidence: 1 }, topicId: "chit_chat", lifeCounsel: "[มุมพุทธ] คู่เวร" });
    expect(text).toContain("1300");
    expect(text).toContain("191");
    expect(text).not.toContain("[มุมพุทธ]");
    expect(isAbuseMessage("เพื่อนทำร้ายจิตใจ")).toBe(false);
  });

  test("คำลงท้ายซ้ำของโมเดล เหลือคำเดียว", async () => {
    const message = { role: "user" as const, content: "สวัสดี" };
    const reply = await generateGeminiAssistantReply(
      { normalizedMessages: [message], triageMessages: [message], latestUserMessage: message },
      { env: { GEMINI_API_KEY: "gemini_test_demo" }, generateContent: async () => ({ text: "สู้ ๆ นะครับนะครับ ไปได้ครับนะครับ ค่ะ" }) },
    );
    expect(reply.text).toBe("สู้ ๆ นะครับ ไปได้ครับ ค่ะ");
  });

  test("ภาวะเปราะบาง → เหลือบล็อกสายด่วน ไม่แนบต้นไม้", () => {
    const text = prompt("อยากตาย ไม่อยากอยู่แล้ว", { ...chart, lifeCounsel: "[มุมพุทธ] กรรม" });
    expect(text).toContain("1323");
    expect(text).not.toContain("โหมดให้คำปรึกษา");
  });
});

describe("Planner กับโหมดให้คำปรึกษา", () => {
  const now = new Date("2026-12-29T06:41:00Z");
  test.each(["เดือนหน้าการเงินทำยังไงดี", "ปีหน้าเรื่องงานควรทำอย่างไรดี"])("ถามแผนของช่วงเวลา → Planner ตอบ: %s", (message) => {
    expect(wantsLifeCounsel(message)).toBe(true);
    expect(isLifeCounsel(message, triage({}, true), now)).toBe(false);
  });
  test("ทุกข์ใจอยู่ → ปลอบใจก่อน แม้พูดถึงปีหน้า", () => {
    expect(isLifeCounsel("โดนไล่ออก กลัวไปหมด ปีหน้าจะทำยังไงดี", triage({}, true), now)).toBe(true);
  });
});
