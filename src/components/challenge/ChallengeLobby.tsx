"use client";

import * as React from "react";
import Image from "next/image";
import {
  Calendar,
  Check,
  Disc3,
  Gamepad2,
  History,
  Loader2,
  Music,
  Play,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  User,
  X,
} from "lucide-react";
import { DEEZER_GENRES, PRESET_SEED_ARTISTS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  buildChallengeModeKey,
  getChallengeRank,
  useChallengeStore,
} from "@/store/useChallengeStore";
import { usePreferenceStore } from "@/store/usePreferenceStore";
import type { ChallengeConfig, CuratedCategory } from "@/types/challenge";

interface ArtistSearchOption {
  id: string;
  name: string;
  pictureUrl?: string;
  tag?: string;
}

const DECADE_OPTIONS = [
  { value: "2020s", label: "Thập niên 2020s" },
  { value: "2010s", label: "Thập niên 2010s" },
  { value: "2000s", label: "Thập niên 2000s" },
  { value: "1990s", label: "Thập niên 1990s" },
  { value: "1980s", label: "Thập niên 1980s" },
] as const;

const CURATED_TABS: Array<{
  id: CuratedCategory;
  tabId: string;
  panelId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "artist",
    tabId: "curated-tab-artist",
    panelId: "curated-panel-artist",
    label: "Theo Nghệ sĩ",
    icon: User,
  },
  {
    id: "genre",
    tabId: "curated-tab-genre",
    panelId: "curated-panel-genre",
    label: "Theo Dòng nhạc",
    icon: Music,
  },
  {
    id: "year",
    tabId: "curated-tab-year",
    panelId: "curated-panel-year",
    label: "Theo Năm",
    icon: Calendar,
  },
];

interface ChallengeLobbyProps {
  initialConfig: ChallengeConfig;
  isStarting: boolean;
  startError: string | null;
  onStartChallenge: (config: ChallengeConfig) => void;
}

