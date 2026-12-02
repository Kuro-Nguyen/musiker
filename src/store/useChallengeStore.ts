"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  buildChallengeModeKey,
  type ChallengeConfig,
  type ChallengeHistoryEntry,
} from "@/types/challenge";

export { buildChallengeModeKey };
export type { ChallengeConfig };

const CHALLENGE_STORAGE_KEY = "muziker-challenge-v1";
const MAX_HISTORY_ENTRIES = 15;
const MAX_RECENT_TRACK_IDS = 120;

export function calculateTimeScore(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds >= 30) {
    return 0;
  }
  if (elapsedSeconds <= 1) {
    return 1000;
  }
  const ratio = (elapsedSeconds - 1) / 29;
  return Math.max(100, Math.round(1000 - 900 * ratio));
}

export interface ChallengeRankInfo {
  grade: "S" | "A" | "B" | "C";
  title: string;
  badgeClass: string;
}

export function getChallengeRank(
  totalScore: number,
  maxScore = 10000
): ChallengeRankInfo {
  const ratio = maxScore > 0 ? totalScore / maxScore : 0;
  if (ratio >= 0.85) {
    return {
      grade: "S",
      title: "Huyền thoại thẩm âm",
      badgeClass: "border-[#FF5500]/40 bg-[#FF5500]/12 text-[#FF5500]",
    };
  }
  if (ratio >= 0.65) {
    return {
      grade: "A",
      title: "Đôi tai vàng",
      badgeClass: "border-emerald-500/40 bg-emerald-500/12 text-emerald-500",
    };
  }
  if (ratio >= 0.45) {
    return {
      grade: "B",
      title: "Người sành nhạc",
      badgeClass: "border-sky-500/40 bg-sky-500/12 text-sky-500",
    };
  }
  return {
    grade: "C",
    title: "Người yêu nhạc",
    badgeClass:
      "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
  };
}

interface ChallengeStoreState {
  bestScoreOverall: number;
  bestByModeKey: Record<string, number>;
  recentHistory: ChallengeHistoryEntry[];
  recentSeenTrackIds: string[];
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  recordMatch: (
    entry: Omit<ChallengeHistoryEntry, "id" | "playedAt">,
    playedTrackIds: string[]
  ) => { isNewBestOverall: boolean; isNewBestMode: boolean };
  clearHistory: () => void;
}

export const useChallengeStore = create<ChallengeStoreState>()(
  persist(
    (set, get) => ({
      bestScoreOverall: 0,
      bestByModeKey: {},
      recentHistory: [],
      recentSeenTrackIds: [],
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      recordMatch: (entry, playedTrackIds) => {
        const state = get();
        const isNewBestOverall = entry.totalScore > state.bestScoreOverall;
        const prevModeBest = state.bestByModeKey[entry.modeKey] ?? 0;
        const isNewBestMode = entry.totalScore > prevModeBest;

        const nextEntry: ChallengeHistoryEntry = {
          ...entry,
          id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          playedAt: new Date().toISOString(),
        };

        const mergedSeen = [...state.recentSeenTrackIds];
        for (const id of playedTrackIds) {
          if (id && !mergedSeen.includes(id)) {
            mergedSeen.push(id);
          }
        }
        const trimmedSeen = mergedSeen.slice(-MAX_RECENT_TRACK_IDS);

        set({
          bestScoreOverall: isNewBestOverall
            ? entry.totalScore
            : state.bestScoreOverall,
          bestByModeKey: {
            ...state.bestByModeKey,
            [entry.modeKey]: isNewBestMode ? entry.totalScore : prevModeBest,
          },
          recentHistory: [nextEntry, ...state.recentHistory].slice(
            0,
            MAX_HISTORY_ENTRIES
          ),
          recentSeenTrackIds: trimmedSeen,
        });

        return { isNewBestOverall, isNewBestMode };
      },

      clearHistory: () =>
        set({
          bestScoreOverall: 0,
          bestByModeKey: {},
          recentHistory: [],
          recentSeenTrackIds: [],
        }),
    }),
    {
      name: CHALLENGE_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        bestScoreOverall: state.bestScoreOverall,
        bestByModeKey: state.bestByModeKey,
        recentHistory: state.recentHistory,
        recentSeenTrackIds: state.recentSeenTrackIds,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
