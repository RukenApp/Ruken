import { checkPass, makePass, newPassId, PASS_LIFE_MS, PASS_MIN_LEFT_MS } from "./pass.ts";
import type { PassOwner, PlayRepository } from "./ports.ts";

// A pass is stable for one person and one pull. Only its random id goes into the signed URL.
export async function passFor(
  repository: PlayRepository,
  owner: PassOwner,
  publicId: string,
  connect: string[],
  secret: string,
  nowMs: number,
) {
  const existing = await repository.reusablePass(owner, new Date(nowMs + PASS_MIN_LEFT_MS));
  const id = existing?.id ?? newPassId();
  const expiresAt = existing?.expiresAt ?? new Date(nowMs + PASS_LIFE_MS);
  const threads = await repository.usesThreads(owner.pullId);
  const pass = makePass(
    { id, game: publicId, pull: owner.pullId, connect, ...(threads && { threads }), expiresAtMs: expiresAt.getTime() },
    secret,
  );
  if (!checkPass(pass, secret, nowMs)) throw new Error("Invalid play pass claims.");
  if (!existing) await repository.addPass({ ...owner, id, madeAt: new Date(nowMs), expiresAt });
  return { id, pass, threads };
}
