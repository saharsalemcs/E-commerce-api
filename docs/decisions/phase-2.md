## User model (P2-T01, 2026-11-28)
- **Hashing library: `bcryptjs`.**
*Why:* pure JavaScript with zero dependencies, so there is no native build step on Windows. Cost accepted: it is slower than the native `bcrypt`.
- **Hashing lives in `src/common/utils/password.js`, called by services, not in a model hook.** Cost factor from `BCRYPT_ROUNDS` (default 12, allowed 10 to 14).
*Why:* `save` hooks do not run on `updateOne` / `findOneAndUpdate`, so a password changed by a query update would be stored in plain text. Register, staff creation, password change, reset and the seed script all share one helper. Cost accepted: every service that writes a password must remember to call it.
- **Egyptian phone rule:** `^01[0125][0-9]{8}$` (11 digits: `010`, `011`, `012` or `015` plus 8 digits, no country code or spaces). Defined once as `EGYPT_PHONE_REGEX` in `src/common/validators/common.js`; Zod schemas reuse the same constant.

## Register (P2-T02, 2026-11-28)

### Token transport
- **Decision: `Authorization: Bearer <token>` header, not a cookie.** The token is returned in the response body as `data.token`, and the client sends it back in the header on protected requests.
*Why:*
- The browser does not attach the header automatically, so the API is not exposed to CSRF through this token and needs no CSRF protection for it.
- Works the same for every client (Postman, web, mobile) and needs no cookie settings (`SameSite`, `Secure`, CORS credentials).
- Cost accepted: the client has to store the token, and a token readable by JavaScript can be stolen through XSS. An httpOnly cookie would prevent that read, at the price of handling CSRF.
- **Token content:** signed with HS256, the only custom claim is `sub` (user id). Secret and expiry come from the config module (`JWT_SECRET`, `JWT_EXPIRES_IN`).

### Validation rules
Schema: `registerBodySchema` in `src/modules/auth/auth.validation.js`.
- **Unknown fields are rejected** with `400` (the P1-T06 strict rule), so `role` in the body fails the request. The service also sets `role` to `customer` itself.
- **`name`:** trimmed, 2 to 40 characters, the same limits as the User model.
- **`email`:** trimmed and lowercased first, then format-checked, matching how the model stores it.
- **`phone`:** trimmed, then checked with `EGYPT_PHONE_REGEX`.
- **`password`:** at least 8 characters, at most 72 bytes in UTF-8, never trimmed. No uppercase, digit or symbol rules.
*Why:* bcrypt ignores everything after 72 bytes, so a longer password is rejected instead of silently truncated. The limit is in bytes because a non-ASCII character takes more than one. Spaces are valid password characters. Length is preferred over composition rules.
- **`passwordConfirm`:** the confirmation field name. It must equal `password`; the mismatch is reported on `body.passwordConfirm`, even when unrelated fields also fail. It is never passed to the model.

## Login and authentication (P2-T03, 2026-11-28)
- **Wrong email and wrong password:** the same `401` `Invalid credentials.`. An unknown email is still compared against a dummy bcrypt hash.
*Why:* a different message or a faster response would reveal which emails are registered. Limit: register still answers `409` for an existing email, so this does not hide accounts completely.
- **Inactive user at login:** `401` `This account is deactivated.`, checked only after the password matches.
*Why:* `403` means wrong role in this API. The distinct message is acceptable because only someone who knows the password can see it.
- **JWT errors:** mapped to `401` in the error middleware. An expired token gets its own message; invalid and not-yet-active tokens share one.
*Why:* an expired session is normal and the client should simply log in again; other failures do not need to be explained to the caller.

## Role authorization and first-admin seed (P2-T04, 2026-11-29)

### Authorization
- **`authorize(...roles)`** lives in `src/modules/auth/auth.middleware.js` and always runs after `authenticate`. A role that is not in the list gets `403`; a missing `req.user` gets `401`.
- **The role is read from the user loaded from the database, not from the token.**
*Why:* a role change takes effect on the next request, without waiting for the token to expire.
- **Calling `authorize()` with no roles throws when the routes are loaded.**
*Why:* it is a programming mistake, and it should stop the app at startup instead of showing up as a wrong response later.

