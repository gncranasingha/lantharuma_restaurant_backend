
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const connectDB = require('./config/db');
const seed = require('./utils/seed');

const app = express();

// Allowed frontend domains
const allowedOrigins = [
  'http://localhost:5173',
  'https://lantharuma-restaurant-frontend.vercel.app',
];

// CORS MUST be before API routes
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.log('Blocked CORS origin:', origin);
    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/config', (req, res) => {
  res.json({
    tableCount: Number(process.env.TABLE_COUNT || 7),
    restaurantName:
      process.env.RESTAURANT_NAME || 'ලන්තෑරුම Family Restaurant',
  });
});

app.use(
  '/uploads',
  express.static(require('./config/paths').UPLOAD_DIR, {
    maxAge: '7d',
  })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/foods', require('./routes/foods'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/sales', require('./routes/sales'));

// Serve React build if available
const dist = path.join(__dirname, '../client/dist');

if (fs.existsSync(dist)) {
  app.use(express.static(dist));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }

    res.sendFile(path.join(dist, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;

connectDB()
  .then(seed)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
