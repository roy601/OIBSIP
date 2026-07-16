const express = require('express');
const router = express.Router();

const Inventory = require('../models/Inventory');
const { protect } = require('../middleware/authMiddleware');

const CATEGORIES = ['base', 'sauce', 'cheese', 'veggie'];

// ── GET /api/inventory/options ───────────────────────────
// Ingredient options for the custom pizza builder, grouped by
// category (base / sauce / cheese / veggie). Out-of-stock items
// are still returned (with inStock: false) so the frontend can
// show and disable them, rather than silently omitting them.
router.get('/options', protect, async (req, res, next) => {
  try {
    const items = await Inventory.find(
      {},
      'category name price stock'
    ).sort({ name: 1 });

    const grouped = CATEGORIES.reduce((acc, category) => {
      acc[category] = [];
      return acc;
    }, {});

    for (const item of items) {
      grouped[item.category].push({
        id: item._id,
        name: item.name,
        price: item.price,
        inStock: item.stock > 0,
      });
    }

    res.json(grouped);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
