"use client";

import * as React from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { ChallengeArena } from "@/components/challenge/ChallengeArena";
import { ChallengeLobby } from "@/components/challenge/ChallengeLobby";
import { ChallengeSummary } from "@/components/challenge/ChallengeSummary";
import { SavedCrateDrawer } from "@/components/crate/SavedCrateDrawer";
import { Header } from "@/components/layout/Header";
import { MiniPlayer } from "@/components/layout/MiniPlayer";
import { TasteQuizModal } from "@/components/quiz/TasteQuizModal";
import { useChallengeStore } from "@/store/useChallengeStore";
import { usePlayerStore } from "@/store/usePlayerStore";
import { usePreferenceStore } from "@/store/usePreferenceStore";
import type {
  ChallengeConfig,
  ChallengeQuestion,
  ChallengeRoundResult,
  ChallengeStartResponse,
} from "@/types/challenge";
import type { MusicResultItem } from "@/types/music";

type ScreenState = "lobby" | "arena" | "summary";

export default function ChallengePage() {
  const { tasteProfile } = usePreferenceStore();
  const { recentSeenTrackIds, recordMatch } = useChallengeStore();
  const { currentTrack, playTrack, closePlayer } = usePlayerStore();

  const [screen, setScreen] = React.useState<ScreenState>("lobby");
  const [activeConfig, setActiveConfig] = React.useState<ChallengeConfig>({
    mode: "random",
    useTasteProfile: true,
  });
  const [activeModeKey, setActiveModeKey] = React.useState<string>("random");
  const [activeModeLabel, setActiveModeLabel] = React.useState<string>(
    "Thử thách Ngẫu nhiên"
  );
  const [questions, setQuestions] = React.useState<ChallengeQuestion[]>([]);
  const [roundResults, setRoundResults] = React.useState<
    ChallengeRoundResult[]
  >([]);
  const [newRecordFlags, setNewRecordFlags] = React.useState<{
    overall: boolean;
    mode: boolean;
  }>({ overall: false, mode: false });
  const [isStarting, setIsStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [matchKey, setMatchKey] = React.useState(0);

  const challengeAudioRef = React.useRef<HTMLAudioElement | null>(null);

  // Stop & clean up minigame audio on route leave/unmount
  React.useEffect(() => {
    return () => {
      if (challengeAudioRef.current) {
        challengeAudioRef.current.pause();
        challengeAudioRef.current.src = "";
      }
    };
  }, []);

  const ensureUnlockedAudio = (): HTMLAudioElement | null => {
    if (typeof window === "undefined") return null;
    if (!challengeAudioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      challengeAudioRef.current = el;
    }
    // Gesture unlock cleanly without reloading any stale previous track URL
    challengeAudioRef.current.pause();
    challengeAudioRef.current.removeAttribute("src");
    challengeAudioRef.current.load();
    return challengeAudioRef.current;
  };

  const handleStartChallenge = async (config: ChallengeConfig) => {
    setStartError(null);
    setActiveConfig(config);
    setIsStarting(true);

    // Silence discovery MiniPlayer cleanly so audio channels never collide
    closePlayer();
    ensureUnlockedAudio();

    try {
      const res = await fetch("/api/music/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          tasteProfile,
          recentTrackIds: recentSeenTrackIds,
        }),
      });

      const data = (await res.json()) as Partial<ChallengeStartResponse> & {
        error?: string;
      };

      if (!res.ok || !data.questions || data.questions.length === 0) {
        throw new Error(
          data.error ?? "Không thể tải bộ câu hỏi thử thách lúc này."
        );
      }

      setQuestions(data.questions);
      setActiveModeKey(data.modeKey ?? "random");
      setActiveModeLabel(data.modeLabel ?? "Thử thách Đoán nhạc");
      setRoundResults([]);
      setMatchKey((prev) => prev + 1);
      setScreen("arena");
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : "Không thể khởi tạo thử thách lúc này. Vui lòng thử lại."
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleMatchComplete = (results: ChallengeRoundResult[]) => {
    if (challengeAudioRef.current) {
      challengeAudioRef.current.pause();
    }

    const totalScore = results.reduce((sum, r) => sum + r.points, 0);
    const correctCount = results.filter((r) => r.isCorrect).length;
    const avgTimeSeconds =
      results.length > 0
        ? results.reduce((sum, r) => sum + r.elapsedSeconds, 0) / results.length
        : 0;
    const playedTrackIds = results.map((r) => r.question.track.id);

    const recordResult = recordMatch(
      {
        mode: activeConfig.mode,
        modeKey: activeModeKey,
        modeLabel: activeModeLabel,
        totalScore,
        questionCount: results.length,
        correctCount,
        avgTimeSeconds,
      },
      playedTrackIds
    );

    setNewRecordFlags({
      overall: recordResult.isNewBestOverall,
      mode: recordResult.isNewBestMode,
    });
    setRoundResults(results);
    setScreen("summary");
  };

  const handlePlayCrateItem = (item: MusicResultItem) => {
    if (screen === "arena") {
      challengeAudioRef.current?.pause();
    }
    void playTrack(item.featuredTrack, { contextItem: item });
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Header />

      <main
        className={`mx-auto max-w-5xl px-3 pt-5 sm:px-6 sm:pt-7 lg:px-8 ${
          screen !== "arena" && currentTrack ? "pb-36 sm:pb-28" : "pb-16"
        }`}
      >
        {screen === "lobby" && (
          <ChallengeLobby
            initialConfig={activeConfig}
            isStarting={isStarting}
            startError={startError}
            onStartChallenge={(config) => void handleStartChallenge(config)}
          />
        )}

        {screen === "arena" && (
          <ChallengeArena
            key={matchKey}
            questions={questions}
            modeLabel={activeModeLabel}
            audio={challengeAudioRef.current}
            onComplete={handleMatchComplete}
            onExit={() => {
              challengeAudioRef.current?.pause();
              setScreen("lobby");
            }}
          />
        )}

        {screen === "summary" && (
          <ChallengeSummary
            modeLabel={activeModeLabel}
            results={roundResults}
            isNewBestOverall={newRecordFlags.overall}
            isNewBestMode={newRecordFlags.mode}
            onPlayAgainSameConfig={() => void handleStartChallenge(activeConfig)}
            onChooseOtherMode={() => {
              setStartError(null);
              setScreen("lobby");
            }}
          />
        )}
      </main>

      <TasteQuizModal />
      <AuthModal />
      <SavedCrateDrawer onPlayItem={handlePlayCrateItem} />
      {screen !== "arena" && <MiniPlayer />}
    </div>
  );
}
