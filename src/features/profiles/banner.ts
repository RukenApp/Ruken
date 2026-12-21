import { BANNER_KEY } from "../games/games.ts";
import { photoKeyFor, type PhotoContentType } from "./photo.ts";

export function bannerKeyFor(random: string, type: PhotoContentType) {
  const key = photoKeyFor(random, type).replace("photos/", "pages/banners/");
  if (!BANNER_KEY.test(key)) throw new Error("Invalid banner key");
  return key;
}

export function bannerUrl(key: string | null) {
  return key && BANNER_KEY.test(key) ? "/media/" + key : null;
}
