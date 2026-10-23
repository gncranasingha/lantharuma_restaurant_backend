const router = require('express').Router();
const Order = require('../models/Order');
const ManualSale = require('../models/ManualSale');
const auth = require('../middleware/auth');

const OFFSET = () => Number(process.env.TZ_OFFSET_MINUTES ?? 330); // Sri Lanka = UTC+5:30

function dayRange(dateStr) {
  const now = new Date(Date.now() + OFFSET() * 60000);
  const [y, m, d] = (dateStr || now.toISOString().slice(0, 10)).split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - OFFSET() * 60000);
  return { start, end: new Date(start.getTime() + 86400000), date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
}

router.get('/daily', auth, async (req, res) => {
  const { start, end, date } = dayRange(req.query.date);
  const orders = await Order.find({ status: { $in: ['delivered', 'finished'] }, completedAt: { $gte: start, $lt: end } }).sort({ completedAt: 1 });
  const manual = await ManualSale.find({ date: { $gte: start, $lt: end } }).sort({ date: 1 });

  const dineIn = { count: 0, total: 0 };
  const other = { count: 0, total: 0 };
  for (const o of orders) {
    const bucket = o.orderType === 'dine-in' ? dineIn : other;
    bucket.count++; bucket.total += o.total;
  }
  for (const m of manual) {
    const bucket = m.type === 'dine-in' ? dineIn : other;
    bucket.count++; bucket.total += m.amount;
  }
  res.json({
    date, dineIn, other, grandTotal: dineIn.total + other.total,
    orders: orders.map((o) => ({ _id: o._id, ref: o.ref, orderType: o.orderType, tableNumber: o.tableNumber, total: o.total, completedAt: o.completedAt })),
    manual,
  });
});

router.post('/manual', auth, async (req, res) => {
  try {
    const { description, amount, type, date } = req.body;
    const doc = { description, amount: Number(amount), type };
    if (date) doc.date = new Date(new Date(`${date}T12:00:00Z`).getTime() - OFFSET() * 60000);
    res.status(201).json(await ManualSale.create(doc));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/manual/:id', auth, async (req, res) => {
  await ManualSale.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
