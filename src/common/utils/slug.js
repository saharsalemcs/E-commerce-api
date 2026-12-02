import slugify from "slugify";

// `slugify` turns Arabic letters into Latin ones, and `strict` then removes
// every character that is still not a Latin letter, a digit or a space. A text
// with nothing left (for example "!!!", an emoji, or Japanese text) gives an
// empty slug.
const toSlug = (text) => slugify(text, { lower: true, strict: true });

// Lets validation ask "will this text give a usable slug?" without throwing.
// It uses the same `toSlug` as `generateSlug`, so the two can never disagree.
export const canGenerateSlug = (text) => toSlug(text) !== "";

// Validation (Zod) rejects texts that give an empty slug, so reaching the throw
// below means that check was skipped: a bug on our side, not bad client input.
// That is why it is a plain Error (500) and not an AppError (400).
export const generateSlug = (text) => {
  const slug = toSlug(text);

  if (slug === "") {
    throw new Error(
      "Cannot generate a slug: the text has no letters or digits",
    );
  }

  return slug;
};
