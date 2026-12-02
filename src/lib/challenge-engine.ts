import { DEEZER_GENRES } from "@/lib/constants";
import { searchMusicEntities } from "@/lib/deezer";
import {
  fetchItunesRegionalChart,
  lookupItunesSongsByUpcs,
  searchItunesTracks,
  type AppleChartCountry,
} from "@/lib/itunes";
import {
  isSpotifyConfigured,
  resolveSpotifyArtistUpcs,
  resolveSpotifyQueryAlbumUpcs,
} from "@/lib/spotify";
import {
  buildChallengeModeKey,
  OPTION_LETTERS,
  type ChallengeConfig,
  type ChallengeOption,
  type ChallengeQuestion,
  type ChallengeStartResponse,
  type OptionLetter,
} from "@/types/challenge";
import type { MusicResultItem, TasteProfile } from "@/types/music";

const TOTAL_QUESTIONS = 10;

export class ChallengePoolError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 422) {
    super(message);
    this.name = "ChallengePoolError";
    this.statusCode = statusCode;
  }
}

const POPULAR_RANDOM_ARTISTS = [
  // US-UK Pop / R&B / Hip-Hop / Indie / Rock
  "Taylor Swift",
  "The Weeknd",
  "Bruno Mars",
  "Billie Eilish",
  "Frank Ocean",
  "Dua Lipa",
  "SZA",
  "Kendrick Lamar",
  "Arctic Monkeys",
  "Radiohead",
  "Daft Punk",
  "Tame Impala",
  "Drake",
  "Ariana Grande",
  "Ed Sheeran",
  "Coldplay",
  "Post Malone",
  "Sabrina Carpenter",
  "Lana Del Rey",
  "Olivia Rodrigo",
  "Tyler, The Creator",
  "Harry Styles",
  // V-Pop & Indie Việt
  "Sơn Tùng M-TP",
  "Vũ.",
  "Ngọt",
  "Mỹ Tâm",
  "Hoàng Dũng",
  "Đen",
  "tlinh",
  "Wren Evans",
  "Soobin",
  "Phan Mạnh Quỳnh",
  "Chillies",
  "HIEUTHUHAI",
  "AMEE",
  "Hà Anh Tuấn",
  // K-Pop / J-Pop / Asian
  "NewJeans",
  "IU",
  "BTS",
  "BLACKPINK",
  "aespa",
  "Hyukoh",
  "Wave to Earth",
  "Fujii Kaze",
  "Yoasobi",
  "Vaundy",
  "Kenshi Yonezu",
  "Nujabes",
];

