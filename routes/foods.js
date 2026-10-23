const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Food = require('../models/Food');
const auth = require('../middleware/auth');
const { UPLOAD_DIR } = require('../config/paths');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG or WebP images are allowed'))),
});
const uploadImage = (req, res, next) =>
  upload.single('image')(req, res, (err) =>
    err ? res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 2 MB' : err.message }) : next()
  );

const removeFile = (img) => {
  if (img && img.startsWith('/uploads/')) fs.unlink(path.join(UPLOAD_DIR, path.basename(img)), () => {});
};

// Public: menu (only available foods)
router.get('/', async (req, res) => {
  res.json(await Food.find({ available: true }).sort({ category: 1, name: 1 }));
});

// Admin: all foods
router.get('/all', auth, async (req, res) => {
  res.json(await Food.find().sort({ category: 1, name: 1 }));
});

const pick = (b, file) => {
  const o = {};
  for (const k of ['name', 'description', 'price', 'category', 'available']) if (b[k] !== undefined) o[k] = b[k];
  if (file) o.image = '/uploads/' + file.filename;
  return o;
};

router.post('/', auth, uploadImage, async (req, res) => {
  try {
    res.status(201).json(await Food.create(pick(req.body, req.file)));
  } catch (e) {
    if (req.file) removeFile('/uploads/' + req.file.filename);
    res.status(400).json({ message: e.message });
  }
});

router.put('/:id', auth, uploadImage, async (req, res) => {
  try {
    const old = await Food.findById(req.params.id);
    if (!old) {
      if (req.file) removeFile('/uploads/' + req.file.filename);
      return res.status(404).json({ message: 'Food not found' });
    }
    const food = await Food.findByIdAndUpdate(req.params.id, pick(req.body, req.file), { new: true, runValidators: true });
    if (req.file) removeFile(old.image); // replaced -> delete the old picture
    res.json(food);
  } catch (e) {
    if (req.file) removeFile('/uploads/' + req.file.filename);
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', auth, async (req, res) => {
  const food = await Food.findByIdAndDelete(req.params.id);
  if (food) removeFile(food.image);
  res.json({ ok: true });
});

module.exports = router;
