import dotenv from "dotenv";
import { z } from "zod";

// Load .env into process.env. This is the only place that does it.
dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]),
  PORT: z.coerce.number().int().min(1).max(65535),
  MONGODB_URI: z
    .string()
    .refine(
      (value) =>
        value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
      { message: "must start with mongodb:// or mongodb+srv://" },
    ),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  BODY_LIMIT: z.string().default("100kb"),
  //  number of proxies in front of the app (0 = none)
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // bcrypt cost factor; OWASP minimum is 10, each +1 doubles hashing time
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),

  JWT_SECRET: z.string(),

  JWT_EXPIRES_IN: z
    .string()
    .regex(
      /^[1-9]\d*(s|m|h|d)$/,
      "Use a number with a unit, e.g. 30m, 1h, 1d, 7d",
    ),

  // Base URL put in front of links sent by email. `localhost` is allowed.
  CLIENT_URL: z.url({
    protocol: /^https?$/,
    error: "must be an http:// or https:// URL",
  }),
  RESET_TOKEN_EXPIRES_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(60)
    .default(10),

  // Rate limits of the auth routes: requests allowed in one window, per IP
  // (password change: per user).
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(1440)
    .default(15),
  LOGIN_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  REGISTER_RATE_LIMIT: z.coerce.number().int().min(1).default(5),
  FORGOT_PASSWORD_RATE_LIMIT: z.coerce.number().int().min(1).default(3),
  RESET_PASSWORD_RATE_LIMIT: z.coerce.number().int().min(1).default(5),
  CHANGE_PASSWORD_RATE_LIMIT: z.coerce.number().int().min(1).default(5),

  // Maximum number of lines (different variants) in one cart.
  CART_MAX_LINES: z.coerce.number().int().min(1).max(200).default(50),

  RESEND_API_KEY: z
    .string()
    .startsWith("re_", { message: "must start with re_" }),
  EMAIL_FROM: z.string().min(1),

  ADMIN_NAME: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PHONE: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:");
  for (const issue of result.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

const env = result.data;

const config = Object.freeze({
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  port: env.PORT,
  db: Object.freeze({
    uri: env.MONGODB_URI,
  }),
  corsOrigins: Object.freeze(env.CORS_ORIGINS),
  bodyLimit: env.BODY_LIMIT,
  trustProxy: env.TRUST_PROXY,
  bcryptRounds: env.BCRYPT_ROUNDS,
  jwt: Object.freeze({
    jwtSecret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  }),
  clientUrl: env.CLIENT_URL,
  passwordReset: Object.freeze({
    tokenTtlMinutes: env.RESET_TOKEN_EXPIRES_MINUTES,
  }),
  authRateLimit: Object.freeze({
    windowMinutes: env.AUTH_RATE_LIMIT_WINDOW_MINUTES,
    login: env.LOGIN_RATE_LIMIT,
    register: env.REGISTER_RATE_LIMIT,
    forgotPassword: env.FORGOT_PASSWORD_RATE_LIMIT,
    resetPassword: env.RESET_PASSWORD_RATE_LIMIT,
    changePassword: env.CHANGE_PASSWORD_RATE_LIMIT,
  }),
  cart: Object.freeze({
    maxLines: env.CART_MAX_LINES,
  }),
  email: Object.freeze({
    resendApiKey: env.RESEND_API_KEY,
    from: env.EMAIL_FROM,
  }),
  admin: Object.freeze({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL,
    phone: env.ADMIN_PHONE,
    password: env.ADMIN_PASSWORD,
  }),
});

export default config;