const GENRE_CHALLENGE_ARTISTS: Record<number, string[]> = {
  132: [
    "Taylor Swift",
    "Dua Lipa",
    "Bruno Mars",
    "Ariana Grande",
    "Sabrina Carpenter",
    "Sơn Tùng M-TP",
    "The Weeknd",
    "Olivia Rodrigo",
    "Harry Styles",
    "Katy Perry",
    "Justin Bieber",
    "Mỹ Tâm",
    "AMEE",
    "Carly Rae Jepsen",
  ],
  152: [
    "Queen",
    "Arctic Monkeys",
    "Coldplay",
    "Nirvana",
    "The Strokes",
    "Linkin Park",
    "Oasis",
    "Fleetwood Mac",
    "Green Day",
    "The Beatles",
    "Muse",
    "Foo Fighters",
    "Red Hot Chili Peppers",
    "Pink Floyd",
  ],
  85: [
    "Radiohead",
    "Tame Impala",
    "Phoebe Bridgers",
    "Vũ.",
    "Ngọt",
    "Mitski",
    "Men I Trust",
    "Bon Iver",
    "Chillies",
    "Beach House",
    "Cigarettes After Sex",
    "Vampire Weekend",
    "Mac DeMarco",
    "Clairo",
  ],
  116: [
    "Kendrick Lamar",
    "Drake",
    "Tyler, The Creator",
    "Kanye West",
    "Eminem",
    "Travis Scott",
    "J. Cole",
    "Mac Miller",
    "OutKast",
    "Đen",
    "MCK",
    "Low G",
    "HIEUTHUHAI",
    "Nujabes",
  ],
  165: [
    "Frank Ocean",
    "SZA",
    "Daniel Caesar",
    "Alicia Keys",
    "The Weeknd",
    "Usher",
    "Steve Lacy",
    "Brent Faiyaz",
    "Amy Winehouse",
    "Beyoncé",
    "John Legend",
    "Anderson .Paak",
    "Khalid",
    "Giveon",
  ],
  106: [
    "Daft Punk",
    "Fred again..",
    "Justice",
    "Disclosure",
    "Flume",
    "M83",
    "Porter Robinson",
    "Kaytranada",
    "RÜFÜS DU SOL",
    "The Chemical Brothers",
    "Jamie xx",
    "Bicep",
    "Parcels",
    "Odesza",
  ],
  129: [
    "Laufey",
    "Norah Jones",
    "Chet Baker",
    "Miles Davis",
    "Frank Sinatra",
    "Amy Winehouse",
    "Nat King Cole",
    "Nina Simone",
    "Bill Evans",
    "Louis Armstrong",
    "Kamasi Washington",
    "Jamie Cullum",
    "Michael Bublé",
    "Diana Krall",
  ],
  98: [
    "Ludovico Einaudi",
    "Joe Hisaishi",
    "Ryuichi Sakamoto",
    "Max Richter",
    "Yo-Yo Ma",
    "Ólafur Arnalds",
    "Yiruma",
    "Nils Frahm",
    "Hans Zimmer",
    "Johann Johannsson",
    "Lang Lang",
    "Itzhak Perlman",
    "Alexis Ffrench",
    "Hania Rani",
  ],
  466: [
    "Ed Sheeran",
    "Taylor Swift",
    "Noah Kahan",
    "Bon Iver",
    "Lana Del Rey",
    "John Mayer",
    "Vance Joy",
    "Hoàng Dũng",
    "Thịnh Suy",
    "Fleet Foxes",
    "Phoebe Bridgers",
    "Hozier",
    "Jack Johnson",
    "Passenger",
  ],
  464: [
    "Metallica",
    "System of a Down",
    "Deftones",
    "Linkin Park",
    "Iron Maiden",
    "Black Sabbath",
    "Bring Me The Horizon",
    "Slipknot",
    "Avenged Sevenfold",
    "Tool",
    "Megadeth",
    "Rage Against the Machine",
    "Judas Priest",
    "Evanescence",
  ],
  113: [
    "Calvin Harris",
    "Avicii",
    "David Guetta",
    "Daft Punk",
    "Zedd",
    "Martin Garrix",
    "Disclosure",
    "Fred again..",
    "Peggy Gou",
    "Marshmello",
    "Kygo",
    "The Chainsmokers",
    "Swedish House Mafia",
    "Tiësto",
  ],
  16: [
    "Sơn Tùng M-TP",
    "Vũ.",
    "Hoàng Dũng",
    "Wren Evans",
    "tlinh",
    "NewJeans",
    "IU",
    "BTS",
    "BLACKPINK",
    "Hyukoh",
    "Wave to Earth",
    "Fujii Kaze",
    "Yoasobi",
    "Tatsuro Yamashita",
    "Kenshi Yonezu",
    "aespa",
  ],
};

const ERA_CHALLENGE_ARTISTS: Record<
  "2020s" | "2010s" | "2000s" | "1990s" | "1980s" | "1970s",
  string[]
