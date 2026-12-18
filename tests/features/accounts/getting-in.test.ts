import { expect, it } from "bun:test";
import { dialedNumber, rejectedCode } from "../../../src/features/accounts/getting-in.ts";
import { code } from "../../../src/lib/machines/code.ts";

it("adds the selected dialing code only to local numbers, even after pasting spaces", () => {
  expect(dialedNumber("+65", " +65 91234567 ")).toBe("+65 91234567");
  expect(dialedNumber("+65", " 91234567 ")).toBe("+65 91234567");
});

it.each(["failed", "short"])("keeps all six digits and allows retry after %s", (reason) => {
  const checking = code.create();
  checking.send("check");
  const result = rejectedCode(checking, "012345", 2, reason);
  expect(result).toMatchObject({ digits: "012345", reason, tries: 2 });
  expect(result.challenge.state).toBe("waiting");
  expect(result.challenge.send("check")).toBe("checking");
});

it("clears a wrong code and stops after three wrong guesses", () => {
  const checking = code.create();
  checking.send("check");
  const result = rejectedCode(checking, "012345", 2, "wrong");
  expect(result).toMatchObject({ digits: "", reason: "many", tries: 3 });
  expect(result.challenge.state).toBe("tooMany");
});
