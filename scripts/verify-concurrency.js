// Proves with real concurrent requests that the last unit and the last coupon use
// are taken exactly once. It is an HTTP client of a running API, not part of the
// server, so it reads its own env file (see .env.concurrency.example).
//
//   npm run verify:concurrency        both scenarios
//   npm run verify:concurrency -- A   one scenario (A: stock, B: coupon)

import { z } from "zod";

const envSchema = z.object({
  API_BASE_URL: z.url({ protocol: /^https?$/ }),
  TEST_ADMIN_EMAIL: z.email(),
  TEST_ADMIN_PASSWORD: z.string().min(1),
  TEST_CUSTOMER_EMAILS: z
    .string()
    .transform((value) => value.split(",").map((email) => email.trim()))
    .pipe(z.array(z.email()).min(2)),
  TEST_CUSTOMER_PASSWORD: z.string().min(1),
  TEST_PRODUCT_ID: z.string().min(1),
  TEST_VARIANT_ID: z.string().min(1),
});

const COUPON_SCENARIO_STOCK = 20;

// The test product lives alone in this category. The script hides the category
// when it ends, so it refuses to run on a product from any other one.
const TEST_CATEGORY_SLUG = "concurrency-test";

const env = envSchema.safeParse(process.env);
if (!env.success) {
  console.error("Invalid script configuration:");
  for (const issue of env.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}
const settings = env.data;

// Returns every HTTP status to the caller: `fetch` does not reject on 4xx/5xx.
const apiRequest = async (method, path, { token, body } = {}) => {
  const response = await fetch(`${settings.API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();

  return { status: response.status, body: text ? JSON.parse(text) : null };
};

// For preparation steps: any failure here means the run proves nothing.
const mustSucceed = async (method, path, options) => {
  const { status, body } = await apiRequest(method, path, options);
  if (status >= 400) {
    throw new Error(
      `Setup failed: ${method} ${path} -> ${status} ${body?.message ?? ""}`,
    );
  }

  return body?.data;
};

const login = async (email, password) => {
  const data = await mustSucceed("POST", "/auth/login", {
    body: { email, password },
  });

  return data.token;
};

const loginCustomer = async (email) => {
  const token = await login(email, settings.TEST_CUSTOMER_PASSWORD);
  const { addresses } = await mustSucceed("GET", "/users/me/addresses", {
    token,
  });
  if (addresses.length === 0) throw new Error(`${email} has no address`);

  return { email, token, addressId: addresses[0].id ?? addresses[0]._id };
};

const getTestCategoryId = async (adminToken) => {
  const { product } = await mustSucceed(
    "GET",
    `/admin/products/${settings.TEST_PRODUCT_ID}`,
    { token: adminToken },
  );
  if (product.category?.slug !== TEST_CATEGORY_SLUG) {
    throw new Error(
      `TEST_PRODUCT_ID must be in the "${TEST_CATEGORY_SLUG}" category`,
    );
  }

  return product.category.id;
};

// An inactive category hides its products from the store, and blocks them in
// the cart and in orders. It is active only while the scenarios run.
const setCategoryActive = (adminToken, categoryId, isActive) =>
  mustSucceed("PATCH", `/admin/categories/${categoryId}`, {
    token: adminToken,
    body: { isActive },
  });

const getStock = async (adminToken) => {
  const { variants } = await mustSucceed(
    "GET",
    `/admin/products/${settings.TEST_PRODUCT_ID}`,
    { token: adminToken },
  );
  const variant = variants.find((v) => v.id === settings.TEST_VARIANT_ID);
  if (!variant) throw new Error("TEST_VARIANT_ID is not in TEST_PRODUCT_ID");

  return variant.stock;
};

// Stock is only changed through the inventory endpoint, which takes a difference.
const setStock = async (adminToken, target) => {
  const change = target - (await getStock(adminToken));
  if (change === 0) return;

  const path = `/admin/variants/${settings.TEST_VARIANT_ID}/stock-adjustments`;
  const adjust = (reason) =>
    apiRequest("POST", path, { token: adminToken, body: { change, reason } });

  let result = await adjust("correction");
  // A new variant takes `initial_stock` once, before any other reason.
  if (result.status === 409 && change > 0) {
    result = await adjust("initial_stock");
  }
  if (result.status !== 200) {
    throw new Error(
      `Could not set the stock: ${result.status} ${result.body?.message}`,
    );
  }
};

const prepareCart = async ({ token }) => {
  await mustSucceed("DELETE", "/cart", { token });
  await mustSucceed("POST", "/cart/items", {
    token,
    body: { variantId: settings.TEST_VARIANT_ID, quantity: 1 },
  });
};

const placeOrder = ({ token, addressId }, couponCode) =>
  apiRequest("POST", "/orders", {
    token,
    body: { addressId, paymentMethod: "cod", couponCode },
  });

// All requests are started before any of them is answered. `allSettled` waits
// for every one, so a network error does not hide the other results.
const placeOrdersAtOnce = async (customers, couponCode) => {
  const results = await Promise.allSettled(
    customers.map((customer) => placeOrder(customer, couponCode)),
  );

  return results.map((result, index) => {
    const { email } = customers[index];
    if (result.status === "rejected") {
      console.log(`  ${email}: request failed (${result.reason.message})`);
      return { status: null };
    }

    const { status, body } = result.value;
    const detail = body.data?.order?.orderNumber ?? body.message;
    console.log(`  ${email}: ${status} ${detail}`);
    return result.value;
  });
};

const check = (label, actual, expected) => {
  const passed = actual === expected;
  console.log(
    `  ${passed ? "PASS" : "FAIL"}  ${label}: ${actual} (expected ${expected})`,
  );

  return passed;
};

const checkResponses = (responses) => {
  const countOf = (status) =>
    responses.filter((response) => response.status === status).length;

  return [
    check("201 responses", countOf(201), 1),
    check("409 responses", countOf(409), responses.length - 1),
  ];
};

// Scenario A: one unit left, every customer has it in the cart.
const runLastUnit = async (adminToken, customers) => {
  console.log(`\nScenario A: stock 1, ${customers.length} customers`);
  await setStock(adminToken, 1);
  for (const customer of customers) await prepareCart(customer);

  const responses = await placeOrdersAtOnce(customers);

  return [
    ...checkResponses(responses),
    check("final stock", await getStock(adminToken), 0),
  ].every(Boolean);
};

// Scenario B: plenty of stock, a coupon that can be used once.
const runLastCouponUse = async (adminToken, customers) => {
  console.log(`\nScenario B: coupon limit 1, ${customers.length} customers`);
  await setStock(adminToken, COUPON_SCENARIO_STOCK);

  // A new coupon every run, because the used count never goes back.
  const HOUR = 60 * 60 * 1000;
  const { coupon } = await mustSucceed("POST", "/admin/coupons", {
    token: adminToken,
    body: {
      code: `CONC-${Date.now().toString(36).toUpperCase()}`,
      type: "percent",
      value: 10,
      usageLimit: 1,
      startsAt: new Date(Date.now() - HOUR).toISOString(),
      expiresAt: new Date(Date.now() + HOUR).toISOString(),
    },
  });
  const couponPath = `/admin/coupons/${coupon.id ?? coupon._id}`;

  try {
    // Carts are filled after the stock is set, one customer at a time.
    for (const customer of customers) await prepareCart(customer);

    const responses = await placeOrdersAtOnce(customers, coupon.code);
    const withCoupon = responses.filter(
      (response) => response.body?.data?.order?.coupon?.code === coupon.code,
    ).length;
    const after = await mustSucceed("GET", couponPath, { token: adminToken });

    return [
      ...checkResponses(responses),
      check("orders with the coupon", withCoupon, 1),
      check("coupon used count", after.coupon.usedCount, 1),
      // Failed orders must have given their unit back.
      check(
        "final stock",
        await getStock(adminToken),
        COUPON_SCENARIO_STOCK - 1,
      ),
    ].every(Boolean);
  } finally {
    await mustSucceed("DELETE", couponPath, { token: adminToken });
  }
};

const scenarios = { A: runLastUnit, B: runLastCouponUse };

const main = async () => {
  const requested = process.argv[2]?.toUpperCase();
  if (requested && !scenarios[requested]) {
    throw new Error("Unknown scenario. Use A or B.");
  }
  const names = requested ? [requested] : Object.keys(scenarios);

  // Logins happen once per run: the login route is rate limited.
  const adminToken = await login(
    settings.TEST_ADMIN_EMAIL,
    settings.TEST_ADMIN_PASSWORD,
  );
  const customers = [];
  for (const email of settings.TEST_CUSTOMER_EMAILS) {
    customers.push(await loginCustomer(email));
  }

  const categoryId = await getTestCategoryId(adminToken);
  let passed = true;
  try {
    await setCategoryActive(adminToken, categoryId, true);
    for (const name of names) {
      passed = (await scenarios[name](adminToken, customers)) && passed;
    }
  } finally {
    await setCategoryActive(adminToken, categoryId, false);
  }

  console.log(passed ? "\nAll checks passed." : "\nSome checks FAILED.");
  if (!passed) process.exitCode = 1;
};

try {
  await main();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
