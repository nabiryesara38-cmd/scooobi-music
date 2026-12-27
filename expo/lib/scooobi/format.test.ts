import { expect, test } from "bun:test";

import { freshFinds, greeting, mergeCredits, sleepLabel, upcoming, shareLink, shareLyricLines, lyricIndexAt, canWatchVideos, splashRemaining, formatPrice, isPremium, sleepDue, formatTime, isOldEnough, parseBirthDate, pickNext, recommend, songIdOf, trackIdOf } from "./format";

test("time reads as minutes and padded seconds", () => {
  expect(formatTime(134)).toBe("2:14");
  expect(formatTime(5)).toBe("0:05");
  expect(formatTime(Number.NaN)).toBe("0:00");
});

test("track ids map to backend song ids and back", () => {
  const uuid = "1139678e-2927-4b4f-9700-1daa869b9885";
  expect(songIdOf(`b_${uuid}`)).toBe(uuid);
  expect(trackIdOf(uuid)).toBe(`b_${uuid}`);
  expect(songIdOf("t0")).toBeUndefined();
});

test("queued songs play before the rest of the list", () => {
  const next = pickNext({ current: "a", queue: ["q"], sequence: ["a", "b"], sequenceIndex: 0, pool: ["a", "b", "c"], shuffle: false });
  expect(next).toEqual({ id: "q", queue: [], sequenceIndex: 0 });
});

test("a list plays in order, then continues with the catalogue", () => {
  const base = { queue: [], sequence: ["a", "b"], pool: ["a", "b", "c"], shuffle: false };
  expect(pickNext({ ...base, current: "a", sequenceIndex: 0 }).id).toBe("b");
  expect(pickNext({ ...base, current: "b", sequenceIndex: 1 })).toEqual({ id: "c", queue: [], sequenceIndex: -1 });
});

test("shuffle never repeats the song that just played", () => {
  const next = pickNext({ current: "a", queue: [], sequence: ["a", "b", "c"], sequenceIndex: 0, pool: [], shuffle: true, random: () => 0 });
  expect(next.id).toBe("b");
});

const songs = [
  { id: "a1", artistId: "a", genre: "Dancehall", plays: 10 },
  { id: "a2", artistId: "a", genre: "Dancehall", plays: 5 },
  { id: "b1", artistId: "b", genre: "Dancehall", plays: 900 },
  { id: "c1", artistId: "c", genre: "Gospel", plays: 5000 },
];

test("a listener with no history gets no personal picks", () => {
  expect(recommend({ tracks: songs, recent: [], liked: [] })).toEqual([]);
});

test("picks follow the artists and genres the listener plays, never an unrelated genre", () => {
  const picks = recommend({ tracks: songs, recent: ["a1"], liked: [] });
  expect(picks).toEqual([{ id: "a2", reason: "artist" }, { id: "b1", reason: "genre" }]);
});

test("a liked song pulls its artist to the front", () => {
  const picks = recommend({ tracks: songs, recent: ["a1"], liked: ["b1"] });
  expect(picks[0].id).toBe("b1");
});

test("birth dates are read as day/month/year and impossible dates are refused", () => {
  expect(parseBirthDate("7/3/2001")).toBe("2001-03-07");
  expect(parseBirthDate("31/02/2001")).toBeNull();
  expect(parseBirthDate("2001-03-07")).toBeNull();
});

test("sign-up needs a listener aged 13 or over", () => {
  const today = new Date(2026, 11, 21);
  expect(isOldEnough("2013-12-21", today)).toBe(true);
  expect(isOldEnough("2013-12-22", today)).toBe(false);
});

test("videos need a running plan that includes video", () => {
  const now = Date.parse("2026-12-21T00:00:00Z");
  expect(canWatchVideos(null, now)).toBe(false);
  expect(canWatchVideos({ plan: "Scooobi Free", plan_expires_at: null, entitlements: { videos: true } }, now)).toBe(false);
  expect(canWatchVideos({ plan: "Premium", plan_expires_at: "2027-01-01T00:00:00Z", entitlements: { videos: true } }, now)).toBe(true);
  expect(canWatchVideos({ plan: "Premium", plan_expires_at: "2026-12-01T00:00:00Z", entitlements: { videos: true } }, now)).toBe(false);
  expect(canWatchVideos({ plan: "Premium", plan_expires_at: null, entitlements: { videos: false } }, now)).toBe(false);
});

test("the Premium button hides only for a running paid plan", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  expect(isPremium(null, now)).toBe(false);
  expect(isPremium({ plan: "Scooobi Free", plan_expires_at: null }, now)).toBe(false);
  expect(isPremium({ plan: "Premium Individual", plan_expires_at: "2027-02-01T00:00:00Z" }, now)).toBe(true);
  expect(isPremium({ plan: "Premium Individual", plan_expires_at: "2026-12-01T00:00:00Z" }, now)).toBe(false);
});

test("plan prices are shown with their currency", () => {
  expect(formatPrice(9900, "UGX")).toBe("UGX 9,900");
});

test("the sleep timer stops the music once its time has come", () => {
  expect(sleepDue(null, 1000)).toBe(false);
  expect(sleepDue(2000, 1000)).toBe(false);
  expect(sleepDue(1000, 1000)).toBe(true);
});

