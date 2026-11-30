/**
 * One-time / repeatable migration script:
 * Scans all `students` (photoUrl) and `sitecontents` (imageUrl) documents for
 * inline Base64 `data:image/...;base64,...` strings, compresses them to WebP
 * via Sharp, uploads them to S3/R2 object storage (under tenants/{slug}/...),
 * and replaces the MongoDB fields with short HTTPS URLs + storage keys.
 *
 * Usage:
 *   node server/src/scripts/migrateBase64ToObjectStorage.js
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const School = require('../models/School');
const Student = require('../models/Student');
const SiteContent = require('../models/SiteContent');
const {
  isObjectStorageConfigured,
  offloadBase64Image,
} = require('../services/storageService');

async function migrate() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in server/.env');
  }
  if (!isObjectStorageConfigured()) {
    console.warn(
      '[Migrate] S3_BUCKET / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY not set. Using local uploads fallback (for production R2/S3 migration, configure S3_* env vars first).'
    );
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('[Migrate] Connected to MongoDB.');

  const schools = await School.find().select('_id slug').lean();
  const slugById = new Map(schools.map((s) => [String(s._id), s.slug]));

  // 1. Migrate Student passport photos
  const base64Students = await Student.find({
    photoUrl: { $regex: '^data:image/' },
  }).select('_id schoolId admissionNumber photoUrl');

  console.log(`[Migrate] Found ${base64Students.length} students with inline Base64 photos.`);
  let migratedStudents = 0;
  for (const st of base64Students) {
    const slug = slugById.get(String(st.schoolId)) || 'platform';
    try {
      const offloaded = await offloadBase64Image(st.photoUrl, slug, 'students');
      if (offloaded.wasOffloaded && offloaded.url && !offloaded.url.startsWith('data:')) {
        await Student.updateOne(
          { _id: st._id },
          { $set: { photoUrl: offloaded.url, photoKey: offloaded.storageKey } }
        );
        migratedStudents++;
      }
    } catch (err) {
      console.error(`[Migrate] Failed student ${st.admissionNumber}:`, err.message);
    }
  }
  console.log(`[Migrate] Migrated ${migratedStudents}/${base64Students.length} student photos.`);

  // 2. Migrate SiteContent CMS images
  const base64Cms = await SiteContent.find({
    imageUrl: { $regex: '^data:image/' },
  }).select('_id schoolId section title imageUrl');

  console.log(`[Migrate] Found ${base64Cms.length} CMS items with inline Base64 images.`);
  let migratedCms = 0;
  for (const item of base64Cms) {
    const slug = slugById.get(String(item.schoolId)) || 'platform';
    try {
      const offloaded = await offloadBase64Image(item.imageUrl, slug, 'site');
      if (offloaded.wasOffloaded && offloaded.url && !offloaded.url.startsWith('data:')) {
        await SiteContent.updateOne(
          { _id: item._id },
          { $set: { imageUrl: offloaded.url, imageKey: offloaded.storageKey } }
        );
        migratedCms++;
      }
    } catch (err) {
      console.error(`[Migrate] Failed CMS item "${item.title}":`, err.message);
    }
  }
  console.log(`[Migrate] Migrated ${migratedCms}/${base64Cms.length} CMS images.`);

  await mongoose.disconnect();
  console.log('[Migrate] Completed successfully!');
}

migrate().catch((err) => {
  console.error('[Migrate Fatal Error]', err);
  process.exit(1);
});
