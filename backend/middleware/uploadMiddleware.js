const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_FEED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const memoryStorage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new Error('Only JPG, PNG, and WEBP image files are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const feedFileFilter = (_req, file, cb) => {
  if (!ALLOWED_FEED_MIME_TYPES.has(file.mimetype)) {
    const err = new Error('Only JPG, PNG, WebP images and MP4, WebM, MOV videos are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const upload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max for work photos & ID proofs
  },
});

const avatarUpload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB max for avatars
  },
});

const feedUpload = multer({
  storage: memoryStorage,
  fileFilter: feedFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max for Global Feed media
  },
});

const chatMediaUpload = multer({
  storage: memoryStorage,
  fileFilter: feedFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max for 1-on-1 chat media
  },
});

/**
 * Wraps multer's single(fieldName) so MIME / file-size errors return clean HTTP 400 JSON.
 */
const wrapSingleMulter = (multerInstance, fieldName, sizeMsg) => (req, res, next) => {
  multerInstance.single(fieldName)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: sizeMsg || 'Image exceeds the maximum file size limit.',
        });
      }
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Invalid media upload.',
    });
  });
};

const handleSingleUpload = (fieldName) =>
  wrapSingleMulter(upload, fieldName, 'Image exceeds the 5 MB maximum file size limit.');
const handleAvatarUpload = wrapSingleMulter(
  avatarUpload,
  'avatar',
  'Image exceeds the 3 MB maximum file size limit.'
);
const handleFeedUpload = wrapSingleMulter(
  feedUpload,
  'media',
  'Media file exceeds the 20 MB maximum file size limit.'
);
const handleChatMediaUpload = wrapSingleMulter(
  chatMediaUpload,
  'media',
  'Media file exceeds the 20 MB maximum file size limit.'
);

module.exports = {
  upload,
  avatarUpload,
  feedUpload,
  chatMediaUpload,
  handleSingleUpload,
  handleAvatarUpload,
  handleFeedUpload,
  handleChatMediaUpload,
};
