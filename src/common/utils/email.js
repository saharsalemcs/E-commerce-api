import { Resend } from "resend";
import config from "../../config/index.js";

const resend = new Resend(config.email.resendApiKey);

export const sendEmail = async ({ to, subject, text, html }) => {
  const { data, error } = await resend.emails.send({
    from: config.email.from,
    to,
    subject,
    text,
    html,
  });

  if (error) {
    throw new Error("Email could not be sent", { cause: error });
  }

  return data;
};
