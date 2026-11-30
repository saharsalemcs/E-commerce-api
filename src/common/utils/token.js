import jwt from "jsonwebtoken";
import config from "../../config/index.js";
import crypto from "crypto";

export function generateToken(userId) {
  const token = jwt.sign({ sub: userId.toString() }, config.jwt.jwtSecret, {
    algorithm: "HS256",
    expiresIn: config.jwt.expiresIn,
  });

  return token;
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwt.jwtSecret, { algorithms: ["HS256"] });
}

export const hashResetToken = (plainToken) =>
  crypto.createHash("sha256").update(plainToken).digest("hex");

export const generateResetToken = () => {
  const plainResetToken = crypto.randomBytes(32).toString("hex"); // plain!!

  return {
    plainResetToken,
    hash: hashResetToken(plainResetToken),
    expires: new Date(
      Date.now() + config.passwordReset.tokenTtlMinutes * 60 * 1000,
    ),
  };
};
