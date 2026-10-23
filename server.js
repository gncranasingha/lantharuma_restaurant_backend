require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const seed = require('./utils/seed');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/config', (req, res) =>
  res.json({ tableCount: Number(process.env.TABLE_COUNT || 7), restaurantName: process.env.RESTAURANT_NAME || 'ලන්තෑරුම Family Restaurant' })
);
app.use('/uploads', express.static(require('./config/paths').UPLOAD_DIR, { maxAge: '7d' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/foods', require('./routes/foods'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/sales', require('./routes/sales'));

// Serve the built React app (single-service hosting)
const dist = path.join(__dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => (req.path.startsWith('/api') ? next() : res.sendFile(path.join(dist, 'index.html'))));
}

const PORT = process.env.PORT || 5000;
connectDB()
  .then(seed)
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((e) => { console.error(e.message); process.exit(1); });
