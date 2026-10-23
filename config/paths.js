const path = require('path');
// Food images are saved here (inside the project). Override with UPLOAD_DIR to point at a persistent disk.
module.exports = { UPLOAD_DIR: process.env.UPLOAD_DIR || path.join(__dirname, '../uploads') };
