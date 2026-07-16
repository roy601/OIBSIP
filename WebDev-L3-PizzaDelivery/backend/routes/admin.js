const express = require('express');
const router = express.Router();

const Inventory = require('../models/Inventory');
const Order = require('../models/Order');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const STATUS_FLOW = ['Order Received', 'In Kitchen', 'Sent to Delivery'];
const POPULATE_PATH = 'pizza.base pizza.sauce pizza.cheese pizza.veggies';
const POPULATE_FIELDS = 'name category price';

// Admin accounts are never created through /api/auth/register — they're
// bootstrapped by the seed script (or promoted directly in the DB), so
// there's no public path from "sign up" to "admin".
router.use(protect, adminOnly);

// ── GET /api/admin/inventory ──────────────────────────────
router.get('/inventory', async (req, res, next) => {
  try {
    const items = await Inventory.find().sort({ category: 1, name: 1 });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

// ── PATCH /api/admin/inventory/:id ────────────────────────
// Manual stock update.
router.patch('/inventory/:id', async (req, res, next) => {
  try {
    const { stock } = req.body;
    if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ message: 'stock must be a non-negative integer' });
    }

    const item = await Inventory.findByIdAndUpdate(
      req.params.id,
      { stock },
      { new: true, runValidators: true }
    );
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    res.json({ item });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/admin/orders ──────────────────────────────────
router.get('/orders', async (req, res, next) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .populate('user', 'name email')
      .populate(POPULATE_PATH, POPULATE_FIELDS);
    res.json({ orders });
  } catch (error) {
    next(error);
  }
});

// ── PATCH /api/admin/orders/:id/status ─────────────────────
router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!STATUS_FLOW.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${STATUS_FLOW.join(', ')}` });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    )
      .populate('user', 'name email')
      .populate(POPULATE_PATH, POPULATE_FIELDS);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json({ order });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
