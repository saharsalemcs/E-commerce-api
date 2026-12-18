// Usage: node scripts/syncIndexes.js
// Rebuilds the ShippingZone indexes to match the schema. syncIndexes() DROPS
// every index that is not in the schema, so it is blocked in production.
import config from "../src/config/index.js";
import { connectDB, disconnectDB } from "../src/config/database.js";
import { ShippingZone } from "../src/modules/shipping/shipping-zone.model.js";

if (config.isProduction) {
  console.error("syncIndexes is blocked when NODE_ENV=production.");
  process.exit(1);
}

await connectDB();
const dropped = await ShippingZone.syncIndexes();
console.log("Dropped indexes:", dropped);
console.log("Indexes now:", await ShippingZone.collection.indexes());

await disconnectDB();
