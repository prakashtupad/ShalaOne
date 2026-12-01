const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const SiteContent = require('../models/SiteContent');
const { getDbStatus } = require('../config/db');
const { KES_SCHOOL_ID } = require('../config/seedDefaultTemplate');
const memoryStore = require('../utils/memoryStore');
const { DEFAULT_SITE_CONTENT } = require('../scripts/seedSiteContent');
const { offloadBase64Image, deleteTenantAsset } = require('../services/storageService');

const ALLOWED_SECTIONS = ['hero_carousel', 'about_us', 'campus_life', 'leadership'];
const seededSchools = new Set();

const ALLOWED_UPDATE_FIELDS = [
  'section',
  'title',
  'titleKn',
  'subtitle',
  'subtitleKn',
  'description',
  'descriptionKn',
  'secondaryDescription',
  'imageUrl',
  'caption',
  'primaryButtonText',
  'primaryButtonTextKn',
  'primaryButtonLink',
  'secondaryButtonText',
  'secondaryButtonTextKn',
  'secondaryButtonLink',
  'pillar1Title',
  'pillar1Description',
  'pillar2Title',
  'pillar2Description',
  'governanceTitle',
  'governanceSubtitle',
  'displayOrder',
  'isActive',
];

function sanitizeSafeLink(value, fallback = '') {
  const str = String(value || '').trim();
  if (!str) return fallback;
  if (/^(#|\/|https?:\/\/)/i.test(str)) return str;
  return fallback;
}

function sanitizeSafeImageUrl(value) {
  const str = String(value || '').trim();
  if (!str) return '';
  if (/^(\/|https?:\/\/|data:image\/(jpeg|jpg|png|webp|gif);base64,)/i.test(str)) return str;
  return '';
}

function hasValidAdminToken(req, schoolId) {
  try {
    const auth = req.headers?.authorization || '';
    if (!auth.startsWith('Bearer ')) return false;
    const token = auth.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'kes_jwt_secret_khanatti_2026';
    const decoded = jwt.verify(token, secret);
    if (decoded.role === 'super_admin') return true;
    if (!['admin', 'school_admin'].includes(decoded.role)) return false;
    return !schoolId || String(decoded.schoolId) === String(schoolId);
  } catch {
    return false;
  }
}

async function ensureSeededIfEmpty(schoolId) {
  const sidKey = String(schoolId || KES_SCHOOL_ID);
  if (seededSchools.has(sidKey)) return;
  const dbStatus = getDbStatus();
  if (!dbStatus.isConnected) return;

  try {
    for (const sec of ALLOWED_SECTIONS) {
      const count = await SiteContent.countDocuments({ schoolId: sidKey, section: sec });
      if (count === 0) {
        const itemsForSec = DEFAULT_SITE_CONTENT.filter((i) => i.section === sec).map(
          ({ _id, ...rest }) => ({ ...rest, schoolId: sidKey })
        );
        if (itemsForSec.length > 0) {
          await SiteContent.insertMany(itemsForSec);
          console.log(`[SiteContent] Auto-seeded ${itemsForSec.length} default items for school ${sidKey} ("${sec}").`);
        }
      }
    }
    seededSchools.add(sidKey);
  } catch (err) {
    console.error('[SiteContent Auto-Seed Error]', err.message);
  }
}

/**
 * GET /api/v1/content?section=hero_carousel|about_us|campus_life
 * Publicly accessible endpoint to fetch active website CMS content.
 */
exports.getSiteContent = async (req, res) => {
  try {
    const { section, includeInactive } = req.query;
    const schoolId = req.schoolId || KES_SCHOOL_ID;
    const dbStatus = getDbStatus();
    const isAdminRequest = Boolean(req.headers?.authorization) || includeInactive === 'true';

    res.set('Vary', 'x-school-slug, Authorization');
    if (isAdminRequest) {
      res.set('Cache-Control', 'private, no-store');
    } else {
      res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    }

    if (dbStatus.isConnected) {
      await ensureSeededIfEmpty(schoolId);

      const filter = { schoolId };
      if (section && ALLOWED_SECTIONS.includes(section)) {
        filter.section = section;
      }
      const allowInactive = includeInactive === 'true' && hasValidAdminToken(req, schoolId);
      if (!allowInactive) {
        filter.isActive = true;
      }

      const items = await SiteContent.find(filter)
        .sort({ displayOrder: 1, createdAt: -1 })
        .lean();

      return res.status(200).json({
        success: true,
        count: items.length,
        data: items,
        items,
      });
    }

    // MemoryStore fallback
    let results = [...(memoryStore.siteContent || [])].filter(
      (item) => String(item.schoolId || KES_SCHOOL_ID) === String(schoolId)
    );
    if (section && ALLOWED_SECTIONS.includes(section)) {
      results = results.filter((item) => item.section === section);
    }
    if (includeInactive !== 'true') {
      results = results.filter((item) => item.isActive !== false);
    }

    results.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

    return res.status(200).json({
      success: true,
      count: results.length,
      data: results,
      items: results,
    });
  } catch (error) {
    console.error('[SiteContentController getSiteContent Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to load website content.',
      message: 'Failed to load website content.',
    });
  }
};

/**
 * POST /api/v1/content
 * Admin only: Create a new Hero Carousel slide, About Us block, or Campus Life card.
 */
exports.createSiteContent = async (req, res) => {
  try {
    const {
      section,
      title,
      titleKn = '',
      subtitle = '',
      subtitleKn = '',
      description,
      descriptionKn = '',
      secondaryDescription = '',
      imageUrl,
      caption = '',
      primaryButtonText = 'Enquire for 2026–27',
      primaryButtonLink = '#enquiry',
      secondaryButtonText = '',
      secondaryButtonLink = '',
      pillar1Title = 'Our Approved Vision',
      pillar1Description = '',
      pillar2Title = 'Our Learning Approach',
      pillar2Description = '',
      governanceTitle = 'Khanatti Education Society Governance',
      governanceSubtitle = '',
      displayOrder = 0,
      isActive = true,
    } = req.body || {};

    if (!section || !ALLOWED_SECTIONS.includes(section)) {
      return res.status(400).json({
        success: false,
        error: 'Valid section (hero_carousel, about_us, or campus_life) is required.',
        message: 'Valid section (hero_carousel, about_us, or campus_life) is required.',
      });
    }

    if (!title || !description || !imageUrl) {
      return res.status(400).json({
        success: false,
        error: 'Title, Description, and Image URL are required.',
        message: 'Title, Description, and Image URL are required.',
      });
    }

    const safeImageUrl = sanitizeSafeImageUrl(imageUrl);
    if (!safeImageUrl) {
      return res.status(400).json({
        success: false,
        error: 'Image URL must be a valid relative path, https:// URL, or uploaded image.',
        message: 'Image URL must be a valid relative path, https:// URL, or uploaded image.',
      });
    }

    const schoolSlug = req.school?.slug || req.headers['x-school-slug'] || 'platform';
    const offloaded = await offloadBase64Image(safeImageUrl, schoolSlug, 'site');

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const payload = {
      schoolId,
      section,
      title: String(title).trim(),
      titleKn: String(titleKn || '').trim(),
      subtitle: String(subtitle || '').trim(),
      subtitleKn: String(subtitleKn || '').trim(),
      description: String(description).trim(),
      descriptionKn: String(descriptionKn || '').trim(),
      secondaryDescription: String(secondaryDescription || '').trim(),
      imageUrl: offloaded.url || safeImageUrl,
      imageKey: offloaded.storageKey || '',
      caption: String(caption || '').trim(),
      primaryButtonText: String(primaryButtonText || '').trim(),
      primaryButtonLink: sanitizeSafeLink(primaryButtonLink, '#enquiry'),
      secondaryButtonText: String(secondaryButtonText || '').trim(),
      secondaryButtonLink: sanitizeSafeLink(secondaryButtonLink, ''),
      pillar1Title: String(pillar1Title || '').trim(),
      pillar1Description: String(pillar1Description || '').trim(),
      pillar2Title: String(pillar2Title || '').trim(),
      pillar2Description: String(pillar2Description || '').trim(),
      governanceTitle: String(governanceTitle || '').trim(),
      governanceSubtitle: String(governanceSubtitle || '').trim(),
      displayOrder: Number(displayOrder) || 0,
      isActive: isActive !== false,
    };

    const dbStatus = getDbStatus();

    if (dbStatus.isConnected) {
      const created = await SiteContent.create(payload);
      return res.status(201).json({
        success: true,
        message: 'Website content item created successfully.',
        data: created,
        item: created,
      });
    }

    const newMemItem = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    memoryStore.siteContent.push(newMemItem);

    return res.status(201).json({
      success: true,
      message: 'Website content item created successfully.',
      data: newMemItem,
      item: newMemItem,
    });
  } catch (error) {
    console.error('[SiteContentController createSiteContent Error]', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to create content item.',
      message: error.message || 'Failed to create content item.',
    });
  }
};