### First-admin seed
Script: `scripts/seed-admin.js`, run with `npm run seed:admin`.
- **Credentials** come from `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE` and `ADMIN_PASSWORD` through the config module. The script validates them before connecting; the server does not require them.
*Why:* only the seed needs them, so a missing value must not stop the server.
- **If any admin already exists, the script does nothing**, even if that admin is inactive or has a different email. It never updates an existing password.
*Why:* it creates the first admin only, so running it again is safe. Later staff changes belong to the staff management endpoints (P2-T05).
- **If `ADMIN_EMAIL` belongs to a user who is not an admin, the script fails** and does not promote that user.
*Why:* a typo in the environment must not silently give an existing account admin rights.
- **The unique email index is the final guard:** the script waits for `User.init()` before writing and handles the duplicate key error.
*Why:* checking first and then creating is not atomic.

### Shared field validation
- `personNameSchema`, `emailSchema` and `phoneSchema` are defined once in `src/common/validators/common.js` and used by register, login (email) and the seed. `newPasswordSchema` stays in `src/modules/auth/auth.validation.js`.
*Why:* one place to change a rule, and later tasks that accept the same fields reuse them.

## Staff management and pagination (P2-T05, 2026-11-29)

### Pagination convention (every list endpoint)
Helper: `paginate()` and `paginationQuerySchema` in `src/common/utils/pagination.js`.
- **Query params:** `page` (default 1) and `limit` (default 20, maximum 100).
- **Invalid values** (`page=0`, `limit=abc`, decimals, negatives) are `400`. **A `limit` above the maximum is capped**, not rejected.
*Why:* a value that makes no sense is a client bug and should be visible; asking for "too many" has an obvious safe answer.
- **Response:** `data.<resourceName>` is the array, `meta` is `{ page, limit, total, totalPages }`. A page past the end returns an empty array.
- **Default order:** newest first (`createdAt`, then `_id` as a tie-breaker).
*Why:* without a unique tie-breaker, a document can repeat or disappear between pages.
- **Offset pagination (`skip` / `limit`).**
*Why:* simple and allows jumping to any page. Cost accepted: deep pages get slower, the count is a second query, and inserts between two requests shift items across pages.

### Staff endpoints
- **Admin only**, under `/api/v1/admin/users`; `authenticate` and `authorize` are applied to the whole router.
- **Create** accepts staff roles only (`admin`, `catalog_manager`, `order_operator`) and requires `role`. No password confirmation and no token in the response.
- **Role change** accepts all four roles, so a staff member can become a customer.
- **List filters:** `role` (exact) and `email` (partial, case-insensitive, regex input escaped).
- **Self-demotion and self-deactivation are `409`.** Setting your own current role or `isActive: true` changes nothing and is allowed.

### "At least one active admin"
- **Role and status changes run in a transaction that first writes to the acting admin** (`adminLock`, filtered by `role: admin` and `isActive: true`), then updates the target. If the actor is no longer an active admin, the request gets `403`.
*Why:* with only the self-check, two admins demoting each other at the same time would both succeed and leave no admin. Both transactions now write the same documents, so one gets a write conflict, is retried and fails the actor filter. Counting admins first would not help, because both transactions would count from their own snapshot. Cost accepted: one extra write and an internal field on the User.

## Own profile and password change (P2-T06, 2026-11-30)

### Profile update (`PATCH /users/me`)
- **Only `name` and `phone` can change.** Unknown fields (`role`, `email`, `password`, `isActive`, ...) are rejected with `400`.
*Why:* the same strict rule as the other request bodies (P1-T06), so a client learns that the field was not applied.
- **Both fields are optional, but an empty body is `400`.**
*Why:* it is a partial update, and a request that changes nothing is most likely a client mistake.

