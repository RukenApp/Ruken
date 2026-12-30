import { expect, it } from "bun:test";
import { deviceOf, sessionDetails, sessionLabel } from "../../../src/features/accounts/session-label.ts";
import { POST } from "../../../src/routes/api/accounts/settings/+server.ts";

it("labels new sessions with device and region only, and handles old user agents", () => {
  const request = new Request("https://example.test", { headers: { "user-agent": "Android 14 Mobile" } });
  const label = sessionLabel(request, { country: "US", regionCode: "IL" });
  expect(sessionDetails(label)).toEqual({ device: "phone", place: "IL, US" });
  expect(sessionDetails(null)).toEqual({ device: "computer", place: "" });
  expect(deviceOf("iPad")).toBe("tablet");
  expect(deviceOf("Android 15")).toBe("tablet");
  expect(deviceOf("Macintosh; Intel Mac OS X Mobile/15E148")).toBe("tablet");
  expect(deviceOf("iPhone")).toBe("phone");
  expect(sessionDetails("Mozilla/5.0 (Windows NT)")).toEqual({ device: "computer", place: "" });
});

it("lets someone suspended or leaving do nothing here but pick a language", async () => {
  const url = new URL("https://example.test/api/accounts/settings");
  for (const step of [
    "available",
    "name",
    "rename",
    "remove",
    "revoke",
    "others",
    "delete",
    "current",
    "password",
    "phone",
    "confirm",
    "forgot",
    "",
  ]) {
    const request = new Request(url, {
      headers: { origin: url.origin },
      method: "POST",
      body: JSON.stringify({ step, id: "one", handle: "mia", name: "Mia" }),
    });
    const answer = await POST({
      request,
      url,
      locals: { viewer: null, choiceOf: "someone", root: { auth: {} } },
      getClientAddress: () => "192.0.2.1",
    } as never);
    expect(answer.status, step).toBe(403);
  }
});

it("refuses signed-out and cross-origin settings writes before opening a repository", async () => {
  const url = new URL("https://example.test/api/accounts/settings");
  for (const [viewer, origin] of [
    [null, url.origin],
    [{}, "https://away.invalid"],
  ] as const) {
    const request = new Request(url, { headers: { origin }, method: "POST" });
    expect((await POST({ request, url, locals: { viewer, choiceOf: viewer && "someone" } } as never)).status).toBe(403);
  }
});
