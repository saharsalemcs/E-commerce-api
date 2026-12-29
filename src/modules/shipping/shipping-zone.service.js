import mongoose from "mongoose";
import { paginate } from "../../common/utils/pagination.js";
import { ShippingZone } from "./shipping-zone.model.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import { recordAudit } from "../audit/audit.service.js";
import AppError from "../../common/errors/AppError.js";

export const listShippingZones = async ({ page, limit }) => {
  const { items, meta } = await paginate(ShippingZone, {
    filter: {},
    page,
    limit,
  });

  return { shippingZones: items, meta };
};

const SHIPPING_ZONE_NOT_FOUND = "Shipping zone not found";

// The unique index on governorates is the real guarantee (concurrency-safe).
// This only turns its E11000 into a message that names the governorate.
const rethrowDuplicate = (err) => {
  if (err.code === 11000 && err.keyPattern?.governorates) {
    throw new AppError(
      `Governorate already belongs to another active zone: ${err.keyValue.governorates}`,
      409,
    );
  }
  throw err;
};

export const getShippingZone = async (id) => {
  const shippingZone = await ShippingZone.findById(id);
  if (!shippingZone) throw new AppError(SHIPPING_ZONE_NOT_FOUND, 404);
  return { shippingZone };
};

export const findActiveZoneByGovernorate = async (
  governorate,
  { session } = {},
) => {
  return ShippingZone.findOne({
    governorates: governorate,
    isActive: true,
  })
    .session(session ?? null)
    .lean();
};

export const createShippingZone = async (actor, body) => {
  const { name, governorates, fee, isActive } = body;

  return await mongoose.connection
    .transaction(async (session) => {
      const [shippingZone] = await ShippingZone.create(
        [{ name, governorates, fee, isActive }],
        { session },
      );

      await recordAudit(
        {
          actor: { id: actor.id, role: actor.role },
          action: AUDIT_ACTIONS.SHIPPING_ZONE_CREATED,
          entityType: AUDIT_ENTITY_TYPES.SHIPPING_ZONE,
          entityId: shippingZone._id,
          changes: {
            name: { before: null, after: shippingZone.name },
            governorates: { before: null, after: shippingZone.governorates },
            fee: { before: null, after: shippingZone.fee },
            isActive: { before: null, after: shippingZone.isActive },
          },
        },
        { session },
      );

      return { shippingZone };
    })
    .catch(rethrowDuplicate);
};

export const updateShippingZone = async (actor, zoneId, updates) => {
  return await mongoose.connection
    .transaction(async (session) => {
      const $set = Object.fromEntries(
        Object.entries(updates).filter(([, value]) => value !== undefined),
      );
      const before = await ShippingZone.findOneAndUpdate(
        { _id: zoneId },
        { $set },
        {
          session,
          returnDocument: "before",
          runValidators: true,
        },
      );

      if (!before) throw new AppError(SHIPPING_ZONE_NOT_FOUND, 404);

      if (updates.fee !== undefined && updates.fee !== before.fee) {
        await recordAudit(
          {
            actor: { id: actor.id, role: actor.role },
            action: AUDIT_ACTIONS.SHIPPING_ZONE_FEE_CHANGED,
            entityType: AUDIT_ENTITY_TYPES.SHIPPING_ZONE,
            entityId: before._id,
            changes: {
              fee: { before: before.fee, after: updates.fee },
            },
          },
          { session },
        );
      }

      const shippingZone = await ShippingZone.findById(zoneId).session(session);
      return { shippingZone };
    })
    .catch(rethrowDuplicate);
};

export const deactivateShippingZone = async (actor, zoneId) => {
  return updateShippingZone(actor, zoneId, { isActive: false });
};