### Password change (`PATCH /users/me/password`)
- **Body:** `currentPassword`, `newPassword`, `passwordConfirm`.
- **A wrong current password is `400`, not `401`.**
*Why:* the token is valid and the user is known; only the input is wrong. In this API `401` means the token is missing or no longer valid, so a client would log the user out because of a typo.
- **The new password must differ from the current one (`400`).** The schema compares the two submitted values.
*Why:* a change to the same password changes nothing. Comparing the submitted values is enough because the service also checks `currentPassword` against the stored hash.
- **The business logic lives in the users module** (`user.service.js`).
*Why:* it is a self-service action of an authenticated user under `/users/me`. Cost accepted: reset password (P2-T08) lives in `auth` and writes the same fields, so the two must stay consistent.
- **The response holds only a fresh token** (`data.token`).
- **`passwordChangedAt` is saved before the new token is signed.**
*Why:* the auth middleware rejects tokens issued before it, so the new token passes and older ones do not.
- **Known limit:** `iat` has a precision of one second, so an older token issued in the same second as the change is still accepted.
- **A password change also clears any pending reset token** (added in P2-T08, 2026-11-30).
*Why:* a reset email requested before the change must not be able to replace the new password, for example when someone else can read that email.

## Email and forgot password (P2-T07, 2026-11-30)

### Email service
- **`sendEmail()` in `src/common/utils/email.js` is the only code that calls Resend.** The key and sender come from the config module (`RESEND_API_KEY`, `EMAIL_FROM`).
*Why:* other features reuse it (order emails in P7-T01), and changing the provider changes one file.
- **It throws when the email is not accepted.**
*Why:* the SDK returns `{ data, error }` instead of throwing, so a caller could mistake a failure for success.

### Forgot password (`POST /auth/forgot-password`)
- **Flow: a code by email** (revised in P2-T08, 2026-11-30; before that the token was in the query string of the link). The email holds the endpoint URL `<CLIENT_URL>/api/v1/auth/reset-password` and, on a separate line, the token. The user sends a `POST` with `token`, `newPassword` and `passwordConfirm` in the JSON body. There is no frontend, so `CLIENT_URL` is the base URL of the API.
*Why:* the request logger (`morgan`) writes full URLs, so a token in the URL would end up in the logs while it is still valid. Cost accepted: the user copies the token by hand.
- **Token:** 32 random bytes as hex. Only its SHA-256 hash is stored (`passwordResetTokenHash`, `select: false`). A new request replaces the previous token.
*Why:* a database leak must not give working tokens. A fast hash is enough because the token is long and random, and a deterministic hash can be searched for.
- **Lifetime:** `RESET_TOKEN_EXPIRES_MINUTES`, default 10, allowed 1 to 60. The email subject shows the same value.
*Why:* configurable so expiry can be tested in P2-T08.
- **Unknown email and inactive user get the same success response, and nothing is stored.**
- **If sending fails, the token fields are cleared, the provider's reason is logged and the client gets a generic `500`.**
- **Known limit:** the `500` can only happen for a registered, active email, and such a request also takes longer, so both can reveal that an account exists. Rate limiting (P2-T08) slows this down but does not remove it.
- **The plain token is never logged.**

## Reset password (P2-T08, 2026-11-30)
Endpoint: `POST /auth/reset-password` (public).
- **Body:** `token`, `newPassword`, `passwordConfirm`. The new password follows the same rules as at register, and a mismatch is reported even when the token is missing.
- **The token works once.** One `findOneAndUpdate` matches the token hash, the expiry and `isActive`, sets the new password and `passwordChangedAt`, and removes the token fields.
*Why:* with a separate read and write, two requests with the same token could both succeed.
- **A wrong, used or expired token, and an inactive user, get the same `400` `Invalid or expired reset token`.**
*Why:* the response does not tell the caller which condition failed.
- **No JWT is returned**; the user logs in with the new password. This differs from a password change, which returns a fresh token.
*Why:* the caller has only proved access to the email, and logging in is one more request.
- **Old JWTs stop working** through `passwordChangedAt`, with the same one-second limit as a password change.
- **The new password is hashed before the token is looked up**, so a request with a wrong token also costs a bcrypt hash.
*Why:* it keeps the check and the write in one operation. Cost accepted: the rate limit is what bounds this cost.
- **Known limit:** unlike a password change, the new password may be the same as the old one.

