import { expect, it } from "bun:test";
import { isWallet, keccak256 } from "../../../src/features/money/wallet-address.ts";

it("makes the Keccak-256 that is published, and not the SHA3-256", () => {
  for (const [text, hash] of [
    ["", "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470"],
    ["abc", "4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45"],
    ["The quick brown fox jumps over the lazy dog", "4d741b6f1eb29cb2a9b9911c82f56fa8d73b04959d3d9d222895df6c0b28aa15"],
  ] as const)
    expect(keccak256(text), text).toBe(hash);
  // Around the end of a block, where the padding needs one byte, two, or a block of its own.
  expect(new Set([135, 136, 137].map(length => keccak256("a".repeat(length)))).size).toBe(3);
});

it("takes every address EIP-55 is published with", () => {
  for (const address of [
    "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
    "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
    "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
    "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb",
    "0x52908400098527886E0F7030069857D2E4169EE7",
    "0x8617E340B3D01FA5F11F306F4090FD50E238070D",
    "0xde709f2102306220921060314715629080e2fb77",
    "0x27b1fdb04752bbc536007a920d24acb045561c26",
  ])
    expect(isWallet(address), address).toBe(true);
});

it("turns down a slip in an address with a checksum, and what is no address", () => {
  const good = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
  // One number changed, two that swapped places, and one letter's size.
  for (const slip of [
    good.replace("6053", "6054"),
    good.replace("6053", "0653"),
    good.replace("aAeb", "aaeb"),
    good.slice(0, -1) + "D",
  ])
    expect(isWallet(slip), slip).toBe(false);
  for (const wrong of [
    "",
    good.slice(2),
    good + "0",
    good.slice(0, -1),
    "0X" + good.slice(2),
    "0x" + "0".repeat(40),
    good.replace("5", "g"),
    good + "\n",
  ])
    expect(isWallet(wrong), wrong).toBe(false);
  // All small, or all capitals, there is nothing to check it by.
  expect([isWallet(good.toLowerCase()), isWallet("0x" + good.slice(2).toUpperCase())]).toEqual([true, true]);
});
