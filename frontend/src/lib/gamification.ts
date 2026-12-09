export interface KitchenProgress {
  xp: number;
  quests: {
    pickedDish: boolean;
    plannedWeek: boolean;
    finishedShopping: boolean;
  };
}

const STORAGE_KEY = "zaychin_kitchen_progress";

export const DEFAULT_PROGRESS: KitchenProgress = {
  xp: 20,
  quests: {
    pickedDish: false,
    plannedWeek: false,
    finishedShopping: false,
  },
};

export interface LevelInfo {
  level: number;
  titleEn: string;
  titleMm: string;
  nextXp: number;
  progressPct: number;
}

export function getLevelInfo(xp: number): LevelInfo {
  const levels = [
    { level: 1, min: 0, max: 100, titleEn: "Kitchen Helper", titleMm: "မီးဖိုချောင် အကူ" },
    { level: 2, min: 100, max: 250, titleEn: "Home Cook", titleMm: "အိမ်တွင်း စားဖိုမှူး" },
    { level: 3, min: 250, max: 500, titleEn: "Market Master", titleMm: "ဈေးဝယ် ကျွမ်းကျင်သူ" },
    { level: 4, min: 500, max: 1000, titleEn: "Myanmar Chef", titleMm: "မြန်မာ့ဟင်းချက် ဆရာ" },
  ];

  const current = levels.find((l) => xp < l.max) || levels[levels.length - 1];
  const span = Math.max(1, current.max - current.min);
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - current.min) / span) * 100)));

  return {
    level: current.level,
    titleEn: current.titleEn,
    titleMm: current.titleMm,
    nextXp: current.max,
    progressPct,
  };
}

export function loadKitchenProgress(): KitchenProgress {
  if (typeof window === "undefined") return DEFAULT_PROGRESS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw);
    return {
      xp: typeof parsed.xp === "number" ? parsed.xp : DEFAULT_PROGRESS.xp,
      quests: {
        pickedDish: !!parsed.quests?.pickedDish,
        plannedWeek: !!parsed.quests?.plannedWeek,
        finishedShopping: !!parsed.quests?.finishedShopping,
      },
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function completeKitchenQuest(
  quest: keyof KitchenProgress["quests"],
  xpReward: number
): KitchenProgress {
  const current = loadKitchenProgress();
  if (current.quests[quest]) return current;

  const updated: KitchenProgress = {
    xp: current.xp + xpReward,
    quests: {
      ...current.quests,
      [quest]: true,
    },
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("zaychin_progress_updated", { detail: updated }));
  }
  return updated;
}
