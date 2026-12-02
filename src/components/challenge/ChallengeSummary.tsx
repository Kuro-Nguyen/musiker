"use client";

import * as React from "react";
import Image from "next/image";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Disc3,
  ExternalLink,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  XCircle,
} from "lucide-react";
import { buildSaveableTrackItem } from "@/components/challenge/ChallengeArena";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { getChallengeRank } from "@/store/useChallengeStore";
import { useSavedCrateStore } from "@/store/useSavedCrateStore";
import type { ChallengeRoundResult } from "@/types/challenge";

interface ChallengeSummaryProps {
  modeLabel: string;
  results: ChallengeRoundResult[];
  isNewBestOverall: boolean;
  isNewBestMode: boolean;
  onPlayAgainSameConfig: () => void;
  onChooseOtherMode: () => void;
}

export function ChallengeSummary({
  modeLabel,
  results,
  isNewBestOverall,
  isNewBestMode,
  onPlayAgainSameConfig,
  onChooseOtherMode,
}: ChallengeSummaryProps) {
  const { user } = useAuthStore();
  const { savedItems, requestToggleSaveItem } = useSavedCrateStore();
  const [copied, setCopied] = React.useState(false);

  const totalScore = results.reduce((sum, r) => sum + r.points, 0);
  const maxScore = Math.max(1000, results.length * 1000);
  const correctCount = results.filter((r) => r.isCorrect).length;
  const avgTimeSeconds =
    results.length > 0
      ? results.reduce((sum, r) => sum + r.elapsedSeconds, 0) / results.length
      : 0;
  const rank = getChallengeRank(totalScore, maxScore);

  const savedIdSet = React.useMemo(
    () => new Set(user ? savedItems.map((i) => i.id) : []),
    [user, savedItems]
  );

  const handleCopySummary = async () => {
    const shareText = [
      `MUZIKER // THỬ THÁCH ĐOÁN NHẠC`,
      `Chế độ: ${modeLabel}`,
      `Tổng điểm: ${totalScore.toLocaleString("vi-VN")} / ${maxScore.toLocaleString("vi-VN")} (Hạng ${rank.grade} - ${rank.title})`,
      `Đúng: ${correctCount}/${results.length} câu • Phản xạ TB: ${avgTimeSeconds.toFixed(1)}s`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked in non-HTTPS context
    }
  };

  return (
    <div className="space-y-6">
      {/* Scoreboard Header Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                TỔNG KẾT VÁN ĐẤU • {modeLabel}
              </span>
              {(isNewBestOverall || isNewBestMode) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FF5500]/40 bg-[#FF5500]/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FF5500]">
                  <Trophy className="h-3 w-3" />
                  <span>
                    {isNewBestOverall ? "KỶ LỤC MỚI!" : "KỶ LỤC MỤC NÀY!"}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2.5">
              <h1 className="font-mono text-4xl font-bold tracking-tight text-[#FF5500] sm:text-5xl">
                {totalScore.toLocaleString("vi-VN")}
              </h1>
              <span className="font-mono text-sm text-[var(--text-secondary)]">
                / {maxScore.toLocaleString("vi-VN")} ĐIỂM
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
              <span>
                Độ chính xác:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {correctCount}/{results.length} câu
                </strong>
              </span>
              <span>
                Thời gian TB:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {avgTimeSeconds.toFixed(1)}s
                </strong>
              </span>
            </div>
          </div>

          <div
            className={cn(
              "flex shrink-0 flex-col items-center justify-center rounded-2xl border px-6 py-4 text-center",
              rank.badgeClass
            )}
          >
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
              XẾP HẠNG
            </span>
            <span className="mt-1 font-mono text-4xl font-bold leading-none">
              {rank.grade}
            </span>
            <span className="mt-1.5 text-xs font-semibold">{rank.title}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onPlayAgainSameConfig}
            className="touch-target inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#E64D00] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Chơi lại chủ đề này</span>
          </button>

          <button
            type="button"
            onClick={onChooseOtherMode}
            className="touch-target inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--text-secondary)] cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Đổi chế độ khác</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="touch-target inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[#FF5500] cursor-pointer"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>{copied ? "Đã chép thành tích" : "Sao chép thành tích"}</span>
          </button>
        </div>
      </section>

      {/* Round-by-Round Recap */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
          CHI TIẾT {results.length} BÀI HÁT TRONG VÁN
        </h2>

        <ul className="mt-4 space-y-2.5">
          {results.map((r) => {
            const track = r.question.track;
            const isSaved = savedIdSet.has(track.id);
            return (
              <li
                key={r.questionIndex}
                className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                    #{String(r.questionIndex + 1).padStart(2, "0")}
                  </span>

                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                    {track.coverUrl ? (
                      <Image
                        src={track.coverUrl}
                        alt=""
                        fill
                        sizes="48px"
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Disc3 className="h-5 w-5 text-[#FF5500]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                      {track.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-secondary)]">
                      {track.artistName}
                      {r.question.releaseYear
                        ? ` • ${r.question.releaseYear}`
                        : ""}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[10px]">
                      {r.isCorrect ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                          <CheckCircle2 className="h-3 w-3" />+{r.points}đ (
                          {r.elapsedSeconds.toFixed(1)}s)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-500">
                          <XCircle className="h-3 w-3" />
                          {r.selectedLetter === null
                            ? "Hết giờ"
                            : `Chọn sai (${r.selectedLetter} ≠ ${r.correctLetter})`}{" "}
                          • +0đ
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      void requestToggleSaveItem(
                        buildSaveableTrackItem(r.question)
                      )
                    }
                    className={cn(
                      "touch-target inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                      isSaved
                        ? "border-[#FF5500] bg-[#FF5500]/10 text-[#FF5500]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#FF5500]"
                    )}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    <span>{isSaved ? "Đã lưu" : "Lưu"}</span>
                  </button>

                  {r.question.externalUrl && (
                    <a
                      href={r.question.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Nghe đầy đủ ${track.title}`}
                      className="touch-target inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
