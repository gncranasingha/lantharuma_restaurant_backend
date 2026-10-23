const mongoose = require('mongoose');
module.exports = mongoose.model(
  'ManualSale',
  new mongoose.Schema(
    {
      description: { type: String, default: 'Manual sale' },
      amount: { type: Number, required: true, min: 0 },
      type: { type: String, enum: ['dine-in', 'other'], default: 'dine-in' },
      date: { type: Date, default: Date.now },
      deleteAfter: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      expires: 0,
    },
    },
    { timestamps: true }
  )
);
