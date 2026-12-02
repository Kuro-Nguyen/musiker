"use client";

import * as React from "react";
import Image from "next/image";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Disc3,
  ExternalLink,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { calculateTimeScore } from "@/store/useChallengeStore";
import { usePreferenceStore } from "@/store/usePreferenceStore";
import { useSavedCrateStore } from "@/store/useSavedCrateStore";
import type {
  ChallengeQuestion,
  ChallengeRoundResult,
  OptionLetter,
} from "@/types/challenge";
import type { MusicResultItem } from "@/types/music";

const TOTAL_ROUND_SECONDS = 30;

export function buildSaveableTrackItem(
  question: ChallengeQuestion
): MusicResultItem {
  return {
    id: question.track.id,
    type: "track",
    title: question.track.title,
    subtitle: question.track.artistName,
    coverUrl: question.track.coverUrl,
    releaseYear: question.releaseYear,
    genre: question.genre,
    popularityScore: 85,
    discoveryReason: "Khám phá từ Thử thách đoán nhạc",
    featuredTrack: question.track,
    externalUrl: question.externalUrl || "https://music.apple.com",
  };
}

interface ChallengeArenaProps {
  questions: ChallengeQuestion[];
  modeLabel: string;
  audio: HTMLAudioElement | null;
  onComplete: (results: ChallengeRoundResult[]) => void;
  onExit: () => void;
}

