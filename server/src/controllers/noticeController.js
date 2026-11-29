const Notice = require('../models/Notice');
const { getDbStatus } = require('../config/db');
const { KES_SCHOOL_ID } = require('../config/seedDefaultTemplate');
const memoryStore = require('../utils/memoryStore');

exports.getActiveNotices = async (req, res) => {
  const schoolId = req.schoolId || KES_SCHOOL_ID;
  try {
    const dbStatus = getDbStatus();
    if (dbStatus.isConnected) {
      const notices = await Notice.find({ schoolId, isActive: true })
        .sort({ publishDate: -1, createdAt: -1 })
        .limit(9)
        .lean();

      return res.status(200).json({
        success: true,
        count: notices.length,
        data: notices,
      });
    }

    const memNotices = (memoryStore.notices || []).filter(
      (n) => String(n.schoolId || KES_SCHOOL_ID) === String(schoolId) && n.isActive !== false
    );
    return res.status(200).json({
      success: true,
      count: memNotices.length,
      data: memNotices,
    });
  } catch (error) {
    console.error('[NoticeController] Error fetching notices:', error.message);
    const memNotices = (memoryStore.notices || []).filter(
      (n) => String(n.schoolId || KES_SCHOOL_ID) === String(schoolId) && n.isActive !== false
    );
    return res.status(200).json({
      success: true,
      count: memNotices.length,
      data: memNotices,
    });
  }
};
