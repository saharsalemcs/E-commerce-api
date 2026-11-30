import { ROLES } from "../../common/constants/roles.js";
import {
  generateResetToken,
  generateToken,
  hashResetToken,
} from "../../common/utils/token.js";
import { comparePassword, hashPassword } from "../../common/utils/password.js";
import { User } from "../users/user.model.js";
import AppError from "../../common/errors/AppError.js";
import config from "../../config/index.js";
import { sendEmail } from "../../common/utils/email.js";

// Compared against when the email is unknown, so both failures cost one bcrypt
// compare and response time does not reveal which emails are registered.
// Built with hashPassword so it always uses the configured cost factor.
const DUMMY_PASSWORD_HASH = await hashPassword("dummy-password-for-timing");

export const register = async ({ name, email, phone, password }) => {
  const passwordHash = await hashPassword(password);

  const user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role: ROLES.CUSTOMER,
  });

  const token = generateToken(user.id);

  return { user, token };
};

export const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+passwordHash");
  const isMatch = await comparePassword(
    password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!user || !isMatch) {
    throw new AppError("Invalid credentials.", 401);
  }

  if (!user.isActive) {
    throw new AppError("This account is deactivated.", 401);
  }

  const token = generateToken(user.id);

  return { user, token };
};

export const forgotPassword = async (email) => {
  // 1) Get user based on POSTed email
  const user = await User.findOne({ email });
  // always return the same success response whether or not the email exists
  if (!user || !user.isActive) return;

  // 2) Generate the random reset token
  const { plainResetToken, hash, expires } = generateResetToken();
  user.passwordResetTokenHash = hash;
  user.passwordResetExpiresAt = expires;
  await user.save();

  const resetUrl = `${config.clientUrl}/api/v1/auth/reset-password`;

  const message = [
    "Forgot your password? Send a POST request to:",
    resetUrl,
    "",
    "JSON body fields:",
    `token: ${plainResetToken}`,
    "newPassword: your new password",
    "passwordConfirm: the same new password",
    "",
    "If you didn't forget your password, please ignore this email.",
  ].join("\n");

  try {
    await sendEmail({
      to: user.email,
      subject: `your password reset token, valid for (${config.passwordReset.tokenTtlMinutes} min)`,
      text: message,
    });
  } catch (err) {
    console.error("Reset email failed:", err.cause ?? err);

    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    throw new AppError("Could not send the email. Try again later.", 500);
  }
};

export const resetPassword = async (plainToken, newPassword) => {
  // hash the token coming frm url
  const tokenHash = hashResetToken(plainToken);
  const passwordHash = await hashPassword(newPassword);

  const user = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
    },
    {
      $set: { passwordHash, passwordChangedAt: new Date() },
      $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 },
    },
    { returnDocument: "after" },
  );

  if (!user) {
    throw new AppError("Invalid or expired reset token", 400);
  }
};
