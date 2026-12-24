/**
 * เนื้อหาตั้งต้นของ Your Life Code ที่มากับโค้ด — ใช้ได้ทันทีโดยไม่ต้อง seed ฐานข้อมูล
 * ซินแสแก้ในหน้า NewData ได้ตามปกติ: แถวในตาราง bazi_newdata ชนะค่าตั้งต้นเสมอ ลบแถวแล้วกลับเป็นค่าตั้งต้น
 */
import stories from "@/lib/bazi/ylc/content/ylc-element-stories.json";
import texts from "@/lib/bazi/ylc/content/ylc-texts.json";
import { YLC_INTROS } from "@/lib/bazi/ylc/sections";
import wealth from "@/lib/bazi/ylc/content/ylc-wealth.json";
import type { NewdataMap } from "@/lib/bazi/newdata-repository";

export const YLC_DEFAULTS: NewdataMap = {
  ...texts,
  ylc_element_story: stories,
  ylc_wealth_intro: { ทุกคน: { text: wealth.wealth.intro31 } },
  ...Object.fromEntries(Object.entries(YLC_INTROS).map(([id, text]) => [`ylc_${id}_intro`, { ทุกคน: { text } }])),
};

export function withYlcDefaults(map: NewdataMap): NewdataMap {
  const merged: NewdataMap = { ...map };
  for (const [group, items] of Object.entries(YLC_DEFAULTS)) merged[group] = { ...items, ...map[group] };
  return merged;
}
