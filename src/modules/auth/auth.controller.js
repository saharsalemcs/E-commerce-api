import { sendSuccess } from "../../common/utils/response.js";
import * as authService from "./auth.service.js";

export const registerController = async (req, res) => {
  const { user, token } = await authService.register(req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { user, token } });
};

export const loginController = async (req, res) => {
  const { user, token } = await authService.login(req.validated.body);

  sendSuccess(res, { statusCode: 200, data: { user, token } });
};

// POST /auth/forgot-password
export const forgotPasswordController = async (req, res) => {
  await authService.forgotPassword(req.validated.body.email);
  sendSuccess(res, {
    data: {
      message: "If that email is registered, a reset link has been sent.",
    },
  });
};

// POST /auth/reset-password
export const resetPasswordController = async (req, res) => {
  const { token, newPassword } = req.validated.body;
  await authService.resetPassword(token, newPassword);

  sendSuccess(res, {
    data: {
      message: "Password has been reset. Please log in with your new password.",
    },
  });
};