## Auth rate limiting (P2-T08, 2026-11-30)
- **Library: `express-rate-limit`.** The factory `authRateLimiter(limit)` lives in `src/common/middlewares/rateLimit.js`; the auth routes and the password change route attach it.
- **Limited routes:** `register`, `login`, `forgot-password`, `reset-password` and `PATCH /users/me/password`, each with its own counter.
*Why:* using up the limit of one route must not block another, and the routes carry different risks.
- **`PATCH /users/me/password` is counted per user id, not per IP.** The limiter runs after `authenticate`.
*Why:* with a stolen token, `currentPassword` could be guessed without limit, and changing IP must not give more attempts. Cost accepted: whoever holds the token can use up the real user's allowance for one window.
- **Limits in one window, per IP unless noted** (config module; the defaults are listed in `.env.example`):

| Route | Config key | Default | Reason |
|---|---|---|---|
| `login` | `LOGIN_RATE_LIMIT` | 10 | Room for typing mistakes while slowing password guessing |
| `register` | `REGISTER_RATE_LIMIT` | 5 | Creating many accounts from one address is not normal use |
| `forgot-password` | `FORGOT_PASSWORD_RATE_LIMIT` | 3 | Each request can send an email |
| `reset-password` | `RESET_PASSWORD_RATE_LIMIT` | 5 | Each valid-looking request costs a bcrypt hash |
| `PATCH /users/me/password` (per user) | `CHANGE_PASSWORD_RATE_LIMIT` | 5 | Room for typing mistakes while slowing guesses of the current password |

- **Window:** `AUTH_RATE_LIMIT_WINDOW_MINUTES`, default 15, allowed 1 to 1440, shared by these routes.
- **The limiter runs before validation, and every request that reaches the route counts**, successful ones and validation failures included. A malformed or too large JSON body is rejected earlier by `express.json` and is not counted.
*Why:* a blocked request costs no validation, database or bcrypt work. Cost accepted: a legitimate user who repeats a request uses up the same allowance.
- **A blocked request gets `429` through the error middleware**, so it has the same shape as other errors. Responses carry the `RateLimit` headers (`draft-8`), not the `X-RateLimit-*` ones.
- **On the public routes the client is identified by IP, so `TRUST_PROXY` must match the deployment.**
*Why:* behind a proxy with the wrong value, all users would share the proxy's address and one limit.
- **Known limits:** counters are kept in memory, so they reset on restart and are not shared between instances. Users behind one public IP share a limit, and an attacker with many IPs is not stopped. There is no account lockout (not in the MVP).

