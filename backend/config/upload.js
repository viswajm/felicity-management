// File upload configuration using multer
// Note: Requires 'multer' package to be installed

/**
 * Multer configuration for file uploads
 * This is a placeholder configuration - uncomment when multer is installed
 */


const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directories exist
const uploadDirs = {
  profileImages: 'uploads/profile-images',
  eventImages: 'uploads/event-images'
};

Object.values(uploadDirs).forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadType = req.uploadType || 'general';
    const dir = uploadDirs[uploadType] || 'uploads';
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Accept images only
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

// Multer upload instance
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

module.exports = {
  upload,
  uploadDirs
};


// Placeholder export until multer is installed
module.exports = {
  upload: null,
  uploadDirs: {
    profileImages: 'uploads/profile-images',
    eventImages: 'uploads/event-images'
  }
};