> = {
  "2020s": [
    "Sabrina Carpenter",
    "Billie Eilish",
    "SZA",
    "Olivia Rodrigo",
    "The Weeknd",
    "NewJeans",
    "Fujii Kaze",
    "Fred again..",
    "Wren Evans",
    "tlinh",
    "HIEUTHUHAI",
    "Doja Cat",
    "Harry Styles",
    "Bad Bunny",
  ],
  "2010s": [
    "Taylor Swift",
    "Frank Ocean",
    "Bruno Mars",
    "Adele",
    "Drake",
    "Sơn Tùng M-TP",
    "Daft Punk",
    "Arctic Monkeys",
    "Tame Impala",
    "Kendrick Lamar",
    "Avicii",
    "The Weeknd",
    "Ed Sheeran",
    "Rihanna",
  ],
  "2000s": [
    "Coldplay",
    "Alicia Keys",
    "Linkin Park",
    "Beyoncé",
    "Eminem",
    "Rihanna",
    "Usher",
    "Kanye West",
    "Mỹ Tâm",
    "John Mayer",
    "Amy Winehouse",
    "Nujabes",
    "Gorillaz",
    "OutKast",
  ],
  "1990s": [
    "Nirvana",
    "Radiohead",
    "Mariah Carey",
    "Whitney Houston",
    "Oasis",
    "Backstreet Boys",
    "2Pac",
    "Daft Punk",
    "Lauryn Hill",
    "Red Hot Chili Peppers",
    "Celine Dion",
    "TLC",
    "Green Day",
    "R.E.M.",
  ],
  "1980s": [
    "Michael Jackson",
    "Madonna",
    "Prince",
    "Queen",
    "Whitney Houston",
    "Tatsuro Yamashita",
    "Mariya Takeuchi",
    "George Michael",
    "a-ha",
    "U2",
    "Phil Collins",
    "Cyndi Lauper",
    "The Police",
    "Depeche Mode",
  ],
  "1970s": [
    "The Beatles",
    "Fleetwood Mac",
    "Queen",
    "Stevie Wonder",
    "David Bowie",
    "ABBA",
    "Elton John",
    "Bee Gees",
    "Marvin Gaye",
    "Pink Floyd",
    "Earth, Wind & Fire",
    "Led Zeppelin",
    "Eagles",
    "Billy Joel",
  ],
};

function pickRandomSample<T>(items: readonly T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeCanonicalSongKey(title: string): string {
  const cleaned = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s*[\(\[][^\)\]]*(?:feat\.?|ft\.?|with|remaster(?:ed)?|live|acoustic|instrumental|remix|mix|edit|version|rework|vip|club|dub|extended|bootleg|deluxe|bonus|explicit|clean|sped\s*up|slowed)[^\)\]]*[\)\]]/gi, "")
    .replace(
      /\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|acoustic|single|remix|mix|radio\s*edit|version|from\s+.*).*$/i,
      ""
    )
    .replace(/[^\p{L}\p{N}]+/gu, "");

  return cleaned || title.trim().toLowerCase();
}