## Delivery addresses (P2-T09, 2026-12-02)
- **Storage: embedded in the user document** (`users.addresses`), at most **10** per user (P1-T08). The address schema is a subdocument schema in `src/modules/users/addresses/address.schema.js`, not a model. The files of this feature live in the folder `src/modules/users/addresses/`, not next to `user.*`.
*Why:* an address belongs to one user and is bounded. A separate folder keeps `user.service.js` small. Cost accepted: one more folder level and imports with `../../../`.
- **The governorate is stored as a fixed English key** (`cairo`, `kafr_el_sheikh`), from the shared constant `GOVERNORATES` (27 values) in `src/common/constants/governorates.js`.
*Why:* the same value is used by addresses, shipping zones and the order snapshot, and a key has no spelling, space or case problems. The Arabic or English display name is the client's work.
- **`addresses` has `select: false` and is also removed in `toJSON`.** The address service asks for it with `+addresses`.
*Why:* `GET /users/me`, login and the admin user list must not return personal data that has its own endpoint. Cost accepted: any later code that needs the addresses (P4-T05, P5-T01) must select them on purpose.
- **`POST` does not accept `isDefault`.** The first address becomes the default; later ones are not. `body` is `strictObject`, so sending it is a `400`.
*Why:* changing the default has one place, `PATCH`. Cost accepted: "add and make default" is two requests.
- **The limit and the first default are enforced by the update filter, not by a read and a `save`.** `createAddress` does a `$push` whose filter matches only when the user has no address (then `isDefault: true`), or has at least one and fewer than 10 (then `false`). One write on one document is atomic, so two simultaneous requests cannot create two defaults or an eleventh address.
*Why:* a read, a check in code and a `save` would let both requests pass the check. Cost accepted: more complex than a `save`, and `runValidators: true` must be passed by hand.
- **More than 10 addresses gets `409`** (the data is valid, the account state does not allow it).
- **`PATCH` can set `isDefault` only to `true`** (`false` is a `400`), and an empty body is a `400`. Making an address default and clearing every other default is one update (`arrayFilters` with `target` and `other`), so the document never has two defaults.
*Why:* a user does not remove the default directly; choosing another one or deleting it does that.
- **Ownership: the user id from the token is part of every filter**, and the address id from the URL is only matched inside that user's array. Another user's `addressId` and a missing one both get `404`, and nothing changes.
- **`DELETE` answers `204` with no body.** Deleting the default address promotes the **oldest remaining** address; if none remains, the user has no default.
*Why:* the default is only a suggestion at checkout, so a user with no default is acceptable. The promotion filter matches only when no default is left, so it never overwrites a default set by a concurrent request. Cost accepted: between the `$pull` and the promotion there is a short moment with no default.
- **`GET` is not paginated, and this is an exception to the pagination rule.** The default address comes first.
*Why:* the list is capped at 10 and is an array inside one document, while `paginate()` is made for collections.
- **Optional fields (`apartment`, `notes`) cannot be cleared** by `PATCH` (`""` and `null` are rejected). Known limit, not decided further.
- **Known limits:** the schema itself does not enforce "at most 10" or "at most one default", so any future code that saves `addresses` directly (not through these updates) must keep both rules; the length limits are written both in Zod and in the Mongoose schema.

## Audit log: writing entries (P2-T10 part 1, 2026-12-02)
- **A separate module `src/modules/audit/`** (model and service), with the names of actions and entity types in `src/common/constants/audit.js`. `users` calls `audit`; `audit` imports nothing from `users`.
*Why:* later modules (catalog, orders, coupons) write to the same log, and a one-way dependency keeps the log from knowing about any of them. Each task adds its own actions and entity types to the constants.
- **The only way to write is `recordAudit({ actor, action, entityType, entityId, changes, reason }, { session })`.** There is no function or endpoint to update or delete an entry. The schema also throws on update and delete operations of queries and on `save()` of an existing entry, as a second layer.
*Why:* the log is append-only. Known limit: the hooks do not run for `doc.deleteOne()`, `bulkWrite` or the native driver (Mongoose docs, "Middleware", 9.0.1), so the real guarantee is that no code or route changes entries.
- **The actor is stored as `actor: { id, role }`** instead of the separate `actorId` and `actorRole` fields of `docs/design/data-model.md` section 2.11. The role is the one the actor has at the moment of the action. The index for the actor filter is on `actor.id`.
*Why:* the two values belong together. Cost accepted: the nested names differ from the flat names first written in the data model; `docs/design/data-model.md` and `erd.md` were updated to match.
- **Indexes:** `{ entityType, entityId, createdAt: -1 }`, `{ "actor.id", createdAt: -1 }`, `{ action, createdAt: -1 }` (the three of the data model) and `{ createdAt: -1 }` for the newest-first list and the date range without other filters. `createdAt` only, no `updatedAt`.
- **If the audit write fails, the main operation is cancelled.** For role and status changes the entry is written inside the same transaction, with the same `session`.
*Why:* a changed role always has its entry and a failed change never leaves one. Cost accepted: if the log cannot be written, an admin cannot change roles. To be revisited in P5-T02, where the transaction is larger.
- **`changes` has the shape `{ field: { before, after } }`** and holds only the fields that changed, for example `{ role: { before: "customer", after: "admin" } }`. The same shape is used by every later task (price, stock, status). Sensitive values (password hash, tokens) are never stored in it.
- **The "before" value comes from the same atomic update that changes the user** (`returnDocument: "before"`), not from a separate read.
*Why:* a separate read before the update could return a value that another request changes in between, so the entry would not describe what was really replaced. Cost accepted: the response needs one more read, done inside the same transaction so it also shows `updatedAt`.
- **No entry when nothing changed** (for example the same role again, or activating an active user). The caller (`user.service.js`, `diffChanges`) decides, not `recordAudit`.
*Why:* the log answers "who changed what", and an entry without a change would suggest something happened. Cost accepted: attempts that change nothing are not visible.
- **The action is chosen by the caller:** `user.role_changed` for a role change, `user.activated` or `user.deactivated` for a status change.
- **Known limits:** `changes` is required in the schema, so a later action that has only `metadata` (stock changed by an order, P5) needs a decision then; there is no `metadata` field yet (P3-T06 adds it); a request that changes nothing still moves the user's `updatedAt`.

