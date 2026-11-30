const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');

const LOCAL_UPLOADS_ROOT = path.join(__dirname, '../../public/uploads');

let cachedS3Client = null;

function isObjectStorageConfigured() {
  return Boolean(
    process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
}

function getS3Client() {
  if (!cachedS3Client && isObjectStorageConfigured()) {
    const config = {
      region: process.env.S3_REGION || 'auto',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      },
    };
    if (process.env.S3_ENDPOINT) {
      config.endpoint = process.env.S3_ENDPOINT;
    }
    cachedS3Client = new S3Client(config);
  }
  return cachedS3Client;
}

function getPublicUrlForKey(storageKey) {
  const base = (process.env.S3_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (base) return `${base}/${storageKey}`;
  const bucket = process.env.S3_BUCKET || 'shalaone-assets';
  const region = process.env.S3_REGION || 'us-east-1';
  return `https://${bucket}.s3.${region}.amazonaws.com/${storageKey}`;
}

/**
 * Optimizes an image buffer via Sharp (auto-rotate, resize, WebP q=80) and uploads
 * to S3-compatible object storage (Cloudflare R2 / AWS S3) under tenant-isolated key:
 *   tenants/{schoolSlug}/{category}/{timestamp}-{random}.webp
 * Falls back gracefully to local disk (`server/public/uploads/...`) when S3_BUCKET
 * is not configured in local dev, or compressed WebP data URL on read-only serverless.
 */
async function uploadTenantImage(fileBuffer, schoolSlug, category = 'general', options = {}) {
  if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
    throw new Error('Valid image buffer is required.');
  }

  const safeSlug =
    String(schoolSlug || 'platform')
      .replace(/[^a-z0-9-_]/gi, '')
      .toLowerCase() || 'platform';
  const safeCategory =
    String(category || 'general')
      .replace(/[^a-z0-9-_]/gi, '')
      .toLowerCase() || 'general';

  const maxWidth =
    options.width ||
    (safeCategory === 'students' ? 400 : safeCategory === 'branding' ? 512 : 1200);
  const quality = options.quality || 80;

  // Compress & convert to lightweight WebP (~15-45 KB instead of 2+ MB)
  let optimizedBuffer;
  try {
    optimizedBuffer = await sharp(fileBuffer)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  } catch {
    optimizedBuffer = fileBuffer;
  }

  const uniqueId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const storageKey = `tenants/${safeSlug}/${safeCategory}/${uniqueId}.webp`;

  // 1. S3-Compatible Object Storage (Cloudflare R2 / AWS S3)
  if (isObjectStorageConfigured()) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: storageKey,
        Body: optimizedBuffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    return {
      url: getPublicUrlForKey(storageKey),
      storageKey,
      provider: 's3',
      sizeBytes: optimizedBuffer.length,
    };
  }

  // 2. Local development filesystem fallback (`server/public/uploads/tenants/...`)
  if (!process.env.VERCEL) {
    const targetPath = path.join(LOCAL_UPLOADS_ROOT, storageKey);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, optimizedBuffer);
    return {
      url: `/uploads/${storageKey}`,
      storageKey,
      provider: 'local',
      sizeBytes: optimizedBuffer.length,
    };
  }

  // 3. Serverless fallback when S3_BUCKET is not yet configured (compressed WebP data URL)
  const webpDataUrl = `data:image/webp;base64,${optimizedBuffer.toString('base64')}`;
  return {
    url: webpDataUrl,
    storageKey: '',
    provider: 'inline-webp',
    sizeBytes: optimizedBuffer.length,
  };
}

/**
 * Safeguard helper: if a string is a Base64 `data:image/...;base64,...` URI,
 * converts it to a Buffer, optimizes with Sharp, and offloads via uploadTenantImage().
 * Non-base64 URLs are returned unchanged.
 */
async function offloadBase64Image(value, schoolSlug, category = 'general', options = {}) {
  const str = String(value || '').trim();
  if (!str.startsWith('data:image/')) {
    return { url: str, storageKey: '', wasOffloaded: false };
  }

  const match = str.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/s);
  if (!match) {
    return { url: str, storageKey: '', wasOffloaded: false };
  }

  const buffer = Buffer.from(match[1], 'base64');
  const uploaded = await uploadTenantImage(buffer, schoolSlug, category, options);
  return {
    url: uploaded.url,
    storageKey: uploaded.storageKey,
    wasOffloaded: true,
    sizeBytes: uploaded.sizeBytes,
  };
}

/**
 * Deletes an old object from S3/R2 (or local uploads) when replaced or removed.
 */
async function deleteTenantAsset(storageKey) {
  if (!storageKey || !String(storageKey).startsWith('tenants/')) return;
  try {
    if (isObjectStorageConfigured()) {
      const client = getS3Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: storageKey,
        })
      );
      return;
    }
    if (!process.env.VERCEL) {
      const targetPath = path.join(LOCAL_UPLOADS_ROOT, storageKey);
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    }
  } catch (err) {
    console.warn('[StorageService] Non-fatal asset delete warning:', storageKey, err.message);
  }
}

module.exports = {
  isObjectStorageConfigured,
  uploadTenantImage,
  offloadBase64Image,
  deleteTenantAsset,
};
