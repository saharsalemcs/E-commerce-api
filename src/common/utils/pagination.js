import { z } from "zod";

export const DEFAULT_LIMIT = 20;

export const MAX_LIMIT = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .default(DEFAULT_LIMIT)
    .transform((n) => Math.min(n, MAX_LIMIT)),
});

const DEFAULT_SORT = Object.freeze({ createdAt: -1, _id: -1 });

export const paginate = async (
  model,
  { filter = {}, sort = DEFAULT_SORT, select, page, limit },
) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    model.find(filter).select(select).sort(sort).skip(skip).limit(limit),

    model.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const paginateAggregate = async (
  model,
  { stages, sort = DEFAULT_SORT, project, page, limit },
) => {
  const skip = (page - 1) * limit;

  const [items, countResult] = await Promise.all([
    model.aggregate([
      ...stages,
      { $sort: sort },
      { $skip: skip },
      { $limit: limit },
      ...(project ? [{ $project: project }] : []),
    ]),
    model.aggregate([...stages, { $count: "total" }]),
  ]);

  // $count returns [] (not [{ total: 0 }]) when nothing matches.
  const total = countResult[0]?.total ?? 0;

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};
