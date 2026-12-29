import mongoose from "mongoose";
import AppError from "../../../common/errors/AppError.js";
import { User } from "../user.model.js";

export const MAX_ADDRESSES = 10;

const pushAddress = (filter, address) =>
  User.findOneAndUpdate(
    filter,
    { $push: { addresses: address } },
    {
      returnDocument: "after",
      runValidators: true,
    },
  ).select("+addresses");

// POST /api/v1/users/me/addresses
export const createAddress = async (userId, data) => {
  let user = await pushAddress(
    { _id: userId, "addresses.0": { $exists: false } },
    { ...data, isDefault: true },
  );

  // 2) The user already has addresses and is still below the maximum.
  if (!user) {
    user = await pushAddress(
      {
        _id: userId,
        "addresses.0": { $exists: true },
        [`addresses.${MAX_ADDRESSES - 1}`]: { $exists: false },
      },
      { ...data, isDefault: false },
    );
  }

  // The update returns the document as it was right after our own push, so the
  // last element is the address we just added.
  if (user) return user.addresses.at(-1);

  // Both filters failed: the user is already at the maximum.
  const current = await User.findById(userId).select("+addresses");
  if (!current) {
    throw new AppError("This account is no longer available!", 401);
  }
  if (current.addresses.length >= MAX_ADDRESSES) {
    throw new AppError(
      `You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`,
      409,
    );
  }

  throw new AppError("Could not add the address. Please try again.", 409);
};

// GET /api/v1/users/me/addresses
export const listAddresses = async (userId) => {
  const user = await User.findById(userId).select("+addresses");
  if (!user) {
    throw new AppError("This account is no longer available!", 401);
  }

  return [...(user.addresses ?? [])].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault),
  );
};

export const getUserAddress = async (userId, addressId, { session } = {}) => {
  const user = await User.findOne({
    _id: userId,
    "addresses._id": addressId,
  })
    .select("+addresses")
    .session(session ?? null);

  const address = user?.addresses.id(addressId);
  if (!address) throw new AppError("Address not found", 404);

  return address;
};

// PATCH /api/v1/users/me/addresses/:addressId
export const updateAddress = async (userId, addressId, data) => {
  const id = new mongoose.Types.ObjectId(addressId);
  const { isDefault, ...fields } = data;

  // `target` is the address being edited.
  const $set = {};
  for (const [key, value] of Object.entries(fields)) {
    $set[`addresses.$[target].${key}`] = value;
  }
  const arrayFilters = [{ "target._id": id }];

  // Making this address the default and clearing every other default happen in
  // the same update, so the document never has two defaults.
  if (isDefault) {
    $set["addresses.$[target].isDefault"] = true;
    $set["addresses.$[other].isDefault"] = false;
    arrayFilters.push({ "other._id": { $ne: id } });
  }

  // The user id comes from the token and is part of the filter: another
  // user's address id matches nothing, so the answer is 404 (ownership).
  const user = await User.findOneAndUpdate(
    { _id: userId, "addresses._id": id },
    { $set },
    { returnDocument: "after", runValidators: true, arrayFilters },
  ).select("+addresses");

  if (!user) throw new AppError("Address not found", 404);

  return user.addresses.id(id);
};

// DELETE /api/v1/users/me/addresses/:addressId
export const deleteAddress = async (userId, addressId) => {
  const id = new mongoose.Types.ObjectId(addressId);

  // "before" gives us the address as it was, so we know if it was the default.
  const before = await User.findOneAndUpdate(
    { _id: userId, "addresses._id": id },
    { $pull: { addresses: { _id: id } } },
    { returnDocument: "before" },
  ).select("+addresses");

  if (!before) throw new AppError("Address not found", 404);

  // Deleting the default promotes the oldest remaining address.
  if (before.addresses.id(id).isDefault) {
    await User.updateOne(
      {
        _id: userId,
        "addresses.0": { $exists: true },
        "addresses.isDefault": { $ne: true },
      },
      { $set: { "addresses.0.isDefault": true } },
    );
  }
};