export function ChallengeLobby({
  initialConfig,
  isStarting,
  startError,
  onStartChallenge,
}: ChallengeLobbyProps) {
  const { tasteProfile, hasHydrated: tasteHydrated, openQuiz } =
    usePreferenceStore();
  const {
    bestScoreOverall,
    bestByModeKey,
    recentHistory,
    hasHydrated: challengeHydrated,
    clearHistory,
  } = useChallengeStore();

  const [mode, setMode] = React.useState<"random" | "curated">(
    initialConfig.mode
  );
  const [useTasteProfile, setUseTasteProfile] = React.useState<boolean>(
    initialConfig.useTasteProfile ?? true
  );
  const [curatedCategory, setCuratedCategory] =
    React.useState<CuratedCategory>(initialConfig.curatedCategory ?? "artist");

  const [selectedArtist, setSelectedArtist] =
    React.useState<ArtistSearchOption>(
      initialConfig.artist ?? {
        id: PRESET_SEED_ARTISTS[4].id,
        name: PRESET_SEED_ARTISTS[4].name,
        pictureUrl: PRESET_SEED_ARTISTS[4].pictureUrl,
        tag: PRESET_SEED_ARTISTS[4].tag,
      }
    );
  const [artistQuery, setArtistQuery] = React.useState<string>("");
  const [artistResults, setArtistResults] = React.useState<
    ArtistSearchOption[]
  >([]);
  const [isSearchingArtists, setIsSearchingArtists] = React.useState(false);
  const [artistSearchError, setArtistSearchError] = React.useState<
    string | null
  >(null);
  const [hasSearchedArtist, setHasSearchedArtist] = React.useState(false);

  const [selectedGenre, setSelectedGenre] = React.useState<{
    id: number;
    name: string;
    labelVi: string;
  }>(
    initialConfig.genre ?? {
      id: DEEZER_GENRES[0].id,
      name: DEEZER_GENRES[0].name,
      labelVi: DEEZER_GENRES[0].labelVi,
    }
  );

  const [selectedYearFilter, setSelectedYearFilter] = React.useState<{
    kind: "decade" | "exact";
    value: string;
    label: string;
  }>(
    initialConfig.yearFilter ?? {
      kind: "decade",
      value: "2010s",
      label: "Thập niên 2010s",
    }
  );
  const [customYearInput, setCustomYearInput] = React.useState<string>(
    initialConfig.yearFilter?.kind === "exact"
      ? initialConfig.yearFilter.value
      : ""
  );
  const [confirmClear, setConfirmClear] = React.useState(false);

  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const searchReqIdRef = React.useRef(0);

  // Debounced live artist search for Curated -> Artist
  React.useEffect(() => {
    const trimmed = artistQuery.trim();
    if (!trimmed) {
      setArtistResults([]);
      setIsSearchingArtists(false);
      setArtistSearchError(null);
      setHasSearchedArtist(false);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    const controller = new AbortController();
    setIsSearchingArtists(true);
    setArtistSearchError(null);
    setHasSearchedArtist(false);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/music/search?q=${encodeURIComponent(trimmed)}&type=artist&mode=quiz&limit=8`,
          { signal: controller.signal }
        );
        if (reqId !== searchReqIdRef.current) return;

        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          artists?: Array<{
            id: string;
            name: string;
            pictureUrl?: string;
            genre?: string;
          }>;
        };

        if (!res.ok) {
          setArtistResults([]);
          setArtistSearchError(
            data.error ?? "Không thể tìm kiếm nghệ sĩ lúc này."
          );
          return;
        }

        setArtistResults(
          (data.artists ?? []).map((a) => ({
            id: a.id,
            name: a.name,
            pictureUrl: a.pictureUrl,
            tag: a.genre,
          }))
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (reqId === searchReqIdRef.current) {
          setArtistResults([]);
          setArtistSearchError("Lỗi kết nối khi tìm kiếm nghệ sĩ.");
        }
      } finally {
        if (reqId === searchReqIdRef.current) {
          setIsSearchingArtists(false);
          setHasSearchedArtist(true);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [artistQuery]);

  React.useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  const currentConfig: ChallengeConfig = React.useMemo(() => {
    if (mode === "random") {
      return {
        mode: "random",
        useTasteProfile,
      };
    }
    return {
      mode: "curated",
      curatedCategory,
      artist: curatedCategory === "artist" ? selectedArtist : undefined,
      genre: curatedCategory === "genre" ? selectedGenre : undefined,
      yearFilter: curatedCategory === "year" ? selectedYearFilter : undefined,
    };
  }, [
    mode,
    useTasteProfile,
    curatedCategory,
    selectedArtist,
    selectedGenre,
    selectedYearFilter,
  ]);

  const currentModeKey = buildChallengeModeKey(currentConfig);
  const currentModeBest = challengeHydrated
    ? (bestByModeKey[currentModeKey] ?? 0)
    : 0;
  const parsedCustomYear = Number(customYearInput.trim());
  const isCustomYearInvalid =
    mode === "curated" &&
    curatedCategory === "year" &&
    customYearInput.trim() !== "" &&
    (!Number.isInteger(parsedCustomYear) ||
      parsedCustomYear < 1970 ||
      parsedCustomYear > 2026);

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") {
      nextIdx = (idx + 1) % CURATED_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIdx = (idx - 1 + CURATED_TABS.length) % CURATED_TABS.length;
    } else if (event.key === "Home") {
      nextIdx = 0;
    } else if (event.key === "End") {
      nextIdx = CURATED_TABS.length - 1;
    }

    if (nextIdx !== null) {
      event.preventDefault();
      setCuratedCategory(CURATED_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleCustomYearChange = (val: string) => {
    setCustomYearInput(val);
    const parsed = Number(val.trim());
    if (Number.isInteger(parsed) && parsed >= 1970 && parsed <= 2026) {
      setSelectedYearFilter({
        kind: "exact",
        value: String(parsed),
        label: `Năm ${parsed}`,
      });
    }
  };

  const handleStart = () => {
    if (isStarting || isCustomYearInvalid) return;
    onStartChallenge(currentConfig);
  };

  const trimmedArtistQuery = artistQuery.trim();
  const isArtistSearchActive = trimmedArtistQuery.length > 0;
  const presetArtists = React.useMemo<ArtistSearchOption[]>(
    () =>
      PRESET_SEED_ARTISTS.map((a) => ({
        id: a.id,
        name: a.name,
        pictureUrl: a.pictureUrl,
        tag: a.tag,
      })),
    []
  );
  const displayedArtists = React.useMemo(
    () => (isArtistSearchActive ? artistResults : presetArtists),
    [isArtistSearchActive, artistResults, presetArtists]
  );

  const pickedArtistIndex = React.useMemo(() => {
    const exactIdIdx = displayedArtists.findIndex(
      (a) => a.id === selectedArtist.id
    );
    if (exactIdIdx >= 0) return exactIdIdx;
    const targetName = selectedArtist.name.trim().toLowerCase();
    return displayedArtists.findIndex(
      (a) => a.name.trim().toLowerCase() === targetName
    );
  }, [displayedArtists, selectedArtist.id, selectedArtist.name]);

  const handleSelectTypedArtist = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setSelectedArtist({
      id: `custom-${clean.toLowerCase()}`,
      name: clean,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Arena Banner */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FF5500]/30 bg-[#FF5500]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF5500]">
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>THỬ THÁCH ĐOÁN NHẠC • 10 CÂU</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Nghe giai điệu 30 giây, chốt đáp án nhanh nhất
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              Mỗi câu bắt đầu ở{" "}
              <span className="font-mono font-semibold text-[#FF5500]">
                1.000 điểm
              </span>{" "}
              và giảm dần theo thời gian (về sàn{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                100 điểm
              </span>{" "}
              ở giây thứ 30). Hoàn thành 10 câu để đạt tối đa{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                10.000 điểm
              </span>
              .
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                KỶ LỤC TỔNG
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[#FF5500] sm:text-xl">
                {challengeHydrated
                  ? bestScoreOverall.toLocaleString("vi-VN")
                  : "0"}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                KỶ LỤC MỤC NÀY
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                {currentModeBest.toLocaleString("vi-VN")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Main Setup Panel */}
        <section
          aria-label="Thiết lập ván đấu"
          className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 lg:col-span-8"
        >
          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
              1. CHỌN CHẾ ĐỘ CHƠI
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={mode === "random"}
                onClick={() => setMode("random")}
                className={cn(
                  "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors cursor-pointer",
                  mode === "random"
                    ? "border-[#FF5500] bg-[#FF5500]/8 shadow-xs"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--text-secondary)]"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Disc3
                      className={cn(
                        "h-4 w-4",
                        mode === "random"
                          ? "text-[#FF5500]"
                          : "text-[var(--text-secondary)]"
                      )}
                    />
                    Thử thách Ngẫu nhiên
                  </span>
                  {mode === "random" && (
                    <span className="rounded bg-[#FF5500] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      ĐÃ CHỌN
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Đoán 10 bản hit ngẫu nhiên đa khu vực (US-UK, V-Pop, K-Pop,
                  J-Pop, Indie).
                </p>
              </button>

              <button
                type="button"
                aria-pressed={mode === "curated"}
                onClick={() => setMode("curated")}
                className={cn(
                  "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors cursor-pointer",
                  mode === "curated"
                    ? "border-[#FF5500] bg-[#FF5500]/8 shadow-xs"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--text-secondary)]"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Sparkles
                      className={cn(
                        "h-4 w-4",
                        mode === "curated"
                          ? "text-[#FF5500]"
                          : "text-[var(--text-secondary)]"
                      )}
                    />
                    Thử thách Chọn lọc
                  </span>
                  {mode === "curated" && (
                    <span className="rounded bg-[#FF5500] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      ĐÃ CHỌN
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Thử tài chuyên sâu theo 1 Nghệ sĩ, 1 Dòng nhạc hoặc 1 Năm /
                  Thập niên bất kỳ.
                </p>
              </button>
            </div>
          </div>

          {/* Mode Details */}
          {mode === "random" ? (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Ưu tiên nhạc theo Gu âm nhạc đã thiết lập
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {tasteHydrated && tasteProfile.isCompleted
                      ? `Đang dùng Gu của bạn (${tasteProfile.seedArtists.map((a) => a.name).join(", ") || "Đã chọn thể loại"}) pha cùng kho hit phổ biến.`
                      : "Bạn chưa thiết lập Gu âm nhạc — hệ thống sẽ lấy ngẫu nhiên từ kho hit phổ biến."}
                  </p>
                </div>

                {tasteHydrated && tasteProfile.isCompleted ? (
                  <button
                    type="button"
                    aria-pressed={useTasteProfile}
                    onClick={() => setUseTasteProfile((prev) => !prev)}
                    className={cn(
                      "touch-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                      useTasteProfile
                        ? "border-[#FF5500] bg-[#FF5500] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    )}
                  >
                    {useTasteProfile && <Check className="h-3.5 w-3.5" />}
                    <span>
                      {useTasteProfile ? "Đang bật ưu tiên Gu" : "Tắt ưu tiên Gu"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openQuiz}
                    className="touch-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#FF5500]/40 bg-[#FF5500]/10 px-3 py-2 text-xs font-semibold text-[#FF5500] hover:bg-[#FF5500]/15 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Thiết lập Gu ngay</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                  2. CHỌN CHỦ ĐỀ THỬ THÁCH
                </h2>

                {/* Curated Category Tabs with WCAG-compliant underline indicator */}
                <div
                  role="tablist"
                  aria-label="Tiêu chí thử thách chọn lọc"
                  className="mt-3 flex gap-1 overflow-x-auto border-b border-[var(--border-subtle)]"
                >
                  {CURATED_TABS.map((tab, idx) => {
                    const Icon = tab.icon;
                    const isSelected = curatedCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[idx] = el;
                        }}
                        id={tab.tabId}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        tabIndex={isSelected ? 0 : -1}
                        onClick={() => setCuratedCategory(tab.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                        className={cn(
                          "relative inline-flex min-h-11 shrink-0 items-center gap-2 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4",
                          "after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:transition-opacity",
                          isSelected
                            ? "text-[#FF5500] after:border-[#FF5500] after:opacity-100"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] after:border-transparent after:opacity-0"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Panel 1: Artist */}
              <div
                id="curated-panel-artist"
                role="tabpanel"
                aria-labelledby="curated-tab-artist"
                hidden={curatedCategory !== "artist"}
              >
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="challenge-artist-input"
                      className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      TÌM KIẾM HOẶC CHỌN NHANH NGHỆ SĨ
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                      <input
                        id="challenge-artist-input"
                        type="text"
                        value={artistQuery}
                        onChange={(e) => setArtistQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && trimmedArtistQuery) {
                            e.preventDefault();
                            if (artistResults.length > 0) {
                              setSelectedArtist(artistResults[0]);
                            } else {
                              handleSelectTypedArtist(trimmedArtistQuery);
                            }
                          }
                        }}
                        placeholder="Nhập tên nghệ sĩ (VD: Sơn Tùng M-TP, Taylor Swift, Adele)..."
                        className="h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-16 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none focus:border-[#FF5500] sm:h-10 sm:text-xs"
                      />
                      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                        {isSearchingArtists && (
                          <Loader2 className="h-4 w-4 animate-spin text-[#FF5500]" />
                        )}
                        {artistQuery && (
                          <button
                            type="button"
                            onClick={() => setArtistQuery("")}
                            aria-label="Xóa từ khóa tìm kiếm"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Active selected artist banner */}
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#FF5500]/35 bg-[#FF5500]/8 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {selectedArtist.pictureUrl ? (
                        <Image
                          src={selectedArtist.pictureUrl}
                          alt=""
                          width={28}
                          height={28}
                          unoptimized
                          className="h-7 w-7 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#FF5500] font-mono text-xs font-bold text-white">
                          {selectedArtist.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                          NGHỆ SĨ ĐANG CHỌN
                        </p>
                        <p className="truncate text-xs font-bold text-[#FF5500]">
                          {selectedArtist.name}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-[#FF5500] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      ĐÃ CHỌN
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                      {isArtistSearchActive
                        ? `KẾT QUẢ TÌM KIẾM${hasSearchedArtist && !isSearchingArtists ? ` (${displayedArtists.length})` : ""}`
                        : "GỢI Ý NGHỆ SĨ PHỔ BIẾN"}
                    </p>
                    {isArtistSearchActive && (
                      <button
                        type="button"
                        onClick={() => setArtistQuery("")}
                        className="font-mono text-[10px] font-semibold text-[#FF5500] hover:underline cursor-pointer"
                      >
                        Xem lại gợi ý sẵn
                      </button>
                    )}
                  </div>

                  {isArtistSearchActive &&
                  isSearchingArtists &&
                  displayedArtists.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-xs text-[var(--text-secondary)]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#FF5500]" />
                      <span>
                        Đang tìm nghệ sĩ &ldquo;{trimmedArtistQuery}&rdquo;...
                      </span>
                    </div>
                  ) : isArtistSearchActive && artistSearchError ? (
                    <div
                      role="alert"
                      className="flex flex-col items-start justify-between gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-500 sm:flex-row sm:items-center"
                    >
                      <span>{artistSearchError}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectTypedArtist(trimmedArtistQuery)
                        }
                        className="shrink-0 rounded-md bg-[#FF5500] px-2.5 py-1.5 font-semibold text-white cursor-pointer"
                      >
                        Dùng &ldquo;{trimmedArtistQuery}&rdquo;
                      </button>
                    </div>
                  ) : isArtistSearchActive &&
                    hasSearchedArtist &&
                    displayedArtists.length === 0 ? (
                    <div className="flex flex-col items-start justify-between gap-2 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center">
                      <span>
                        Không tìm thấy nghệ sĩ khớp &ldquo;{trimmedArtistQuery}
                        &rdquo;.
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectTypedArtist(trimmedArtistQuery)
                        }
                        className="shrink-0 rounded-md bg-[#FF5500] px-2.5 py-1.5 font-semibold text-white cursor-pointer"
                      >
                        Chọn trực tiếp &ldquo;{trimmedArtistQuery}&rdquo;
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {displayedArtists.map((artist, idx) => {
                        const isPicked = idx === pickedArtistIndex;
                        return (
                          <button
                            key={`${artist.id}-${idx}`}
                            type="button"
                            aria-pressed={isPicked}
                            onClick={() => setSelectedArtist(artist)}
                            className={cn(
                              "flex min-h-11 items-center gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer",
                              isPicked
                                ? "border-[#FF5500] bg-[#FF5500]/10"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-secondary)]"
                            )}
                          >
                            {artist.pictureUrl ? (
                              <Image
                                src={artist.pictureUrl}
                                alt=""
                                width={32}
                                height={32}
                                unoptimized
                                className="h-8 w-8 shrink-0 rounded-md object-cover"
                              />
                            ) : (
                              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--bg-elevated)] font-mono text-xs font-bold text-[var(--text-secondary)]">
                                {artist.name.charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                {artist.name}
                              </p>
                              {artist.tag && (
                                <p className="truncate font-mono text-[10px] text-[var(--text-secondary)]">
                                  {artist.tag}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Panel 2: Genre */}
              <div
                id="curated-panel-genre"
                role="tabpanel"
                aria-labelledby="curated-tab-genre"
                hidden={curatedCategory !== "genre"}
              >
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Đang chọn:{" "}
                    <span className="font-semibold text-[#FF5500]">
                      {selectedGenre.labelVi}
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {DEEZER_GENRES.map((genre) => {
                      const isPicked = selectedGenre.id === genre.id;
                      return (
                        <button
                          key={genre.id}
                          type="button"
                          aria-pressed={isPicked}
                          onClick={() => setSelectedGenre(genre)}
                          className={cn(
                            "touch-target flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                            isPicked
                              ? "border-[#FF5500] bg-[#FF5500] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--text-secondary)]"
                          )}
                        >
                          <span className="truncate">{genre.labelVi}</span>
                          {isPicked && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Panel 3: Year / Decade */}
              <div
                id="curated-panel-year"
                role="tabpanel"
                aria-labelledby="curated-tab-year"
                hidden={curatedCategory !== "year"}
              >
                <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                      CHỌN NHANH THẬP NIÊN
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DECADE_OPTIONS.map((decade) => {
                        const isPicked =
                          selectedYearFilter.kind === "decade" &&
                          selectedYearFilter.value === decade.value &&
                          customYearInput.trim() === "";
                        return (
                          <button
                            key={decade.value}
                            type="button"
                            aria-pressed={isPicked}
                            onClick={() => {
                              setCustomYearInput("");
                              setSelectedYearFilter({
                                kind: "decade",
                                value: decade.value,
                                label: decade.label,
                              });
                            }}
                            className={cn(
                              "touch-target flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                              isPicked
                                ? "border-[#FF5500] bg-[#FF5500] text-white"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--text-secondary)]"
                            )}
                          >
                            <span>{decade.label}</span>
                            {isPicked && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                    <label
                      htmlFor="challenge-year-input"
                      className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      HOẶC NHẬP NĂM PHÁT HÀNH CỤ THỂ (1970–2026)
                    </label>
                    <input
                      id="challenge-year-input"
                      type="number"
                      min={1970}
                      max={2026}
                      inputMode="numeric"
                      value={customYearInput}
                      onChange={(e) => handleCustomYearChange(e.target.value)}
                      placeholder="VD: 2018, 2005, 1994..."
                      aria-describedby="challenge-year-hint"
                      className="h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none focus:border-[#FF5500] sm:h-10 sm:max-w-xs sm:text-xs"
                    />
                    <p
                      id="challenge-year-hint"
                      className={cn(
                        "text-[11px]",
                        isCustomYearInvalid
                          ? "text-red-500"
                          : "text-[var(--text-secondary)]"
                      )}
                    >
                      {isCustomYearInvalid
                        ? "Vui lòng nhập năm hợp lệ trong khoảng từ 1970 đến 2026."
                        : `Đang chọn: ${selectedYearFilter.label}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {startError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-500"
            >
              {startError}
            </div>
          )}

          <button
            type="button"
            disabled={isStarting || isCustomYearInvalid}
            onClick={handleStart}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#E64D00] disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang chuẩn bị 10 bài hát thử thách...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Bắt đầu thử thách (10 câu)</span>
              </>
            )}
          </button>
        </section>

        {/* Right History & Personal Best Panel */}
        <aside
          aria-label="Kỷ lục và lịch sử đấu"
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#FF5500]" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                LỊCH SỬ GẦN ĐÂY
              </h2>
            </div>

            {challengeHydrated && recentHistory.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true);
                  } else {
                    clearHistory();
                    setConfirmClear(false);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer",
                  confirmClear
                    ? "bg-red-500 text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                )}
              >
                <Trash2 className="h-3 w-3" />
                <span>{confirmClear ? "Xác nhận xóa?" : "Xóa lịch sử"}</span>
              </button>
            )}
          </div>

          {!challengeHydrated || recentHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <History className="h-7 w-7 text-[var(--text-secondary)]/60" />
              <p className="mt-2.5 text-xs font-medium text-[var(--text-primary)]">
                Chưa có lượt chơi nào được ghi lại
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Hoàn thành ván 10 câu đầu tiên để lưu bảng thành tích trên máy.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {recentHistory.slice(0, 6).map((entry) => {
                const totalQs = entry.questionCount ?? 10;
                const rank = getChallengeRank(entry.totalScore, totalQs * 1000);
                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {entry.modeLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        Đúng {entry.correctCount}/{totalQs} • TB{" "}
                        {entry.avgTimeSeconds.toFixed(1)}s
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                        {entry.totalScore.toLocaleString("vi-VN")}
                      </span>
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono text-[11px] font-bold",
                          rank.badgeClass
                        )}
                      >
                        {rank.grade}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
