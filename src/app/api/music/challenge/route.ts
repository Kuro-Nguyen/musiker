import { NextRequest, NextResponse } from "next/server";
import {
  ChallengePoolError,
  generateChallengeMatch,
} from "@/lib/challenge-engine";
import { DEFAULT_TASTE_PROFILE } from "@/lib/constants";
import type { ChallengeStartRequest } from "@/types/challenge";
import type { TasteProfile } from "@/types/music";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Partial<ChallengeStartRequest>;
    const config = body.config;

    if (!config || (config.mode !== "random" && config.mode !== "curated")) {
      return NextResponse.json(
        { error: "Cấu hình chế độ thử thách không hợp lệ." },
        { status: 400 }
      );
    }

    const rawTaste = body.tasteProfile;
    const tasteProfile: TasteProfile = {
      ...DEFAULT_TASTE_PROFILE,
      ...(rawTaste ?? {}),
      seedArtists: Array.isArray(rawTaste?.seedArtists)
        ? rawTaste.seedArtists
        : DEFAULT_TASTE_PROFILE.seedArtists,
      preferredGenres: Array.isArray(rawTaste?.preferredGenres)
        ? rawTaste.preferredGenres
        : DEFAULT_TASTE_PROFILE.preferredGenres,
      excludedGenres: Array.isArray(rawTaste?.excludedGenres)
        ? rawTaste.excludedGenres
        : DEFAULT_TASTE_PROFILE.excludedGenres,
      dimensions: {
        ...DEFAULT_TASTE_PROFILE.dimensions,
        ...(rawTaste?.dimensions ?? {}),
      },
    };

    const recentTrackIds = Array.isArray(body.recentTrackIds)
      ? body.recentTrackIds.filter((id): id is string => typeof id === "string")
      : [];

    const result = await generateChallengeMatch({
      config,
      tasteProfile,
      recentTrackIds,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ChallengePoolError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    console.error("[API /api/music/challenge] Error:", error);
    return NextResponse.json(
      {
        error:
          "Không thể khởi tạo bộ câu hỏi thử thách lúc này. Vui lòng thử lại.",
      },
      { status: 500 }
    );
  }
}
