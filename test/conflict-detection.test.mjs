// Executable spec for cross-branch conflict detection (v2.1).
// These tests define the expected API and behavior of detectConflicts.
// The feature is implemented in src/core/conflicts.mjs.

import { describe, it, expect } from "vitest";
import { detectConflicts } from "../src/core/conflicts.mjs";

describe("detectConflicts", () => {
  it("detects a file touched by both branches", () => {
    const branchA = [{ path: "src/shared/config.ts", fileDomain: "Shared" }];
    const branchB = [{ path: "src/shared/config.ts", fileDomain: "Shared" }];

    const conflicts = detectConflicts(branchA, branchB, ["feature/auth", "feature/billing"]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].path).toBe("src/shared/config.ts");
    expect(conflicts[0].branches).toEqual(expect.arrayContaining(["feature/auth", "feature/billing"]));
  });

  it("reports no conflict when branches touch different files", () => {
    const branchA = [{ path: "src/auth/login.ts", fileDomain: "Identity" }];
    const branchB = [{ path: "src/billing/invoice.ts", fileDomain: "Billing" }];

    expect(detectConflicts(branchA, branchB)).toHaveLength(0);
  });

  it("detects multiple conflicts when several files overlap", () => {
    const branchA = [
      { path: "src/shared/config.ts",  fileDomain: "Shared" },
      { path: "src/shared/logger.ts",  fileDomain: "Shared" },
      { path: "src/auth/login.ts",     fileDomain: "Identity" },
    ];
    const branchB = [
      { path: "src/shared/config.ts",  fileDomain: "Shared" },
      { path: "src/shared/logger.ts",  fileDomain: "Shared" },
      { path: "src/billing/invoice.ts", fileDomain: "Billing" },
    ];

    const conflicts = detectConflicts(branchA, branchB, ["feature/auth", "feature/billing"]);
    expect(conflicts).toHaveLength(2);
    expect(conflicts.map((c) => c.path)).toEqual([
      "src/shared/config.ts",
      "src/shared/logger.ts",
    ]);
  });

  it("handles empty branch action lists without error", () => {
    expect(detectConflicts([], [])).toHaveLength(0);
    expect(detectConflicts([], [{ path: "src/x.ts", fileDomain: "X" }])).toHaveLength(0);
    expect(detectConflicts([{ path: "src/x.ts", fileDomain: "X" }], [])).toHaveLength(0);
  });

  it("output is deterministic: sorted by path", () => {
    const branchA = [
      { path: "src/z/file.ts", fileDomain: "Z" },
      { path: "src/a/file.ts", fileDomain: "A" },
    ];
    const branchB = [
      { path: "src/z/file.ts", fileDomain: "Z" },
      { path: "src/a/file.ts", fileDomain: "A" },
    ];

    const conflicts = detectConflicts(branchA, branchB);
    expect(conflicts[0].path).toBe("src/a/file.ts");
    expect(conflicts[1].path).toBe("src/z/file.ts");
  });

  it("uses default branch names when none are provided", () => {
    const branchA = [{ path: "src/x.ts", fileDomain: "X" }];
    const branchB = [{ path: "src/x.ts", fileDomain: "X" }];

    const conflicts = detectConflicts(branchA, branchB);
    expect(conflicts[0].branches).toEqual(["branch-a", "branch-b"]);
  });
});
