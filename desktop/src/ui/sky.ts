// The time-of-day palette Home uses, shared so every tab sits under the same sky.
export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";
export interface Sky { t: TimeOfDay; top: string; mid: string; low: string; sun: string; sx: number; sy: number; sr: number; cloud: string; hills: [string, string, string, string]; stars: number; glass: string; text: string }

const SKIES: Record<TimeOfDay, Omit<Sky, "t">> = {
  morning: { top: "#3F4B60", mid: "#9C8790", low: "#D6A982", sun: "#F0C27A", sx: 0.67, sy: 0.49, sr: 46, cloud: "#E7CDBA", hills: ["#8E9B78", "#6F8558", "#56703F", "#435A33"], stars: 0, glass: "rgba(24,26,40,0.55)", text: "#F1E7D2" },
  afternoon: { top: "#7E9C98", mid: "#B4B48C", low: "#D2B884", sun: "#EBC45E", sx: 0.67, sy: 0.21, sr: 44, cloud: "#E9DFC4", hills: ["#A3AE76", "#86995A", "#688246", "#4F6A37"], stars: 0, glass: "rgba(30,34,22,0.62)", text: "#1E1A14" },
  evening: { top: "#3A3050", mid: "#7C4F5E", low: "#C9805A", sun: "#E2774A", sx: 0.64, sy: 0.51, sr: 52, cloud: "#B87A6E", hills: ["#7B7656", "#5D6643", "#475436", "#36432B"], stars: 0.35, glass: "rgba(32,20,32,0.5)", text: "#F1E7D2" },
  night: { top: "#141A28", mid: "#1F2A3A", low: "#2F3B45", sun: "#EDE3C6", sx: 0.67, sy: 0.13, sr: 30, cloud: "#3A4656", hills: ["#3A4636", "#2F3B2C", "#273224", "#1E281C"], stars: 1, glass: "rgba(10,14,24,0.5)", text: "#F1E7D2" },
};

export function timeOfDay(ms: number): TimeOfDay {
  const h = new Date(ms).getHours();
  return h >= 5 && h < 11 ? "morning" : h >= 11 && h < 17 ? "afternoon" : h >= 17 && h < 20 ? "evening" : "night";
}
export const skyAt = (ms: number): Sky => { const t = timeOfDay(ms); return { t, ...SKIES[t] }; };
