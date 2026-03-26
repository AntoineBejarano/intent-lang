import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePolicy } from "../src/intent/parser-policy.mjs";
import { evaluate } from "../src/core/evaluate.mjs";

const POLICY_SRC = readFileSync(join(import.meta.dirname, "fixtures/default.intent"), "utf-8");
const policySpec = parsePolicy(POLICY_SRC);

function makeAction(overrides) {
  return { kind: "ModifyFile", path: "app/auth/login.ts", fileDomain: "Identity", hunks: [], ...overrides };
}

describe("evaluation edge cases", () => {
  it("does NOT trigger CrossDomainTouch when task.domain is null", () => {
    // Regression: without task.domain != null guard in predicate, any mapped file
    // would trigger CrossDomainTouch against null, producing a false positive.
    const actions = [makeAction({ fileDomain: "Billing", path: "app/billing/x.ts" })];
    const task = { domain: null, tags: [], source: "unknown" };
    const result = evaluate({ policySpecs: [policySpec], actions, task });

    const cross = result.violations.find((v) => v.code === "CrossDomainTouch");
    expect(cross).toBeUndefined();
    expect(result.status).toBe("warn"); // warn, not pass, because scope is unknown
  });

  it("produces no violations and status pass for an empty action list", () => {
    const task = { domain: "Identity", tags: [], source: "pr_header" };
    const result = evaluate({ policySpecs: [policySpec], actions: [], task });
    expect(result.violations).toHaveLength(0);
    expect(result.status).toBe("pass");
  });

  it("produces exactly one CrossDomainTouch for the single out-of-scope file", () => {
    const actions = [
      makeAction({ fileDomain: "Identity", path: "app/auth/a.ts" }),
      makeAction({ fileDomain: "Identity", path: "app/auth/b.ts" }),
      makeAction({ fileDomain: "Billing",  path: "app/billing/c.ts" }),
    ];
    const task = { domain: "Identity", tags: [], source: "inferred" };
    const result = evaluate({ policySpecs: [policySpec], actions, task });

    const cross = result.violations.filter((v) => v.code === "CrossDomainTouch");
    expect(cross).toHaveLength(1);
    expect(cross[0].evidence.path).toBe("app/billing/c.ts");
  });

  it("evaluation is deterministic: same inputs produce identical JSON output", () => {
    const actions = [
      makeAction({ fileDomain: null,      path: "z/unmapped.ts" }),
      makeAction({ fileDomain: "Billing", path: "a/billing.ts" }),
    ];
    const task = { domain: "Identity", tags: [], source: "pr_header" };

    const r1 = JSON.stringify(evaluate({ policySpecs: [policySpec, policySpec], actions, task }).violations);
    const r2 = JSON.stringify(evaluate({ policySpecs: [policySpec, policySpec], actions, task }).violations);
    expect(r1).toBe(r2);
  });

  it("bypass on warn-severity violation keeps effective severity as warn", () => {
    const warnPolicy = parsePolicy(`intent 2.0
policy Test {
  violation WarnRule confidence high {
    when action.kind == "ModifyFile" && file.domain != null && task.domain != null && file.domain != task.domain
    severity warn
    message "Warning only"
    except_when tagged "intentional-cross-domain"
  }
}`);
    const actions = [makeAction({ fileDomain: "Billing", path: "app/billing/x.ts" })];
    const task = { domain: "Identity", tags: ["intentional-cross-domain"], source: "pr_header" };
    const result = evaluate({ policySpecs: [warnPolicy], actions, task });

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].severity).toBe("warn");
    expect(result.violations[0].bypassed).toBeTruthy();
    expect(result.status).toBe("warn");
  });
});