## Audit log: reading entries (P2-T10 part 2, 2026-12-02)
- **`GET /api/v1/admin/audit-logs`, admin only** (`authenticate`, then `authorize(ROLES.ADMIN)` on the whole router). The router has no other method, so an entry can be read but never created, changed or deleted through the API. The list is paginated with the convention of P2-T05 and is newest first (`createdAt`, then `_id` as tie-breaker).
- **Filters:** `entityType`, `entityId`, `actor` (the id of who made the change, stored as `actor.id`), `action`, `from` and `to`. The `entityType` and `action` values come from the constants, and a value that is not in the list is a `400`. An empty value (`?action=`) is a `400`. The filter is built field by field, so no other field can be queried. Unknown query params are stripped (P1-T06).
- **`entityId` needs `entityType`** (otherwise `400`).
*Why:* the first field of the index is `entityType`, so a filter on `entityId` alone cannot use it and would scan the collection, and an id means little without its type. Cost accepted: the client always sends both.
- **`from` and `to` are ISO 8601 datetimes in UTC with seconds** (`2026-12-01T00:00:00Z`), and both ends are inclusive (`$gte`, `$lte` on `createdAt`). A date alone, an offset such as `+02:00`, or text that is not a date is a `400`.
*Why:* the API and the database use UTC (conventions), and the server does not guess the timezone of a day. Cost accepted: the client converts "today in Cairo" to UTC.
- **`from` after `to` is a `400`.** The comparison is between `Date` values, not strings, because two valid strings with different seconds precision cannot be compared as text.
*Why:* a range that ends before it starts never matches, and an empty `200` would hide the mistake.
- **The entry returns the actor as `id` and `role` only**, with no user data added.
*Why:* `audit` does not depend on `users`, and the log keeps describing what happened at that moment even if the user changes later. Cost accepted: the client asks `GET /admin/users` if it wants to show a name.
- **Known limits:** `paginate` counts every matching entry, so the total gets slower as the log grows (the same cost as offset pagination in P2-T05; cursor pagination on `createdAt` and `_id` is the alternative); `entityType` accepts only `user` until later tasks add their types to the constants.

## Open (the learner decides during `/plan-task`)
- Transactions versus compensating steps for order creation.
- Folder structure details (see `.claude/rules/folder-structure.md`).

## Libraries
**In scope (verify the latest version before using):** `express`, `mongoose`, `zod`, `jsonwebtoken`, `bcrypt` (or `bcryptjs`), `helmet`, `cors`, `express-rate-limit`, `dotenv` (or Node's `--env-file`), `morgan`, `slugify`, `resend`, `nodemon` (or `node --watch`), ESLint, Prettier.

**Deferred:** `multer`, `sharp`, a cloud storage SDK, `jest` or `vitest`, `supertest`, `mongodb-memory-server`, `swagger-ui-express`, `swagger-jsdoc`, `node-cron`, and the raw-body / HMAC handling needed for webhooks.

The authentication libraries are assumed to be familiar from the course. The learner will say if any library is new.