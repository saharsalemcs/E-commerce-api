// Business rules for user management (P2-T05).
// Nothing here knows about `req` or `res`: input is already validated, and
// failures are thrown as AppError for the error middleware to handle.
import mongoose from "mongoose";
import AppError from "../../common/errors/AppError.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import { ROLES } from "../../common/constants/roles.js";
import { escapeRegex } from "../../common/utils/escapeRegex.js";
import { paginate } from "../../common/utils/pagination.js";
import { comparePassword, hashPassword } from "../../common/utils/password.js";
import { recordAudit } from "../audit/audit.service.js";
import { User } from "./user.model.js";
import { generateToken } from "../../common/utils/token.js";

export const findUserIdByEmail = async (email) =>
  (await User.exists({ email }))?._id ?? null;

export const findUsersByIds = async (ids) =>
  User.find({ _id: { $in: ids } })
    .select("name email phone")
    .lean();

// Creates a staff account. No token is returned: the admin is creating the
// account for someone else, who logs in with their own credentials.
export const createStaffUser = async ({
  name,
  email,
  phone,
  password,
  role,
}) => {
  const passwordHash = await hashPassword(password);

  // No "does this email exist?" query first: the unique index is the real
  // guarantee, and the error middleware turns its duplicate key error into 409.
  // The `toJSON` transform of the model removes `passwordHash` from the response.
  return User.create({ name, email, phone, passwordHash, role });
};

export const listUsers = async ({ page, limit, role, email }) => {
  // The filter is built field by field, so only these two can ever be queried.
  const filter = {};
  if (role) filter.role = role;
  // "Contains" search. The input is escaped so it is treated as plain text.
  // A regex that is not anchored at the start cannot use the email index
  // efficiently, which is acceptable for a small admin-only list.
  if (email) filter.email = { $regex: escapeRegex(email) };

  const { items, meta } = await paginate(User, { filter, page, limit });

  return { users: items, meta };
};

// True when the admin is acting on their own account.
// ObjectIds are compared as ObjectIds, not as strings: the id in the URL may use
// uppercase hex letters, which would pass a string comparison as "someone else"
// and still match the same document in the database.
const isSameUser = (actorId, targetId) =>
  new mongoose.Types.ObjectId(targetId).equals(actorId);

// Keeps only the fields whose value really changes, in the shape the audit log
// stores: `{ field: { before, after } }`. An empty object means nothing changed.
// The values are plain strings and booleans, so `!==` is enough here.
const diffChanges = (beforeUser, updates) => {
  const changes = {};
  for (const [field, after] of Object.entries(updates)) {
    if (beforeUser[field] !== after) {
      changes[field] = { before: beforeUser[field], after };
    }
  }
  return changes;
};

// Applies a role or status change made by an admin.
//
// Rule: at least one active admin must always exist. Blocking self-demotion is
// not enough on its own: if admin A demotes admin B while B demotes A, both
// requests pass authorization before either write happens, and no admin is left.
//
// The fix is a transaction that writes to BOTH the acting admin and the target.
// Two opposite requests then write the same documents, MongoDB reports a write
// conflict, and one of them is retried. On retry its actor is no longer an
// active admin, so it fails. Every change that commits was made by a user who
// stays an active admin, so at least one always exists.
//
// The audit entry is written in the same transaction (P2-T10): if the entry
// cannot be written, the change is rolled back, so a changed role or status
// always has its entry and a failed change never leaves one.
//
// `connection.transaction()` commits when the callback succeeds, aborts when it
// throws, and retries on transient errors. Transactions need a replica set
// (MongoDB Atlas provides one).
const updateUserAsAdmin = (actorId, targetId, updates, action) =>
  mongoose.connection.transaction(async (session) => {
    // 1) Lock the actor, but only if they are STILL an active admin.
    // A plain read would not be enough: reads do not cause write conflicts.
    // The value must change on every request, otherwise nothing is written.
    const actor = await User.findOneAndUpdate(
      { _id: actorId, role: ROLES.ADMIN, isActive: true },
      { $set: { adminLock: new mongoose.Types.ObjectId() } },
      // `timestamps: false`: this write is not a real change to the profile,
      // so it must not move the actor's `updatedAt`.
      { session, timestamps: false },
    );

    // The actor lost their admin rights after the request was authorized.
    if (!actor) {
      throw new AppError(
        "You don't have permission to perform this action",
        403,
      );
    }

    // 2) Apply the change to the target. Both writes use the same session, so
    // they are committed or rolled back together.
    const before = await User.findByIdAndUpdate(targetId, updates, {
      session,
      // Return the document as it was BEFORE the update. It comes from the same
      // atomic operation that changes it, so these are exactly the old values
      // that were replaced, even if another request changes the user at the
      // same time.
      returnDocument: "before",
      // Schema validators (like the role enum) are off for updates by default.
      runValidators: true,
    });

    // A well-formed id that matches no user. Throwing aborts the transaction.
    if (!before) {
      throw new AppError("User not found", 404);
    }

    // 3) Write the audit entry, only when a value really changed.
    const changes = diffChanges(before, updates);
    if (Object.keys(changes).length > 0) {
      await recordAudit(
        {
          // `actor` was read after the lock and is an active admin, so this is
          // the role the actor has at this moment.
          actor: { id: actor._id, role: actor.role },
          action,
          entityType: AUDIT_ENTITY_TYPES.USER,
          entityId: before._id,
          changes,
        },
        { session },
      );
    }

    // 4) The response shows the user after the change. It is read in the same
    // transaction, so it sees our own write (including `updatedAt`).
    return User.findById(targetId).session(session);
  });

// Changes a user's role. The new role applies on their next request, because
// the auth middleware reads the role from the database, not from the token.
export const changeUserRole = async ({ actorId, targetId, role }) => {
  // An admin cannot demote themselves (prevents lockout).
  // Sending the role they already have (admin) changes nothing and is allowed.
  if (isSameUser(actorId, targetId) && role !== ROLES.ADMIN) {
    // 409: the request is valid, but it conflicts with a business rule.
    throw new AppError("You cannot demote your own account", 409);
  }

  return updateUserAsAdmin(
    actorId,
    targetId,
    { role },
    AUDIT_ACTIONS.USER_ROLE_CHANGED,
  );
};

// Activates or deactivates a user. A deactivated user's tokens are rejected by
// the auth middleware on their next request, and they cannot log in.
export const changeUserStatus = async ({ actorId, targetId, isActive }) => {
  // An admin cannot deactivate themselves (prevents lockout).
  if (isSameUser(actorId, targetId) && !isActive) {
    throw new AppError("You cannot deactivate your own account", 409);
  }

  return updateUserAsAdmin(
    actorId,
    targetId,
    { isActive },
    isActive ? AUDIT_ACTIONS.USER_ACTIVATED : AUDIT_ACTIONS.USER_DEACTIVATED,
  );
};

export const updateProfile = async (userId, data) => {
  const updates = {};
  if (data.name !== undefined) updates.name = data.name;
  if (data.phone !== undefined) updates.phone = data.phone;

  return User.findByIdAndUpdate(userId, updates, {
    returnDocument: "after",
    runValidators: true,
  });
};

export const changePassword = async (
  userId,
  { currentPassword, newPassword },
) => {
  const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    throw new AppError("This account no longer available!", 401);
  }

  const isMatch = await comparePassword(currentPassword, user.passwordHash);

  if (!isMatch) {
    throw new AppError("Current password is incorrect", 400);
  }
  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  // A reset token requested before this change must stop working.
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  return generateToken(userId);
};
