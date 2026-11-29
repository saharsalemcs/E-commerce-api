// Escapes every character that has a special meaning in a regular expression,
// so that user input is matched as plain text.
// Without this, a search for ".*" would match everything, "(" would crash the
// query, and a crafted pattern could keep the database busy (ReDoS).
// `RegExp.escape` does the same, but it is not available in Node 22, which
// package.json still allows.
export const escapeRegex = (value) =>
  // "$&" in the replacement means "the matched character", so each special
  // character gets a backslash in front of it.
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
