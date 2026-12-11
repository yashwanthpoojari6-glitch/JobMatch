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
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'video/webm',
  'video/mp4',
]);
const ALLOWED_CHAT_MIME_TYPES = new Set([
  ...ALLOWED_FEED_MIME_TYPES,
  ...ALLOWED_AUDIO_MIME_TYPES,
]);
const ALLOWED_PDF_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

function normalizeMime(mimetype) {
  return String(mimetype || '')
    .toLowerCase()
    .split(';')[0]
    .trim();
}

function isPdfUpload(file) {
  const mime = normalizeMime(file?.mimetype);
  if (ALLOWED_PDF_MIME_TYPES.has(mime)) return true;
  if (
    (!mime || mime === 'application/octet-stream') &&
    String(file?.originalname || '').toLowerCase().endsWith('.pdf')
  ) {
    return true;
  }
  return false;
}

const memoryStorage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(normalizeMime(file.mimetype))) {
    const err = new Error('Only JPG, PNG, and WEBP image files are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const feedFileFilter = (_req, file, cb) => {
  if (!ALLOWED_FEED_MIME_TYPES.has(normalizeMime(file.mimetype))) {
    const err = new Error('Only JPG, PNG, WebP images and MP4, WebM, MOV videos are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const audioFileFilter = (_req, file, cb) => {
  if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizeMime(file.mimetype))) {
    const err = new Error('Only WebM, OGG, MP4, MP3, or WAV audio recordings are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const chatFileFilter = (_req, file, cb) => {
  if (!ALLOWED_CHAT_MIME_TYPES.has(normalizeMime(file.mimetype))) {
    const err = new Error('Only JPG, PNG, WebP images, MP4/WebM/MOV videos, or audio notes are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const pdfFileFilter = (_req, file, cb) => {
  if (!isPdfUpload(file)) {
    const err = new Error('Only PDF (.pdf) resume files are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const applicationFileFilter = (_req, file, cb) => {
  if (file.fieldname === 'resume') {
    return pdfFileFilter(_req, file, cb);
  }
  if (file.fieldname === 'voiceNote') {
    return audioFileFilter(_req, file, cb);
  }
  const err = new Error('Unexpected upload field.');
  err.statusCode = 400;
  return cb(err, false);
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
  fileFilter: chatFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max for 1-on-1 chat media & voice notes
  },
});

const workSampleUpload = multer({
  storage: memoryStorage,
  fileFilter: feedFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max for worker proof-of-work photo/video
  },
});

const voiceIntroUpload = multer({
  storage: memoryStorage,
  fileFilter: audioFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max for 15-second voice intro
  },
});

const voiceNoteUpload = multer({
  storage: memoryStorage,
  fileFilter: audioFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max for job application voice note
  },
});

const resumeUpload = multer({
  storage: memoryStorage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max for student PDF resume
  },
});

const applicationAttachmentUpload = multer({
  storage: memoryStorage,
  fileFilter: applicationFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per attachment (voiceNote or resume PDF)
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
          message: sizeMsg || 'File exceeds the maximum allowed size limit.',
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

const wrapFieldsMulter = (multerInstance, fields, sizeMsg) => (req, res, next) => {
  multerInstance.fields(fields)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: sizeMsg || 'File exceeds the maximum allowed size limit.',
        });
      }
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Invalid attachment upload.',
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
const handleWorkSampleUpload = wrapSingleMulter(
  workSampleUpload,
  'media',
  'Work sample exceeds the 20 MB maximum file size limit.'
);
const handleVoiceIntroUpload = wrapSingleMulter(
  voiceIntroUpload,
  'audio',
  'Voice intro audio exceeds the 5 MB maximum file size limit.'
);
const DOC_OR_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function docOrImageFileFilter(req, file, cb) {
  const mime = String(file.mimetype || '').toLowerCase();
  if (DOC_OR_IMAGE_MIME_TYPES.has(mime)) {
    return cb(null, true);
  }
  const err = new Error('Only PDF, JPG, PNG, or WEBP files are allowed.');
  err.statusCode = 400;
  return cb(err, false);
}

const docOrImageUpload = multer({
  storage: memoryStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: docOrImageFileFilter,
});

const handleVoiceNoteUpload = wrapSingleMulter(
  voiceNoteUpload,
  'voiceNote',
  'Voice note exceeds the 5 MB maximum file size limit.'
);
const handleResumeUpload = wrapSingleMulter(
  resumeUpload,
  'resume',
  'Resume PDF exceeds the 5 MB maximum file size limit.'
);
const handleApplicationUpload = wrapFieldsMulter(
  applicationAttachmentUpload,
  [
    { name: 'voiceNote', maxCount: 1 },
    { name: 'resume', maxCount: 1 },
  ],
  'Attachment exceeds the 5 MB maximum file size limit.'
);
const handleDocumentOrImageUpload = (fieldName = 'file') =>
  wrapSingleMulter(
    docOrImageUpload,
    fieldName,
    'Uploaded file exceeds the 5 MB maximum file size limit.'
  );

module.exports = {
  upload,
  avatarUpload,
  feedUpload,
  chatMediaUpload,
  workSampleUpload,
  voiceIntroUpload,
  voiceNoteUpload,
  resumeUpload,
  applicationAttachmentUpload,
  handleSingleUpload,
  handleAvatarUpload,
  handleFeedUpload,
  handleChatMediaUpload,
  handleWorkSampleUpload,
  handleVoiceIntroUpload,
  handleVoiceNoteUpload,
  handleResumeUpload,
  handleApplicationUpload,
  handleDocumentOrImageUpload,
};
