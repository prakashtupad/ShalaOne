require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { ensurePlatformSeeded } = require('../config/seedDefaultTemplate');

async function migrateKesToTenant1() {
  const ok = await connectDB();
  if (!ok) {
    console.error('[Migration] Failed to connect to MongoDB. Check MONGODB_URI in server/.env');
    process.exit(1);
  }

  console.log('[Migration] Running KES -> Tenant #1 migration and Super Admin seeding...');
  await ensurePlatformSeeded({ force: true });
  console.log('[Migration] Completed successfully.');
  await mongoose.disconnect();
  process.exit(0);
}

if (require.main === module) {
  migrateKesToTenant1();
}

module.exports = migrateKesToTenant1;
