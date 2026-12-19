import { rememberPress, takePress } from "../../lib/sign-in-press.ts";
export { rememberPress, takePress } from "../../lib/sign-in-press.ts";

export function shareTargets(message: string, url: string) {
  const both = encodeURIComponent(message + " " + url);
  return {
    text: "sms:?&body=" + both,
    whatsapp: "https://wa.me/?text=" + both,
    instagram: "https://www.instagram.com/direct/inbox/",
    x: "https://x.com/intent/post?text=" + encodeURIComponent(message) + "&url=" + encodeURIComponent(url),
    email: "mailto:?body=" + both,
    discord: "https://discord.com/channels/@me",
    facebook: "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url),
    reddit: "https://www.reddit.com/submit?url=" + encodeURIComponent(url) + "&title=" + encodeURIComponent(message),
  };
}

export function destination(fallback: string) {
  const press = takePress();
  if (!press || press.address !== fallback) return fallback;
  if (["like", "save", "repost", "follow", "wishlist", "more"].includes(press.kind)) rememberPress(press.game, press.kind, press.address);
  if (press.kind === "you") return "/me";
  return press.kind === "play" && press.game ? "/play/" + encodeURIComponent(press.game) : press.address;
}

export function shareVia(key: string, message: string, link: string) {
  const targets = shareTargets(message, link);
  const target = targets[key as keyof typeof targets];
  if (!target) return;
  if (key === "instagram" || key === "discord") {
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    void navigator.clipboard?.writeText(link).then(
      () => {
        if (popup) popup.location.replace(target);
        else location.assign(target);
      },
      () => popup?.close(),
    );
    if (!navigator.clipboard) popup?.close();
  } else window.open(target, "_blank", "noopener,noreferrer");
}
