import { randomInt } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;

export const generateOrderNumber = (now = new Date()) => {
  const date = now.toISOString().slice(2, 10).replaceAll("-", "");

  const code = Array.from(
    { length: CODE_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join("");

  return `ORD-${date}-${code}`;
};
