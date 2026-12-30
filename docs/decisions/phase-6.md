# Phase 6 decisions

## Orders: staff queue and details (P6-T01, recorded 2026-12-31)
The mentor proposed these options and the learner confirmed the task. Where the learner did not discuss an option in chat, it is recorded as implemented in the code.

- **The queue shows the oldest orders first by default, and `sort=newest` reverses it.** Reason: it is a work queue, so the order that has waited longest comes first. Cost accepted: it differs from the other lists, which show the newest first. Oldest first with no parameter, and newest first, were not chosen.
- **Several statuses are sent as a repeated key (`status=accepted&status=packing`).** Reason: the Express query parser already makes an array. Cost accepted: the schema accepts a string or an array and turns both into an array. A comma-separated string was not chosen.
- **`from` and `to` are ISO 8601 UTC datetimes on `createdAt`, both inclusive.** Reason: the same as the audit log. Cost accepted: the client converts from Cairo time. Plain dates in Cairo time were not chosen.
- **The order number and the customer email match exactly.** The order number is trimmed and upper-cased. Reason: both are unique and indexed. Cost accepted: no partial search. An unknown email gives an empty list.
- **Two indexes support the queue: `{ status, createdAt, _id }` and `{ createdAt, _id }`.** Reason: they match the sort with and without a status filter. Cost accepted: more work on every write, and no index for `paymentStatus`. One index per filter was not chosen.
- **The allowed next steps are target statuses (`allowedTransitions`), from `STAFF_TRANSITIONS` in `orderConstants.js`.** Payment is a separate field, `allowedPaymentTransitions`, which is `["paid"]` only for a delivered COD order with a pending payment. Reason: status and payment are two state machines. Cost accepted: the client maps a target status to an endpoint. Action names (`accept`, `mark_paid`) were not chosen.
- **The status history is returned as stored (`byId`, `byRole`), without user names.** Reason: the task asks for the history only. Cost accepted: staff see ids.
