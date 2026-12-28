import { defaultUserIdFromParts, resolveUserId } from "../src/mcp/userId.js";

describe("MCP default user id", () => {
  test("reads user_id from the connector URL query", () => {
    expect(defaultUserIdFromParts({ user_id: "browser-id" }, undefined)).toBe("browser-id");
  });

  test("falls back to the x-axiom-user-id header", () => {
    expect(defaultUserIdFromParts({}, "header-id")).toBe("header-id");
  });

  test("stays empty when the connector has no id", () => {
    expect(defaultUserIdFromParts({}, undefined)).toBeUndefined();
  });

  test("tool user_id wins over the connector default", () => {
    expect(resolveUserId("tool-id", "url-id")).toBe("tool-id");
    expect(resolveUserId(undefined, "url-id")).toBe("url-id");
  });
});
