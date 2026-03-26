const REGEX_ESCAPE = /[.+^${}()|[\]\\]/g;

/**
 * Convert a glob pattern (as used in system.intent paths allow) to a RegExp.
 * Supports **, *, and ? wildcards.
 */
export function globToRegex(pattern) {
  let re = "";
  for (let i = 0; i < pattern.length; ) {
    const ch = pattern[i];
    if (ch === "*" && pattern[i + 1] === "*") {
      if (pattern[i + 2] === "/") {
        re += "(?:.+/)?";
        i += 3;
      } else {
        re += ".*";
        i += 2;
      }
    } else if (ch === "*") {
      re += "[^/]*";
      i++;
    } else if (ch === "?") {
      re += "[^/]";
      i++;
    } else {
      re += ch.replace(REGEX_ESCAPE, "\\$&");
      i++;
    }
  }
  return new RegExp(`^${re}$`);
}

/**
 * Resolve which domain a file belongs to.
 * Specificity is measured by path segment count (more segments = more specific).
 * Ties broken by string length, then by domain name (ASCII lexicographic).
 */
export function resolveDomain(filePath, domains) {
  let best = null;
  let bestSegments = -1;
  let bestLen = -1;

  for (const domain of domains) {
    for (const pattern of domain.allowGlobs) {
      // Compile regex once per pattern per iteration.
      if (!globToRegex(pattern).test(filePath)) continue;

      const segments = pattern.split("/").length;
      const len = pattern.length;

      if (
        segments > bestSegments ||
        (segments === bestSegments && len > bestLen) ||
        (segments === bestSegments && len === bestLen && domain.name < best)
      ) {
        best = domain.name;
        bestSegments = segments;
        bestLen = len;
      }
    }
  }
  return best;
}
