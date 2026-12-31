import { expect, it } from "bun:test";
import { isEasyPassword } from "../../../src/features/accounts/easy-password.ts";

it("refuses what somebody guessing tries first", () => {
  for (const easy of [
    "password",
    "Password1!",
    "PASSWORD2026",
    "12345678",
    "87654321",
    "abcdefgh",
    "aaaaaaaa",
    "abcabcabc",
  ])
    expect(isEasyPassword(easy), easy).toBe(true);
  for (const easy of ["qwertyuiop", "iloveyou123", "ruken2026", "motdepasse", "contraseña1", "йцукенгш"])
    expect(isEasyPassword(easy), easy).toBe(true);
});

it("takes one of a person's own, however plain it looks", () => {
  for (const own of [
    "correct horse",
    "newpass1",
    "eight123",
    "a brand new horse",
    "dragon fruit pie",
    "sunshineandrain",
    "",
  ])
    expect(isEasyPassword(own), own).toBe(false);
});
