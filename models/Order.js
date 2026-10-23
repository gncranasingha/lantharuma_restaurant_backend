const mongoose = require('mongoose');
const itemSchema = new mongoose.Schema(
  {
    food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food' },
    name: String,
    price: Number,
    qty: { type: Number, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    orderType: { type: String, enum: ['dine-in', 'takeaway', 'delivery'], default: 'dine-in' },
    tableNumber: { type: Number, default: null },
    address: { type: String, default: '' },
    note: { type: String, default: '' },
    items: [itemSchema],
    total: { type: Number, required: true },
    // pending -> preparing -> delivered -> finished (bill sent)
    status: { type: String, enum: ['pending', 'preparing', 'delivered', 'finished'], default: 'pending' },
    completedAt: { type: Date, default: null },
    billStatus: { type: String, enum: ['not_sent', 'sent', 'failed'], default: 'not_sent' },
    billSentAt: { type: Date, default: null },
    archived: { type: Boolean, default: false }, // "removed" from the active list; still counted in sales
     deleteAfter: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      expires: 0,
    },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);
orderSchema.virtual('ref').get(function () {
  return this._id.toString().slice(-5).toUpperCase();
});
module.exports = mongoose.model('Order', orderSchema);
