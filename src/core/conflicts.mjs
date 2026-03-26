// Cross-branch conflict detection (v2.1 feature).
// Identifies files touched by more than one branch simultaneously,
// which may cause semantic conflicts invisible to individual PR evaluations.

/**
 * Detect files modified by both branch A and branch B.
 *
 * @param {Array<{path: string, fileDomain: string|null}>} actionsA - Actions from branch A
 * @param {Array<{path: string, fileDomain: string|null}>} actionsB - Actions from branch B
 * @param {string[]} [branchNames] - Optional branch names for reporting, e.g. ["feature/auth", "feature/billing"]
 * @returns {Array<{path: string, fileDomain: string|null, branches: string[]}>}
 */
export function detectConflicts(actionsA, actionsB, branchNames = []) {
  const nameA = branchNames[0] ?? "branch-a";
  const nameB = branchNames[1] ?? "branch-b";

  const pathsA = new Map(actionsA.map((a) => [a.path, a.fileDomain ?? null]));
  const conflicts = [];

  for (const action of actionsB) {
    if (pathsA.has(action.path)) {
      conflicts.push({
        path: action.path,
        fileDomain: action.fileDomain ?? null,
        branches: [nameA, nameB],
      });
    }
  }

  // Deterministic output: sort by path
  conflicts.sort((a, b) => a.path.localeCompare(b.path));
  return conflicts;
}
