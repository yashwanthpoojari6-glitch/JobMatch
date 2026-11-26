const cloudinary = require('cloudinary').v2;

function hasCloudinaryConfig() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  if (!hasCloudinaryConfig()) {
    const err = new Error('Cloudinary credentials are not configured in backend/.env');
    err.statusCode = 503;
    throw err;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Streams an in-memory Buffer (from multer memoryStorage) directly to Cloudinary.
 */
function uploadBufferToCloudinary(buffer, { folder, resourceType = 'auto' } = {}) {
  configureCloudinary();

  return new Promise((resolve, reject) => {
    const options = {
      resource_type: resourceType,
    };
    if (folder) {
      options.folder = folder;
    }

    const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error || !result) {
        return reject(error || new Error('Cloudinary upload failed without result.'));
      }
      return resolve({
        secureUrl: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
      });
    });

    uploadStream.end(buffer);
  });
}

/**
 * Best-effort deletes a Cloudinary asset given its res.cloudinary.com secure_url.
 * Gracefully no-ops on empty strings, legacy /uploads/... URLs, or missing credentials.
 */
async function deleteFromCloudinaryByUrl(url) {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) {
    return;
  }
  if (!hasCloudinaryConfig()) {
    return;
  }

  try {
    configureCloudinary();
    const resourceType = url.includes('/video/upload/') ? 'video' : 'image';

    const uploadMarker = '/upload/';
    const markerIndex = url.indexOf(uploadMarker);
    if (markerIndex === -1) return;

    let remainder = url.slice(markerIndex + uploadMarker.length).split('?')[0];
    remainder = remainder.replace(/^v\d+\//, '');
    const publicId = remainder.replace(/\.[^/.]+$/, '');

    if (!publicId) return;

    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType }).catch(() => {});
  } catch {
    // Best-effort cleanup only
  }
}

module.exports = {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
};
