const express = require('express');
const router = express.Router();

const Pizza = require('../models/Pizza');
const { protect } = require('../middleware/authMiddleware');

// ── GET /api/pizzas ──────────────────────────────────────
// Dashboard listing of available pre-built pizza varieties.
router.get('/', protect, async (req, res, next) => {
  try {
    const pizzas = await Pizza.find({ isAvailable: true }).sort({ name: 1 });
    res.json({ pizzas });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
