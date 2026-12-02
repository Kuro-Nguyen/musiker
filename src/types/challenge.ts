import type { TasteProfile, TrackItem } from "@/types/music";

export type ChallengeMode = "random" | "curated";
export type CuratedCategory = "artist" | "genre" | "year";
export type OptionLetter = "A" | "B" | "C" | "D";

export const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];

export interface ChallengeConfig {
  mode: ChallengeMode;
  useTasteProfile?: boolean;
  curatedCategory?: CuratedCategory;
  artist?: {
    id: string;
    name: string;
    pictureUrl?: string;
  };
  genre?: {
    id: number;
    name: string;
    labelVi: string;
  };
  yearFilter?: {
    kind: "decade" | "exact";
    value: string;
    label: string;
  };
}

export interface ChallengeOption {
  letter: OptionLetter;
  trackId: string;
  title: string;
  artistName: string;
  releaseYear?: string;
}

export interface ChallengeQuestion {
  index: number;
  track: TrackItem;
  releaseYear?: string;
  genre?: string;
  externalUrl: string;
  options: [ChallengeOption, ChallengeOption, ChallengeOption, ChallengeOption];
  correctLetter: OptionLetter;
}

export interface ChallengeRoundResult {
  questionIndex: number;
  selectedLetter: OptionLetter | null;
  correctLetter: OptionLetter;
  isCorrect: boolean;
  elapsedSeconds: number;
  points: number;
  question: ChallengeQuestion;
}

export interface ChallengeHistoryEntry {
  id: string;
  playedAt: string;
  mode: ChallengeMode;
  modeKey: string;
  modeLabel: string;
  totalScore: number;
  questionCount?: number;
  correctCount: number;
  avgTimeSeconds: number;
}

export interface ChallengeStartRequest {
  config: ChallengeConfig;
  tasteProfile?: TasteProfile;
  recentTrackIds?: string[];
}

export interface ChallengeStartResponse {
  questions: ChallengeQuestion[];
  modeKey: string;
  modeLabel: string;
  totalQuestions: number;
}

function normalizeModeKeyPart(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildChallengeModeKey(config: ChallengeConfig): string {
  if (config.mode === "random") {
    return "random";
  }
  if (config.curatedCategory === "artist" && config.artist?.name) {
    const artistId = config.artist.id?.trim();
    if (artistId && !artistId.startsWith("custom-")) {
      return `artist:${artistId}:${normalizeModeKeyPart(config.artist.name)}`;
    }
    return `artist:${normalizeModeKeyPart(config.artist.name)}`;
  }
  if (config.curatedCategory === "genre" && config.genre?.id) {
    return `genre:${config.genre.id}`;
  }
  if (config.curatedCategory === "year" && config.yearFilter?.value) {
    return `year:${config.yearFilter.value}`;
  }
  return "curated";
}
