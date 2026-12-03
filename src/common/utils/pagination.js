import { z } from "zod";

export const DEFAULT_LIMIT = 20;

export const MAX_LIMIT = 100;

// Query params shared by all list endpoints.
// A list endpoint adds its own filters with `paginationQuerySchema.extend()`.
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  // Invalid values are rejected, but a too large value is not an error:
  // it is lowered to MAX_LIMIT, which protects the server from huge reads.
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .default(DEFAULT_LIMIT)
    .transform((n) => Math.min(n, MAX_LIMIT)),
});

// Newest first. `_id` breaks ties between documents created in the same
// millisecond; without a unique tie-breaker a document could appear on two
// pages, or on none.
const DEFAULT_SORT = Object.freeze({ createdAt: -1, _id: -1 });

// Runs one page of a query and counts all matching documents.
// `page` and `limit` must already be validated by `paginationQuerySchema`.
export const paginate = async (
  model,
  { filter = {}, sort = DEFAULT_SORT, select, page, limit },
) => {
  const skip = (page - 1) * limit;

  // The two queries do not depend on each other, so they run in parallel.
  // They are not one atomic read: a write between them can make `total`
  // differ slightly from the items, which is acceptable for a list.
  const [items, total] = await Promise.all([
    model.find(filter).select(select).sort(sort).skip(skip).limit(limit),
    // The count uses the same filter, but ignores skip and limit.
    model.countDocuments(filter),
  ]);

  return {
    items,
    // A page past the end is not an error: it returns an empty list, and the
    // meta tells the client how many pages exist.
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};