export function normalizeArtistKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function isPreviewableTrack(item: MusicResultItem): boolean {
  if (item.type !== "track") return false;
  const preview = item.featuredTrack?.previewUrl?.trim();
  if (!preview || !/^https?:\/\//i.test(preview)) return false;
  if (
    /\b(karaoke|originally performed by|tribute to|workout mix|fitness|bpm|lullaby|music box|8-bit|ringtone|soundalike|party tyme|kidz bop)\b/i.test(
      `${item.title} ${item.subtitle}`
    )
  ) {
    return false;
  }
  return Boolean(item.title.trim() && item.subtitle.trim());
}

function deduplicatePreviewTracks(items: MusicResultItem[]): MusicResultItem[] {
  const bySongKey = new Map<string, MusicResultItem>();
  for (const item of items) {
    if (!isPreviewableTrack(item)) continue;
    const key = normalizeCanonicalSongKey(item.title);
    const existing = bySongKey.get(key);
    if (!existing) {
      bySongKey.set(key, item);
      continue;
    }
    // Prefer higher popularity or cleaner title without parenthetical tags
    const currentHasBracket = /[\(\[]/.test(item.title);
    const existingHasBracket = /[\(\[]/.test(existing.title);
    if (
      (existingHasBracket && !currentHasBracket) ||
      item.popularityScore > existing.popularityScore
    ) {
      bySongKey.set(key, item);
    }
  }
  return Array.from(bySongKey.values());
}

function selectTargetTracks(
  candidates: MusicResultItem[],
  recentTrackIds: string[],
  maxPerArtist: number
): MusicResultItem[] {
  const recentSet = new Set(recentTrackIds);
  const unseen = shuffleArray(
    candidates.filter((c) => !recentSet.has(c.featuredTrack.id) && !recentSet.has(c.id))
  );
  const seen = shuffleArray(
    candidates.filter((c) => recentSet.has(c.featuredTrack.id) || recentSet.has(c.id))
  );

  const ordered = [...unseen, ...seen];
  const selected: MusicResultItem[] = [];
  const usedKeys = new Set<string>();
  const artistCounts = new Map<string, number>();

  for (const item of ordered) {
    if (selected.length >= TOTAL_QUESTIONS) break;
    const songKey = normalizeCanonicalSongKey(item.title);
    if (usedKeys.has(songKey)) continue;
    const artistKey = normalizeArtistKey(item.subtitle);
    const count = artistCounts.get(artistKey) ?? 0;
    if (count >= maxPerArtist) continue;

    usedKeys.add(songKey);
    artistCounts.set(artistKey, count + 1);
    selected.push(item);
  }

  // Relax artist cap if pool was dense around fewer artists
  if (selected.length < TOTAL_QUESTIONS) {
    for (const item of ordered) {
      if (selected.length >= TOTAL_QUESTIONS) break;
      const songKey = normalizeCanonicalSongKey(item.title);
      if (usedKeys.has(songKey)) continue;
      usedKeys.add(songKey);
      selected.push(item);
    }
  }

  return selected;
}

function buildQuestionList(
  targets: MusicResultItem[],
  distractorPool: MusicResultItem[],
  preferDiverseArtists = false,
  minQuestions = TOTAL_QUESTIONS
): ChallengeQuestion[] {
  if (targets.length < minQuestions) {
    throw new ChallengePoolError(
      `Chưa thu thập đủ tối thiểu ${minQuestions} bài hát có đoạn nghe thử 30s cho thử thách này. Vui lòng thử chủ đề khác.`
    );
  }

  const normalizedPool = deduplicatePreviewTracks([...targets, ...distractorPool]);
  const questionLimit = Math.min(TOTAL_QUESTIONS, targets.length);

  return targets.slice(0, questionLimit).map((target, index) => {
    const targetSongKey = normalizeCanonicalSongKey(target.title);
    const targetArtistKey = normalizeArtistKey(target.subtitle);
    const targetGenre = (target.genre ?? "").toLowerCase();

    const validDistractors = normalizedPool.filter(
      (candidate) =>
        normalizeCanonicalSongKey(candidate.title) !== targetSongKey &&
        candidate.featuredTrack.id !== target.featuredTrack.id
    );

    const candidateBuckets = preferDiverseArtists
      ? [
          ...shuffleArray(
            validDistractors.filter(
              (c) =>
                normalizeArtistKey(c.subtitle) !== targetArtistKey &&
                targetGenre &&
                (c.genre ?? "").toLowerCase() === targetGenre
            )
          ),
          ...shuffleArray(
            validDistractors.filter(
              (c) =>
                normalizeArtistKey(c.subtitle) !== targetArtistKey &&
                (!targetGenre || (c.genre ?? "").toLowerCase() !== targetGenre)
            )
          ),
          ...shuffleArray(
            validDistractors.filter(
              (c) => normalizeArtistKey(c.subtitle) === targetArtistKey
            )
          ),
        ]
      : [
          ...shuffleArray(
            validDistractors.filter(
              (c) => targetGenre && (c.genre ?? "").toLowerCase() === targetGenre
            )
          ),
          ...shuffleArray(
            validDistractors.filter(
              (c) => !targetGenre || (c.genre ?? "").toLowerCase() !== targetGenre
            )
          ),
        ];

    const pickedDistractors: MusicResultItem[] = [];
    const pickedSongKeys = new Set<string>([targetSongKey]);
    const pickedArtistKeys = new Set<string>(
      preferDiverseArtists ? [targetArtistKey] : []
    );

    // Pass 1: Prefer unique artists when preferDiverseArtists is enabled
    for (const cand of candidateBuckets) {
      if (pickedDistractors.length >= 3) break;
      const key = normalizeCanonicalSongKey(cand.title);
      if (pickedSongKeys.has(key)) continue;
      const candArtistKey = normalizeArtistKey(cand.subtitle);
      if (preferDiverseArtists && pickedArtistKeys.has(candArtistKey)) continue;
      pickedSongKeys.add(key);
      pickedArtistKeys.add(candArtistKey);
      pickedDistractors.push(cand);
    }

    // Pass 2 fallback: Allow repeated artists only if pool has fewer than 4 distinct artists
    if (pickedDistractors.length < 3) {
      for (const cand of candidateBuckets) {
        if (pickedDistractors.length >= 3) break;
        const key = normalizeCanonicalSongKey(cand.title);
        if (pickedSongKeys.has(key)) continue;
        pickedSongKeys.add(key);
        pickedDistractors.push(cand);
      }
    }

    if (pickedDistractors.length < 3) {
      throw new ChallengePoolError(
        "Chủ đề này chưa có đủ bài hát khác tên để tạo 4 lựa chọn A, B, C, D. Bạn hãy thử chủ đề rộng hơn nhé!"
      );
    }

    const rawChoices = shuffleArray([target, ...pickedDistractors]);
    const options = rawChoices.map((choice, optIdx) => ({
      letter: OPTION_LETTERS[optIdx],
      trackId: choice.featuredTrack.id,
      title: choice.title,
      artistName: choice.subtitle,
      releaseYear: choice.releaseYear,
    })) as [
      ChallengeOption,
      ChallengeOption,
      ChallengeOption,
      ChallengeOption,
    ];

    const correctOption = options.find(
      (opt) => opt.trackId === target.featuredTrack.id
    );
    const correctLetter: OptionLetter = correctOption?.letter ?? "A";

    return {
      index,
      track: {
        ...target.featuredTrack,
        albumTitle: target.featuredTrack.albumTitle ?? target.title,
        coverUrl: target.coverUrl || target.featuredTrack.coverUrl,
      },
      releaseYear: target.releaseYear,
      genre: target.genre,
      externalUrl: target.externalUrl,
      options,
      correctLetter,
    };
  });
}

async function collectTracksViaSpotifyUpcArtists(
  artistNames: string[],
  maxReleasesPerArtist: number,
  countries: string[]
): Promise<MusicResultItem[]> {
  if (!isSpotifyConfigured() || artistNames.length === 0) return [];
  const resolvedList = await Promise.allSettled(
    artistNames.map((name) =>
      resolveSpotifyArtistUpcs({
        artistName: name,
        maxReleases: maxReleasesPerArtist,
      })
    )
  );
  const allUpcs = resolvedList.flatMap((res) =>
    res.status === "fulfilled" ? res.value.upcs : []
  );
  if (allUpcs.length === 0) return [];
  return lookupItunesSongsByUpcs(allUpcs, countries);
}

async function generateRandomPool(
  useTasteProfile: boolean,
  tasteProfile?: TasteProfile
): Promise<{ pool: MusicResultItem[]; modeLabel: string }> {
  const tasteArtists =
    useTasteProfile && tasteProfile?.isCompleted
      ? tasteProfile.seedArtists.map((a) => a.name).filter(Boolean)
      : [];

  const tasteGenreArtists =
    useTasteProfile &&
    tasteProfile?.isCompleted &&
    tasteProfile.preferredGenres.length > 0
      ? tasteProfile.preferredGenres.flatMap(
          (gid) => GENRE_CHALLENGE_ARTISTS[gid] ?? []
        )
      : [];

  const blendedTasteNames = pickRandomSample(
    Array.from(new Set([...tasteArtists, ...tasteGenreArtists])),
    4
  );

  const popularCount = blendedTasteNames.length > 0 ? 4 : 5;
  const popularPicks = pickRandomSample(
    POPULAR_RANDOM_ARTISTS.filter((a) => !blendedTasteNames.includes(a)),
    popularCount
  );

  const chartCountries = pickRandomSample<AppleChartCountry>(
    ["us", "vn", "jp", "gb"],
    3
  );

  const upcArtists = [...blendedTasteNames, ...popularPicks].slice(0, 6);

  const [upcRes, ...chartResList] = await Promise.allSettled([
    collectTracksViaSpotifyUpcArtists(upcArtists, 3, ["US", "VN"]),
    ...chartCountries.map((country) =>
      fetchItunesRegionalChart(country, "track", 35)
    ),
  ]);

  let rawPool: MusicResultItem[] = [
    ...(upcRes.status === "fulfilled" ? upcRes.value : []),
    ...chartResList.flatMap((res) =>
      res.status === "fulfilled" ? res.value : []
    ),
  ];

  // Fallback to search only if UPC + RSS yielded fewer than 20 previewable tracks
  if (deduplicatePreviewTracks(rawPool).length < 20) {
    const searchSettled = await Promise.allSettled([
      ...popularPicks.slice(0, 3).map((artist) =>
        searchItunesTracks(artist, 10, { country: "US" })
      ),
      searchMusicEntities(popularPicks[0] ?? "top hits", "track", 10).then(
        (res) => res.items
      ),
    ]);
    rawPool = [
      ...rawPool,
      ...searchSettled.flatMap((res) =>
        res.status === "fulfilled" ? res.value : []
      ),
    ];
  }

  const pool = deduplicatePreviewTracks(rawPool);
  const modeLabel =
    blendedTasteNames.length > 0
      ? "Thử thách Ngẫu nhiên (Theo Gu)"
      : "Thử thách Ngẫu nhiên";

  return { pool, modeLabel };
}

async function generateArtistPool(
  config: ChallengeConfig,
  recentTrackIds: string[]
): Promise<{ targets: MusicResultItem[]; pool: MusicResultItem[]; modeLabel: string }> {
  const artistName = config.artist?.name?.trim();
  const artistId = config.artist?.id?.trim();
  if (!artistName) {
    throw new ChallengePoolError("Vui lòng chọn một nghệ sĩ để bắt đầu.");
  }

  const rawInputKey = normalizeArtistKey(artistName);
  let canonicalName = artistName;
  let upcTracks: MusicResultItem[] = [];

  if (isSpotifyConfigured()) {
    const resolved = await resolveSpotifyArtistUpcs({
      artistId,
      artistName,
      maxReleases: 10,
    });
    canonicalName = resolved.canonicalArtistName || artistName;
    if (resolved.upcs.length > 0) {
      upcTracks = await lookupItunesSongsByUpcs(resolved.upcs, ["US", "VN"]);
    }
  }

  const canonicalKey = normalizeArtistKey(canonicalName);

  const isStrictArtistMatch = (item: MusicResultItem) => {
    const subKey = normalizeArtistKey(item.subtitle);
    const featKey = normalizeArtistKey(item.featuredTrack?.artistName ?? "");
    return (
      subKey === canonicalKey ||
      featKey === canonicalKey ||
      subKey === rawInputKey ||
      featKey === rawInputKey ||
      (canonicalKey.length >= 3 &&
        (subKey.includes(canonicalKey) || featKey.includes(canonicalKey))) ||
      (rawInputKey.length >= 3 &&
        (subKey.includes(rawInputKey) || featKey.includes(rawInputKey)))
    );
  };

  // Tracks fetched directly from the artist's own Spotify UPC releases belong to that artist
  // (only exclude generic multi-artist "Various Artists" compilations)
  const cleanUpcTracks = upcTracks.filter((item) => {
    const subKey = normalizeArtistKey(item.subtitle);
    if (subKey === "variousartists") return false;
    return true;
  });

  let matchedArtistTracks = deduplicatePreviewTracks(
    cleanUpcTracks.filter((item) => isStrictArtistMatch(item))
  );

  // If UPC releases had feature tracks/compilations under slightly stylized names, include cleanUpcTracks
  if (matchedArtistTracks.length < TOTAL_QUESTIONS && cleanUpcTracks.length > 0) {
    matchedArtistTracks = deduplicatePreviewTracks([
      ...matchedArtistTracks,
      ...cleanUpcTracks,
    ]);
  }

  // Optional 1-call /search fallback only if UPC path returned fewer than 10 songs
  if (matchedArtistTracks.length < TOTAL_QUESTIONS) {
    const isLikelyVn =
      /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i.test(
        canonicalName
      );
    const [searchRes] = await Promise.allSettled([
      searchItunesTracks(canonicalName, 20, {
        country: isLikelyVn ? "VN" : "US",
      }),
    ]);
    const searchTracks =
      searchRes.status === "fulfilled"
        ? deduplicatePreviewTracks(
            searchRes.value.filter((item) => isStrictArtistMatch(item))
          )
        : [];
    matchedArtistTracks = deduplicatePreviewTracks([
      ...matchedArtistTracks,
      ...searchTracks,
    ]);
  }

  if (matchedArtistTracks.length < 4) {
    throw new ChallengePoolError(
      `Nghệ sĩ "${canonicalName}" hiện có dưới 4 bài hát phát hành hỗ trợ nghe thử 30s nên chưa đủ tạo 4 đáp án A, B, C, D. Bạn hãy thử chọn nghệ sĩ khác nhé!`
    );
  }

  // Strictly pure tracks by this artist (4..10 questions when rookie artist has 4..9 tracks)
  const selectedTargets = selectTargetTracks(
    matchedArtistTracks,
    recentTrackIds,
    TOTAL_QUESTIONS
  );

  return {
    targets: selectedTargets,
    pool: matchedArtistTracks,
    modeLabel: `Nghệ sĩ: ${canonicalName}`,
  };
}

async function generateGenrePool(
  config: ChallengeConfig
): Promise<{ pool: MusicResultItem[]; modeLabel: string }> {
  const genreId = config.genre?.id;
  const genreMeta =
    DEEZER_GENRES.find((g) => g.id === genreId) ?? config.genre;

  if (!genreMeta || !genreMeta.id) {
    throw new ChallengePoolError("Vui lòng chọn một dòng nhạc để bắt đầu.");
  }

  const artistSeedList =
    GENRE_CHALLENGE_ARTISTS[genreMeta.id] ?? POPULAR_RANDOM_ARTISTS;
  const chosenArtists = pickRandomSample(artistSeedList, 6);
  const countries =
    genreMeta.id === 16 ? ["VN", "JP", "US"] : ["US", "VN"];

  let rawPool = await collectTracksViaSpotifyUpcArtists(
    chosenArtists,
    3,
    countries
  );

  // Fallback / enrichment via search if Spotify UPC yields too few tracks
  if (deduplicatePreviewTracks(rawPool).length < 18) {
    const defaultCountry = genreMeta.id === 16 ? "VN" : "US";
    const settled = await Promise.allSettled([
      ...chosenArtists.slice(0, 4).map((artist) =>
        searchItunesTracks(artist, 10, { country: defaultCountry })
      ),
      searchMusicEntities(genreMeta.name, "track", 10).then((r) => r.items),
    ]);
    rawPool = [
      ...rawPool,
      ...settled.flatMap((res) => (res.status === "fulfilled" ? res.value : [])),
    ];
  }

  const pool = deduplicatePreviewTracks(rawPool);

  return {
    pool,
    modeLabel: `Dòng nhạc: ${genreMeta.labelVi}`,
  };
}

function getEraBucketForYear(
  year: number
): keyof typeof ERA_CHALLENGE_ARTISTS {
  if (year >= 2020) return "2020s";
  if (year >= 2010) return "2010s";
  if (year >= 2000) return "2000s";
  if (year >= 1990) return "1990s";
  if (year >= 1980) return "1980s";
  return "1970s";
}

function getDecadeRange(decadeValue: string): [number, number] | null {
  switch (decadeValue) {
    case "2020s":
      return [2020, 2026];
    case "2010s":
      return [2010, 2019];
    case "2000s":
      return [2000, 2009];
    case "1990s":
      return [1990, 1999];
    case "1980s":
      return [1980, 1989];
    case "1970s":
      return [1970, 1979];
    default:
      return null;
  }
}

async function generateYearPool(
  config: ChallengeConfig
): Promise<{ pool: MusicResultItem[]; modeLabel: string }> {
  const yearFilter = config.yearFilter;
  if (!yearFilter?.value) {
    throw new ChallengePoolError("Vui lòng chọn thập niên hoặc nhập năm phát hành.");
  }

  let startYear = 2020;
  let endYear = 2026;
  let exactYear: number | null = null;

  if (yearFilter.kind === "decade") {
    const range = getDecadeRange(yearFilter.value);
    if (!range) {
      throw new ChallengePoolError("Thập niên không hợp lệ.");
    }
    [startYear, endYear] = range;
  } else {
    const parsed = Number(yearFilter.value);
    if (!Number.isInteger(parsed) || parsed < 1970 || parsed > 2026) {
      throw new ChallengePoolError("Vui lòng nhập năm hợp lệ trong khoảng 1970–2026.");
    }
    exactYear = parsed;
    startYear = parsed;
    endYear = parsed;
  }

  const bucketKey = getEraBucketForYear(exactYear ?? startYear);
  const eraArtists = pickRandomSample(ERA_CHALLENGE_ARTISTS[bucketKey], 5);

  let rawTracks: MusicResultItem[] = [];
  if (isSpotifyConfigured()) {
    const spYearQuery = exactYear
      ? `year:${exactYear}`
      : `year:${startYear}-${endYear}`;
    const [albumUpcs, eraUpcTracks] = await Promise.allSettled([
      resolveSpotifyQueryAlbumUpcs(spYearQuery, 10),
      collectTracksViaSpotifyUpcArtists(eraArtists, 3, ["US", "VN"]),
    ]);
    const yearAlbumTracks =
      albumUpcs.status === "fulfilled" && albumUpcs.value.length > 0
        ? await lookupItunesSongsByUpcs(albumUpcs.value, ["US", "VN"])
        : [];
    rawTracks = [
      ...yearAlbumTracks,
      ...(eraUpcTracks.status === "fulfilled" ? eraUpcTracks.value : []),
    ];
  }

  if (deduplicatePreviewTracks(rawTracks).length < 18) {
    const settled = await Promise.allSettled([
      ...eraArtists.slice(0, 4).map((artist, idx) =>
        searchItunesTracks(artist, 20, {
          country: idx === 0 && startYear >= 2000 ? "VN" : "US",
        })
      ),
      ...(startYear >= 2022 ? [fetchItunesRegionalChart("us", "track", 20)] : []),
    ]);
    rawTracks = [
      ...rawTracks,
      ...settled.flatMap((res) => (res.status === "fulfilled" ? res.value : [])),
    ];
  }

  const rawPool = deduplicatePreviewTracks(rawTracks);

  if (exactYear === null) {
    const inDecade = rawPool.filter((item) => {
      const yr = Number(item.releaseYear ?? "");
      return Number.isFinite(yr) && yr >= startYear && yr <= endYear;
    });
    const finalPool =
      inDecade.length >= 14
        ? inDecade
        : [
            ...inDecade,
            ...rawPool.filter(
              (item) =>
                !inDecade.some(
                  (d) =>
                    normalizeCanonicalSongKey(d.title) ===
                    normalizeCanonicalSongKey(item.title)
                )
            ),
          ];
    return {
      pool: finalPool,
      modeLabel: `Thập niên ${yearFilter.value}`,
    };
  }

  // Exact year: prioritize diff === 0 first, then +-1, then +-3, then same decade
  const diff0: MusicResultItem[] = [];
  const diff1: MusicResultItem[] = [];
  const diff3: MusicResultItem[] = [];
  const otherSameEra: MusicResultItem[] = [];

  for (const item of rawPool) {
    const yr = Number(item.releaseYear ?? "");
    if (!Number.isFinite(yr)) {
      otherSameEra.push(item);
      continue;
    }
    const diff = Math.abs(yr - exactYear);
    if (diff === 0) diff0.push(item);
    else if (diff <= 1) diff1.push(item);
    else if (diff <= 3) diff3.push(item);
    else otherSameEra.push(item);
  }

  const prioritized: MusicResultItem[] = [...diff0];
  if (prioritized.length < 14) prioritized.push(...diff1);
  if (prioritized.length < 14) prioritized.push(...diff3);
  if (prioritized.length < 14) prioritized.push(...otherSameEra);

  return {
    pool: prioritized,
    modeLabel: `Năm ${exactYear}`,
  };
}

export async function generateChallengeMatch(params: {
  config: ChallengeConfig;
  tasteProfile?: TasteProfile;
  recentTrackIds?: string[];
}): Promise<ChallengeStartResponse> {
  const { config, tasteProfile, recentTrackIds = [] } = params;
  const modeKey = buildChallengeModeKey(config);

  if (config.mode === "random") {
    const { pool, modeLabel } = await generateRandomPool(
      Boolean(config.useTasteProfile),
      tasteProfile
    );
    const targets = selectTargetTracks(pool, recentTrackIds, 1);
    const questions = buildQuestionList(targets, pool, true);
    return {
      questions,
      modeKey,
      modeLabel,
      totalQuestions: questions.length,
    };
  }

  if (config.curatedCategory === "artist") {
    const { targets, pool, modeLabel } = await generateArtistPool(
      config,
      recentTrackIds
    );
    const questions = buildQuestionList(targets, pool, false, 4);
    return {
      questions,
      modeKey,
      modeLabel,
      totalQuestions: questions.length,
    };
  }

  if (config.curatedCategory === "genre") {
    const { pool, modeLabel } = await generateGenrePool(config);
    const targets = selectTargetTracks(pool, recentTrackIds, 2);
    const questions = buildQuestionList(targets, pool, true);
    return {
      questions,
      modeKey,
      modeLabel,
      totalQuestions: questions.length,
    };
  }

  if (config.curatedCategory === "year") {
    const { pool, modeLabel } = await generateYearPool(config);
    const targets = selectTargetTracks(pool, recentTrackIds, 2);
    const questions = buildQuestionList(targets, pool, true);
    return {
      questions,
      modeKey,
      modeLabel,
      totalQuestions: questions.length,
    };
  }

  throw new ChallengePoolError("Chế độ thử thách không hợp lệ.");
}
