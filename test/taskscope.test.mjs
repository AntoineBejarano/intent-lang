import { describe, it, expect } from "vitest";
import { resolveTaskScope } from "../src/core/taskscope.mjs";

// Shared action list: 2 Identity, 1 Billing → inferred majority = Identity
const actions = [
  { fileDomain: "Identity" },
  { fileDomain: "Identity" },
  { fileDomain: "Billing" },
];

describe("resolveTaskScope", () => {
  it("CLI override has highest priority over all other sources", () => {
    const result = resolveTaskScope({
      scopeOverride: "Billing",
      prBody: "INTENT-SCOPE: Identity",
      actions,
    });
    expect(result.domain).toBe("Billing");
    expect(result.source).toBe("cli_override");
  });

  it("PR header takes priority over inference", () => {
    const result = resolveTaskScope({
      prBody: "INTENT-SCOPE: Billing\n\nSome description",
      actions, // majority is Identity
    });
    expect(result.domain).toBe("Billing");
    expect(result.source).toBe("pr_header");
  });

  it("infers the majority domain from modified files", () => {
    const result = resolveTaskScope({ actions });
    expect(result.domain).toBe("Identity"); // 2 vs 1
    expect(result.source).toBe("inferred");
  });

  it("breaks inference ties lexicographically (ascending)", () => {
    const tied = [
      { fileDomain: "Billing" },
      { fileDomain: "Auth" },
    ];
    const result = resolveTaskScope({ actions: tied });
    expect(result.domain).toBe("Auth"); // "Auth" < "Billing"
    expect(result.source).toBe("inferred");
  });

  it("extracts INTENT-TAGS from PR body", () => {
    const result = resolveTaskScope({
      prBody: "INTENT-SCOPE: Identity\nINTENT-TAGS: intentional-cross-domain, experimental",
      actions,
    });
    expect(result.tags).toEqual(["intentional-cross-domain", "experimental"]);
  });

  it("returns unknown when no source produces a scope and actions is empty", () => {
    const result = resolveTaskScope({ actions: [] });
    expect(result.domain).toBeNull();
    expect(result.source).toBe("unknown");
  });

  it("ignores malformed domain: labels (empty name after colon)", () => {
    const result = resolveTaskScope({
      labels: ["bug", "enhancement", "domain:"], // "domain:" has no name
      actions,
    });
    expect(result.source).not.toBe("issue_label");
  });

  it("slash command in PR body resolves scope correctly", () => {
    const result = resolveTaskScope({
      prBody: "Fixes #123\n\n/intent scope Messaging",
      actions,
    });
    expect(result.domain).toBe("Messaging");
    expect(result.source).toBe("slash_command");
  });
});
