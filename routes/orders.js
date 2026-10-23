const router = require('express').Router();
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const Order = require('../models/Order');
const Food = require('../models/Food');
const auth = require('../middleware/auth');
const { sendBill } = require('../utils/whatsapp');

const TABLES = () => Number(process.env.TABLE_COUNT || 7);
const orderLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, message: { message: 'Too many orders, please wait a bit' } });

// ---------- PUBLIC (no account needed) ----------
router.post('/', orderLimiter, async (req, res) => {
  try {
    const { customerName, phone, orderType = 'dine-in', tableNumber, address = '', note = '', items } = req.body || {};
    if (!customerName?.trim()) return res.status(400).json({ message: 'Name is required' });
    if (!/^\+?[\d\s-]{9,15}$/.test(phone || '')) return res.status(400).json({ message: 'Enter a valid WhatsApp number' });
    if (!['dine-in', 'takeaway', 'delivery'].includes(orderType)) return res.status(400).json({ message: 'Invalid order type' });
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ message: 'Select at least one food item' });

    let table = null;
    if (orderType === 'dine-in') {
      table = Number(tableNumber);
      if (!Number.isInteger(table) || table < 1 || table > TABLES())
        return res.status(400).json({ message: `Table must be between 1 and ${TABLES()}` });
    }
    if (orderType === 'delivery' && !address.trim()) return res.status(400).json({ message: 'Delivery address is required' });

    const ids = items.map((i) => i.foodId).filter((id) => mongoose.isValidObjectId(id));
    const foods = await Food.find({ _id: { $in: ids }, available: true });
    const byId = Object.fromEntries(foods.map((f) => [f._id.toString(), f]));

    const lines = [];
    for (const i of items) {
      const food = byId[i.foodId];
      const qty = Math.floor(Number(i.qty));
      if (!food || !(qty >= 1 && qty <= 50)) return res.status(400).json({ message: 'An item in your order is unavailable' });
      lines.push({ food: food._id, name: food.name, price: food.price, qty }); // price comes from the DB, never the client
    }
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

    const order = await Order.create({
      customerName: customerName.trim(), phone: phone.trim(), orderType, tableNumber: table,
      address: address.trim(), note: note.trim().slice(0, 300), items: lines, total,
    });
    res.status(201).json(order);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Customer sees only the orders whose ids their own browser saved
router.get('/mine', async (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter((id) => mongoose.isValidObjectId(id)).slice(0, 20);
  const orders = await Order.find({ _id: { $in: ids } }).sort({ createdAt: -1 });
  res.json(orders.map((o) => ({
    _id: o._id, ref: o.ref, status: o.status, items: o.items, total: o.total,
    tableNumber: o.tableNumber, orderType: o.orderType, createdAt: o.createdAt,
  })));
});

// ---------- ADMIN ----------
router.get('/active', auth, async (req, res) => {
  res.json(await Order.find({ archived: false }).sort({ createdAt: 1 }));
});

router.patch('/:id/status', auth, async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'preparing', 'delivered'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  order.status = status;
  if (status === 'delivered' && !order.completedAt) order.completedAt = new Date();
  await order.save();
  res.json(order);
});

// Admin saves the order to a table
router.patch('/:id/table', auth, async (req, res) => {
  const table = Number(req.body.tableNumber);
  if (!Number.isInteger(table) || table < 1 || table > TABLES()) return res.status(400).json({ message: 'Invalid table' });
  const order = await Order.findByIdAndUpdate(req.params.id, { tableNumber: table, orderType: 'dine-in' }, { new: true });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
});

// Finish the order + send the bill to WhatsApp automatically
router.post('/:id/finish', auth, async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  order.status = 'finished';
  if (!order.completedAt) order.completedAt = new Date();
  const bill = await sendBill(order);
  order.billStatus = bill.sent ? 'sent' : 'failed';
  if (bill.sent) order.billSentAt = new Date();
  await order.save();
  res.json({ order, bill });
});

// Remove from the active list (delivered/finished only). Kept in the database so sales totals stay correct.
router.delete('/:id', auth, async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!['delivered', 'finished'].includes(order.status))
    return res.status(400).json({ message: 'Only delivered orders can be removed' });
  order.archived = true;
  await order.save();
  res.json({ ok: true });
});

module.exports = router;