export function ChallengeArena({
  questions,
  modeLabel,
  audio,
  onComplete,
  onExit,
}: ChallengeArenaProps) {
  const { user, isAuthModalOpen } = useAuthStore();
  const { isQuizOpen, isCrateOpen } = usePreferenceStore();
  const { savedItems, requestToggleSaveItem } = useSavedCrateStore();

  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [results, setResults] = React.useState<ChallengeRoundResult[]>([]);
  const [selection, setSelection] = React.useState<ChallengeRoundResult | null>(
    null
  );
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [isPlayingSnippet, setIsPlayingSnippet] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(true);
  const [needsTapToPlay, setNeedsTapToPlay] = React.useState(false);
  const [audioLoadError, setAudioLoadError] = React.useState<string | null>(
    null
  );
  const [isMuted, setIsMuted] = React.useState(false);
  const [confirmExit, setConfirmExit] = React.useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = React.useState("");

  const currentQuestion = questions[currentIdx];
  const isRevealed = selection !== null;

  const elapsedRef = React.useRef(0);
  const hasStartedAudioRef = React.useRef(false);
  const isBufferingRef = React.useRef(true);
  const selectionRef = React.useRef<ChallengeRoundResult | null>(null);
  const activeUrlRef = React.useRef<string>("");

  selectionRef.current = selection;

  const totalScore = React.useMemo(
    () =>
      results.reduce((acc, r) => acc + r.points, 0) +
      (selection && !results.some((r) => r.questionIndex === selection.questionIndex)
        ? selection.points
        : 0),
    [results, selection]
  );

  const isSaved = Boolean(
    user &&
      currentQuestion &&
      savedItems.some((item) => item.id === currentQuestion.track.id)
  );

  const lockRoundResult = React.useCallback(
    (chosenLetter: OptionLetter | null) => {
      if (!currentQuestion || selectionRef.current !== null) return;

      const finalElapsed = Number(
        Math.min(TOTAL_ROUND_SECONDS, elapsedRef.current).toFixed(2)
      );
      const isCorrect =
        chosenLetter !== null && chosenLetter === currentQuestion.correctLetter;
      const earned = isCorrect ? calculateTimeScore(finalElapsed) : 0;

      const roundResult: ChallengeRoundResult = {
        questionIndex: currentQuestion.index,
        selectedLetter: chosenLetter,
        correctLetter: currentQuestion.correctLetter,
        isCorrect,
        elapsedSeconds: finalElapsed,
        points: earned,
        question: currentQuestion,
      };

      selectionRef.current = roundResult;
      setSelection(roundResult);

      const correctOption = currentQuestion.options.find(
        (opt) => opt.letter === currentQuestion.correctLetter
      );
      const songText = correctOption
        ? `${correctOption.title} — ${correctOption.artistName}`
        : currentQuestion.track.title;

      if (chosenLetter === null) {
        setStatusAnnouncement(`Hết giờ! Đáp án đúng là ${songText}. +0 điểm.`);
      } else if (isCorrect) {
        setStatusAnnouncement(
          `Chính xác! ${songText}. Bạn đạt ${earned} điểm.`
        );
      } else {
        setStatusAnnouncement(
          `Chưa chính xác. Đáp án đúng là ${songText}. +0 điểm.`
        );
      }
    },
    [currentQuestion]
  );

  // Sync mute state cleanly
  React.useEffect(() => {
    if (!audio) return;
    audio.muted = isMuted;
  }, [audio, isMuted]);

  // Reset confirm exit timeout
  React.useEffect(() => {
    if (!confirmExit) return;
    const timer = window.setTimeout(() => setConfirmExit(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmExit]);

  // Load and play audio for current question
  React.useEffect(() => {
    if (!audio || !currentQuestion) return;

    let cancelled = false;
    elapsedRef.current = 0;
    hasStartedAudioRef.current = false;
    isBufferingRef.current = true;
    selectionRef.current = null;
    activeUrlRef.current = currentQuestion.track.previewUrl ?? "";

    setElapsedSeconds(0);
    setSelection(null);
    setIsPlayingSnippet(false);
    setIsBuffering(true);
    setNeedsTapToPlay(false);
    setAudioLoadError(null);
    setStatusAnnouncement("");

    const handlePlaying = () => {
      if (cancelled) return;
      hasStartedAudioRef.current = true;
      isBufferingRef.current = false;
      setIsPlayingSnippet(true);
      setIsBuffering(false);
      setNeedsTapToPlay(false);
      setAudioLoadError(null);
    };

    const handleWaiting = () => {
      if (cancelled) return;
      isBufferingRef.current = true;
      setIsBuffering(true);
    };

    const handlePause = () => {
      if (cancelled) return;
      setIsPlayingSnippet(false);
    };

    const handleEnded = () => {
      if (cancelled) return;
      setIsPlayingSnippet(false);
      // Natural preview clips can be ~29.7s; avoid halting slightly short of 30s
      isBufferingRef.current = false;
      if (elapsedRef.current >= 29.2 && selectionRef.current === null) {
        elapsedRef.current = TOTAL_ROUND_SECONDS;
        setElapsedSeconds(TOTAL_ROUND_SECONDS);
        lockRoundResult(null);
      }
    };

    const handleError = async () => {
      if (cancelled || selectionRef.current !== null) return;
      try {
        const params = new URLSearchParams({
          artist: currentQuestion.track.artistName,
          title: currentQuestion.track.title,
        });
        const res = await fetch(
          `/api/music/preview-fallback?${params.toString()}`
        );
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as { previewUrl?: string | null };
          if (
            data.previewUrl &&
            data.previewUrl !== activeUrlRef.current &&
            audio
          ) {
            activeUrlRef.current = data.previewUrl;
            audio.src = data.previewUrl;
            await audio.play().catch(() => {
              setNeedsTapToPlay(true);
            });
            return;
          }
        }
      } catch {
        // Ignore fallback fetch errors
      }
      isBufferingRef.current = true;
      setIsBuffering(false);
      setIsPlayingSnippet(false);
      setAudioLoadError(
        "Không thể tải đoạn nhạc này. Bạn có thể bấm thử lại hoặc đoán trực tiếp."
      );
    };

    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    if (activeUrlRef.current) {
      audio.pause();
      audio.src = activeUrlRef.current;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        if (!cancelled) {
          setIsBuffering(false);
          setNeedsTapToPlay(true);
        }
      });
    } else {
      setIsBuffering(false);
      setAudioLoadError("Bài hát này thiếu link nghe thử.");
    }

    return () => {
      cancelled = true;
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [audio, currentQuestion, lockRoundResult]);

  // Real-time scoring timer loop: ticks strictly while music has started & not buffering
  React.useEffect(() => {
    if (isRevealed) return;

    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSyncTs = lastTs;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (
        hasStartedAudioRef.current &&
        !isBufferingRef.current &&
        selectionRef.current === null
      ) {
        const nextElapsed = Math.min(
          TOTAL_ROUND_SECONDS,
          elapsedRef.current + Math.max(0, Math.min(dt, 0.25))
        );
        elapsedRef.current = nextElapsed;

        if (nextElapsed >= TOTAL_ROUND_SECONDS) {
          setElapsedSeconds(TOTAL_ROUND_SECONDS);
          lockRoundResult(null);
          return;
        }

        // Throttle UI state updates to ~20fps so score/bar stay smooth without overloading mobile CPUs
        if (now - lastUiSyncTs >= 50) {
          lastUiSyncTs = now;
          setElapsedSeconds(nextElapsed);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentIdx, isRevealed, lockRoundResult]);

  const handleReplaySnippet = () => {
    if (!audio || !activeUrlRef.current) return;
    setAudioLoadError(null);
    setNeedsTapToPlay(false);
    audio.src = activeUrlRef.current;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      setNeedsTapToPlay(true);
    });
  };

  const handleAdvance = React.useCallback(() => {
    if (!selection) return;
    const updatedResults = [...results, selection];
    if (audio) {
      audio.pause();
    }
    if (currentIdx + 1 >= questions.length) {
      onComplete(updatedResults);
    } else {
      setResults(updatedResults);
      setCurrentIdx((prev) => prev + 1);
    }
  }, [selection, results, audio, currentIdx, questions.length, onComplete]);

  // Keyboard shortcuts: 1-4 / A-D to answer; Enter outside buttons/links to advance after reveal
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isQuizOpen || isCrateOpen || isAuthModalOpen) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (
        target &&
        (tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!isRevealed) {
        const keyMap: Record<string, OptionLetter> = {
          "1": "A",
          a: "A",
          A: "A",
          "2": "B",
          b: "B",
          B: "B",
          "3": "C",
          c: "C",
          C: "C",
          "4": "D",
          d: "D",
          D: "D",
        };
        const mapped = keyMap[event.key];
        if (mapped) {
          event.preventDefault();
          lockRoundResult(mapped);
        }
        return;
      }

      if (tag === "BUTTON" || tag === "A") {
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        handleAdvance();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isQuizOpen,
    isCrateOpen,
    isAuthModalOpen,
    isRevealed,
    lockRoundResult,
    handleAdvance,
  ]);

  if (!currentQuestion) return null;

  const remainingSeconds = Math.max(0, TOTAL_ROUND_SECONDS - elapsedSeconds);
  const remainingRatio = remainingSeconds / TOTAL_ROUND_SECONDS;
  const liveAvailablePoints = isRevealed
    ? selection.points
    : calculateTimeScore(elapsedSeconds);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Screen reader status for round outcome only */}
      <div aria-live="polite" className="sr-only">
        {statusAnnouncement}
      </div>

      {/* Match Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded-lg bg-[#FF5500] px-2.5 py-1 font-mono text-xs font-bold text-white">
            CÂU {String(currentIdx + 1).padStart(2, "0")} /{" "}
            {String(questions.length).padStart(2, "0")}
          </span>
          <span className="truncate font-mono text-[11px] font-medium text-[var(--text-secondary)]">
            {modeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 font-mono text-xs">
            <span className="text-[var(--text-secondary)]">ĐIỂM: </span>
            <span className="font-bold text-[#FF5500]">
              {totalScore.toLocaleString("vi-VN")}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            aria-label={isMuted ? "Bật âm thanh" : "Tắt tiếng"}
            className="touch-target inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-[#FF5500]" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!confirmExit) {
                setConfirmExit(true);
              } else {
                if (audio) audio.pause();
                onExit();
              }
            }}
            className={cn(
              "touch-target inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer",
              confirmExit
                ? "border-red-500 bg-red-500 text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{confirmExit ? "Chắc chắn thoát?" : "Thoát"}</span>
          </button>
        </div>
      </div>

      {/* Dynamic round step Progress Strip */}
      <div
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, questions.length)}, minmax(0, 1fr))`,
        }}
        aria-hidden="true"
      >
        {questions.map((q, idx) => {
          const pastResult = results.find((r) => r.questionIndex === idx);
          const isCurrent = idx === currentIdx;
          const activeResult = isCurrent ? selection : pastResult;
          return (
            <div
              key={q.index}
              className={cn(
                "h-1.5 rounded-full transition-colors",
                activeResult
                  ? activeResult.isCorrect
                    ? "bg-emerald-500"
                    : "bg-red-500"
                  : isCurrent
                    ? "bg-[#FF5500]"
                    : "bg-[var(--border-subtle)]"
              )}
            />
          );
        })}
      </div>

      {/* Center Stage: Mystery Audio & Timer -> Answer Reveal */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          {/* Vinyl Disc OR Revealed Cover */}
          <div className="flex items-center gap-4">
            {!isRevealed ? (
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[#141417] shadow-inner sm:h-28 sm:w-28">
                <Disc3
                  className={cn(
                    "h-16 w-16 text-[#FF5500]",
                    isPlayingSnippet && "muziker-vinyl-spin"
                  )}
                />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                  30S
                </span>
              </div>
            ) : (
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] sm:h-28 sm:w-28">
                {currentQuestion.track.coverUrl ? (
                  <Image
                    src={currentQuestion.track.coverUrl}
                    alt={`Bìa bài hát ${currentQuestion.track.title}`}
                    fill
                    sizes="112px"
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Disc3 className="h-10 w-10 text-[#FF5500]" />
                  </div>
                )}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              {!isRevealed ? (
                <>
                  <h1 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
                    Đang phát giai điệu bí mật...
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {needsTapToPlay
                      ? "Trình duyệt cần bạn chạm để phát đoạn nhạc 30s."
                      : isBuffering
                        ? "Đang tải đoạn nghe thử (đồng hồ tạm dừng chờ nhạc phát)..."
                        : "Chọn nhanh 1 trong 4 đáp án A, B, C, D bên dưới."}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {needsTapToPlay ? (
                      <button
                        type="button"
                        onClick={handleReplaySnippet}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5500] px-3 text-xs font-bold text-white cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Chạm để phát nhạc</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleReplaySnippet}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#FF5500] cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Nghe lại từ đầu</span>
                      </button>
                    )}
                    {isBuffering && !needsTapToPlay && (
                      <Loader2 className="h-4 w-4 animate-spin text-[#FF5500]" />
                    )}
                  </div>
                  {audioLoadError && (
                    <p className="text-[11px] font-medium text-red-500">
                      {audioLoadError}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold",
                      selection.isCorrect
                        ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-500"
                        : "border-red-500/40 bg-red-500/12 text-red-500"
                    )}
                  >
                    {selection.isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {selection.isCorrect
                        ? `CHÍNH XÁC • +${selection.points} ĐIỂM`
                        : selection.selectedLetter === null
                          ? "HẾT GIỜ • +0 ĐIỂM"
                          : "CHƯA ĐÚNG • +0 ĐIỂM"}
                    </span>
                  </div>
                  <h1 className="truncate text-base font-bold text-[var(--text-primary)] sm:text-lg">
                    {currentQuestion.track.title}
                  </h1>
                  <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                    {currentQuestion.track.artistName}
                    {currentQuestion.releaseYear
                      ? ` • ${currentQuestion.releaseYear}`
                      : ""}
                    {currentQuestion.genre ? ` • ${currentQuestion.genre}` : ""}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Live Points & Countdown */}
          <div className="flex shrink-0 items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 sm:flex-col sm:items-end sm:justify-center sm:text-right">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                {isRevealed ? "ĐIỂM CÂU NÀY" : "ĐIỂM THƯỞNG"}
              </p>
              <p
                className={cn(
                  "font-mono text-2xl font-bold tabular-nums",
                  isRevealed
                    ? selection.isCorrect
                      ? "text-emerald-500"
                      : "text-red-500"
                    : "text-[#FF5500]"
                )}
              >
                {isRevealed ? `+${selection.points}` : liveAvailablePoints}
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              {isRevealed
                ? `Đã trả lời ở ${selection.elapsedSeconds.toFixed(1)}s`
                : `Còn ${remainingSeconds.toFixed(1)}s`}
            </div>
          </div>
        </div>

        {/* Compositor-friendly 30s Decay Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className={cn(
                "h-full w-full origin-left rounded-full transition-colors",
                remainingSeconds <= 7 && !isRevealed
                  ? "bg-red-500"
                  : "bg-[#FF5500]"
              )}
              style={{
                transform: `scaleX(${isRevealed ? 0 : remainingRatio})`,
              }}
            />
          </div>
          <progress
            className="sr-only"
            max={TOTAL_ROUND_SECONDS}
            value={Math.round(remainingSeconds)}
            aria-label="Thời gian còn lại của câu hỏi"
          />
        </div>

        {/* 4 Choices Grid: A, B, C, D */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {currentQuestion.options.map((option) => {
            const isCorrectOpt =
              option.letter === currentQuestion.correctLetter;
            const isPickedOpt = selection?.selectedLetter === option.letter;

            let optionStateClass =
              "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[#FF5500] hover:bg-[#FF5500]/5";
            if (isRevealed) {
              if (isCorrectOpt) {
                optionStateClass =
                  "border-emerald-500 bg-emerald-500/12 text-[var(--text-primary)]";
              } else if (isPickedOpt) {
                optionStateClass =
                  "border-red-500 bg-red-500/12 text-[var(--text-primary)]";
              } else {
                optionStateClass =
                  "border-[var(--border-subtle)] bg-[var(--bg-primary)] opacity-55";
              }
            }

            return (
              <button
                key={option.letter}
                type="button"
                disabled={isRevealed}
                onClick={() => lockRoundResult(option.letter)}
                className={cn(
                  "flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors",
                  !isRevealed ? "cursor-pointer" : "cursor-default",
                  optionStateClass
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold",
                      isRevealed && isCorrectOpt
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : isRevealed && isPickedOpt
                          ? "border-red-500 bg-red-500 text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    )}
                  >
                    {option.letter}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                      {option.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-secondary)]">
                      {option.artistName}
                    </p>
                  </div>
                </div>

                {isRevealed && isCorrectOpt && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                )}
                {isRevealed && isPickedOpt && !isCorrectOpt && (
                  <XCircle className="h-5 w-5 shrink-0 text-red-500" />
                )}
              </button>
            );
          })}
        </div>

        {/* Post-answer Actions */}
        {isRevealed && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void requestToggleSaveItem(
                    buildSaveableTrackItem(currentQuestion)
                  )
                }
                className={cn(
                  "touch-target inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer",
                  isSaved
                    ? "border-[#FF5500] bg-[#FF5500]/10 text-[#FF5500]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[#FF5500]"
                )}
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{isSaved ? "Đã lưu trong Tủ" : "Lưu vào Tủ nhạc"}</span>
              </button>

              {currentQuestion.externalUrl && (
                <a
                  href={currentQuestion.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-target inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Nghe đầy đủ</span>
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={handleAdvance}
              className="touch-target inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#E64D00] cursor-pointer sm:flex-initial"
            >
              <span>
                {currentIdx + 1 >= questions.length
                  ? "Xem tổng kết ván đấu"
                  : "Câu tiếp theo"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