test("the launch screen stays for at least three seconds", () => {
  expect(splashRemaining(1000, 1000)).toBe(3000);
  expect(splashRemaining(1000, 2200)).toBe(1800);
  expect(splashRemaining(1000, 4000)).toBe(0);
  expect(splashRemaining(1000, 9000)).toBe(0);
});

test("the home greeting follows the time of day", () => {
  expect(greeting(8)).toBe("Good morning");
  expect(greeting(14)).toBe("Good afternoon");
  expect(greeting(22)).toBe("Good evening");
  expect(greeting(2)).toBe("Good evening");
});

test("fresh finds are new songs, least played first", () => {
  const tracks = [
    { id: "old", releaseDate: "2020-01-01", plays: 0 },
    { id: "hit", releaseDate: "2026-12-01", plays: 900 },
    { id: "quiet", releaseDate: "2026-11-01", plays: 3 },
  ];
  expect(freshFinds(tracks, 2, 2).map((t) => t.id)).toEqual(["quiet", "hit"]);
});

test("the sung lyric line is the last timed line that has started", () => {
  const lines = [{ t: 0 }, { t: 1.84 }, { t: null }, { t: 3.42 }];
  expect(lyricIndexAt(lines, 0)).toBe(0);
  expect(lyricIndexAt(lines, 2)).toBe(1);
  expect(lyricIndexAt(lines, 3.42)).toBe(3);
  expect(lyricIndexAt(lines, 500)).toBe(3);
});

test("no lyric line is marked before the first one starts or when none is timed", () => {
  expect(lyricIndexAt([{ t: 5 }, { t: 9 }], 2)).toBe(-1);
  expect(lyricIndexAt([{ t: null }, { t: null }], 40)).toBe(-1);
  expect(lyricIndexAt([], 40)).toBe(-1);
});

test("a shared song links to its album, an episode to its show, a single to its artist", () => {
  const site = "https://www.scooobi.com";
  expect(shareLink(site, { albumId: "abc", artistId: "b-zaga" })).toBe("https://www.scooobi.com/album/b-abc");
  expect(shareLink(site, { albumId: null, artistId: "", showId: "s1" })).toBe("https://www.scooobi.com/podcasts/s1");
  expect(shareLink(site, { albumId: null, artistId: "b-zaga" })).toBe("https://www.scooobi.com/artist/b-zaga");
  expect(shareLink(site, { albumId: null, artistId: "" })).toBe(site);
});

test("a lyrics card shows four lines from the one being sung", () => {
  const lines = [0, 2, 4, 6, 8, 10].map((t) => ({ t }));
  expect(shareLyricLines(lines, 0).map((l) => l.t)).toEqual([0, 2, 4, 6]);
  expect(shareLyricLines(lines, 5).map((l) => l.t)).toEqual([4, 6, 8, 10]);
  expect(shareLyricLines(lines, 99).map((l) => l.t)).toEqual([4, 6, 8, 10]);
  expect(shareLyricLines([{ t: null }, { t: null }], 30).length).toBe(2);
});

test("credits list each person once with all their roles, the main artist first", () => {
  expect(mergeCredits("Zaga Magic", [{ name: "Kato", role: "Producer" }, { name: "kato", role: "Writer" }, { name: "Zaga Magic", role: "Writer" }])).toEqual([
    { name: "Zaga Magic", roles: ["Main artist", "Writer"] },
    { name: "Kato", roles: ["Producer", "Writer"] },
  ]);
  expect(mergeCredits("Zaga Magic", [])).toEqual([{ name: "Zaga Magic", roles: ["Main artist"] }]);
});

test("the sleep timer shows the minutes left, or that it waits for the end of the song", () => {
  expect(sleepLabel({ sleepAt: null, sleepAfterTrack: false }, 0)).toBe(null);
  expect(sleepLabel({ sleepAt: null, sleepAfterTrack: true }, 0)).toBe("End of song");
  expect(sleepLabel({ sleepAt: 15 * 60000, sleepAfterTrack: false }, 0)).toBe("15 min left");
  expect(sleepLabel({ sleepAt: 15 * 60000, sleepAfterTrack: false }, 60001)).toBe("14 min left");
  expect(sleepLabel({ sleepAt: 20000, sleepAfterTrack: false }, 0)).toBe("1 min left");
});

test("the queue plays before the rest of the list, and a queued song is not listed twice", () => {
  const base = { current: "b", queue: ["x", "d"], sequence: ["a", "b", "c", "d"], sequenceIndex: 1 };
  expect(upcoming({ ...base, shuffle: false })).toEqual({ queued: ["x", "d"], rest: ["c"] });
  expect(upcoming({ ...base, shuffle: true })).toEqual({ queued: ["x", "d"], rest: ["a", "c"] });
  expect(upcoming({ ...base, sequence: [], sequenceIndex: -1, shuffle: false })).toEqual({ queued: ["x", "d"], rest: [] });
});

test("after a queued song the list carries on from where it was", () => {
  const first = pickNext({ current: "b", queue: ["x"], sequence: ["a", "b", "c"], sequenceIndex: 1, pool: [], shuffle: false });
  expect(first).toEqual({ id: "x", queue: [], sequenceIndex: 1 });
  expect(pickNext({ current: "x", queue: [], sequence: ["a", "b", "c"], sequenceIndex: first.sequenceIndex, pool: [], shuffle: false }).id).toBe("c");
});
