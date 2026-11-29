import { z } from "zod";
import { EGYPT_PHONE_REGEX } from "../src/common/validators/common.js";
import { newPasswordSchema } from "../src/modules/auth/auth.validation.js";
import config from "../src/config/index.js";
import { connectDB, disconnectDB } from "../src/config/database.js";
import { User } from "../src/modules/users/user.model.js";
import { ROLES } from "../src/common/constants/roles.js";
import { hashPassword } from "../src/common/utils/password.js";

const adminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(40, "Name must be at most 40 characters"),
  email: z.string().trim().toLowerCase().pipe(z.email("Invalid email address")),
  phone: z
    .string()
    .trim()
    .regex(EGYPT_PHONE_REGEX, "Invalid Egyptian phone number"),
  password: newPasswordSchema,
});

async function seedAdmin() {
  const parseResult = adminSchema.safeParse(config.admin);
  if (!parseResult.success) {
    const details = parseResult.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid admin config:\n${details}`);
  }

  const adminData = parseResult.data;

  await connectDB();
  await User.init();

  const existingAdmin = await User.findOne({ role: ROLES.ADMIN });
  if (existingAdmin) {
    console.log(
      `Admin already exists (${existingAdmin.email}). Nothing to do.`,
    );
    return;
  }

  const passwordHash = await hashPassword(adminData.password);
  try {
    await User.create({
      name: adminData.name,
      email: adminData.email,
      phone: adminData.phone,
      passwordHash,
      role: ROLES.ADMIN,
    });
    console.log(`Admin: ${adminData.email} created successfully!`);
  } catch (err) {
    if (err.code !== 11000) throw err;

    const existingUser = await User.findOne({ email: adminData.email });
    if (existingUser?.role === ROLES.ADMIN) {
      console.log(
        `Admin already exists (${existingUser.email}). Nothing to do.`,
        { cause: err },
      );
    } else if (existingUser) {
      throw new Error(
        "A user with this email already exists but is not an admin.",
        { cause: err },
      );
    } else {
      throw new Error(
        `Duplicate value on: ${Object.keys(err.keyPattern ?? {}).join(", ")}`,
        { cause: err },
      );
    }
  }
}

try {
  await seedAdmin();
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
