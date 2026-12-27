// Following an artist: shown at once, sent to the backend, and put back if the backend refuses.
import { router } from "expo-router";

import { ApiError, followArtist } from "./api";
import { useCatalog, type Artist } from "./catalog";
import { useSession } from "./session";

/** Follows or stops following. A guest is sent to log in instead, and the result is false. */
export function toggleFollowArtist(artist: Pick<Artist, "creatorId" | "isFollowing">, onError: (message: string) => void): boolean {
  if (!useSession.getState().user) {
    router.push("/login");
    return false;
  }
  const next = !artist.isFollowing;
  const catalog = useCatalog.getState();
  catalog.setFollowing(artist.creatorId, next);
  followArtist(artist.creatorId, next)
    .then((result) => useCatalog.getState().setFollowing(artist.creatorId, result.following, result.followers))
    .catch((error: unknown) => {
      useCatalog.getState().setFollowing(artist.creatorId, !next);
      onError(error instanceof ApiError ? error.message : "Could not update. Try again.");
    });
  return true;
}