/**
 * PUT /api/v1/content/:id
 * Admin only: Update an existing Hero Carousel slide, About Us block, or Campus Life card.
 */
exports.updateSiteContent = async (req, res) => {
  try {
    const { id } = req.params;
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const updates = {};
    for (const key of ALLOWED_UPDATE_FIELDS) {
      if (req.body && req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.section !== undefined && !ALLOWED_SECTIONS.includes(updates.section)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid CMS section.',
        message: 'Invalid CMS section.',
      });
    }
    if (updates.imageUrl !== undefined) {
      const safeImg = sanitizeSafeImageUrl(updates.imageUrl);
      if (!safeImg) {
        return res.status(400).json({
          success: false,
          error: 'Image URL must be a valid relative path, https:// URL, or uploaded image.',
          message: 'Image URL must be a valid relative path, https:// URL, or uploaded image.',
        });
      }
      const schoolSlug = req.school?.slug || req.headers['x-school-slug'] || 'platform';
      const offloaded = await offloadBase64Image(safeImg, schoolSlug, 'site');
      updates.imageUrl = offloaded.url || safeImg;
      if (offloaded.storageKey) {
        updates.imageKey = offloaded.storageKey;
      }
    }
    if (updates.primaryButtonLink !== undefined) {
      updates.primaryButtonLink = sanitizeSafeLink(updates.primaryButtonLink, '#enquiry');
    }
    if (updates.secondaryButtonLink !== undefined) {
      updates.secondaryButtonLink = sanitizeSafeLink(updates.secondaryButtonLink, '');
    }
    if (updates.displayOrder !== undefined) {
      updates.displayOrder = Number(updates.displayOrder) || 0;
    }

    const dbStatus = getDbStatus();

    if (dbStatus.isConnected && mongoose.Types.ObjectId.isValid(id)) {
      const updated = await SiteContent.findOneAndUpdate(
        { _id: id, schoolId },
        updates,
        {
          new: true,
          runValidators: true,
        }
      );

      if (updated) {
        return res.status(200).json({
          success: true,
          message: 'Website content updated successfully.',
          data: updated,
          item: updated,
        });
      }
    }

    // MemoryStore fallback
    const memItem = (memoryStore.siteContent || []).find(
      (item) =>
        String(item._id) === String(id) &&
        String(item.schoolId || KES_SCHOOL_ID) === String(schoolId)
    );
    if (!memItem) {
      return res.status(404).json({
        success: false,
        error: 'Content item not found.',
        message: 'Content item not found.',
      });
    }

    Object.assign(memItem, updates, { updatedAt: new Date() });

    return res.status(200).json({
      success: true,
      message: 'Website content updated successfully.',
      data: memItem,
      item: memItem,
    });
  } catch (error) {
    console.error('[SiteContentController updateSiteContent Error]', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to update content item.',
      message: error.message || 'Failed to update content item.',
    });
  }
};

/**
 * DELETE /api/v1/content/:id
 * Admin only: Delete a Hero Carousel slide, About Us item, or Campus Life card.
 */
exports.deleteSiteContent = async (req, res) => {
  try {
    const { id } = req.params;
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const dbStatus = getDbStatus();

    if (dbStatus.isConnected && mongoose.Types.ObjectId.isValid(id)) {
      const deleted = await SiteContent.findOneAndDelete({ _id: id, schoolId }).lean();
      if (deleted?.imageKey) {
        await deleteTenantAsset(deleted.imageKey);
      }
    }

    const idx = (memoryStore.siteContent || []).findIndex(
      (item) =>
        String(item._id) === String(id) &&
        String(item.schoolId || KES_SCHOOL_ID) === String(schoolId)
    );
    if (idx !== -1) {
      memoryStore.siteContent.splice(idx, 1);
    }

    return res.status(200).json({
      success: true,
      message: 'Content item deleted successfully.',
    });
  } catch (error) {
    console.error('[SiteContentController deleteSiteContent Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete content item.',
      message: 'Failed to delete content item.',
    });
  }
};
