const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const Inventory = require('../models/Inventory');
const Order = require('../models/Order');
const razorpay = require('../utils/razorpay');
const { protect } = require('../middleware/authMiddleware');

const REQUIRED_CATEGORIES = ['base', 'sauce', 'cheese'];
const POPULATE_PATH = 'pizza.base pizza.sauce pizza.cheese pizza.veggies';
const POPULATE_FIELDS = 'name category price';

// Validates a builder selection against Inventory, checks stock, and
// computes the total price. Throws an Error with .statusCode set on
// any invalid input so route handlers can just catch -> next(error).
async function resolveSelection({ base, sauce, cheese, veggies }) {
  if (!base || !sauce || !cheese) {
    const err = new Error('base, sauce and cheese are required');
    err.statusCode = 400;
    throw err;
  }

  const veggieIds = Array.isArray(veggies) ? veggies : [];
  const allIds = [base, sauce, cheese, ...veggieIds];

  const items = await Inventory.find({ _id: { $in: allIds } });
  const byId = new Map(items.map((item) => [item._id.toString(), item]));

  const selected = { base, sauce, cheese };
  const resolved = {};

  for (const category of REQUIRED_CATEGORIES) {
    const item = byId.get(String(selected[category]));
    if (!item || item.category !== category) {
      const err = new Error(`Invalid selection for ${category}`);
      err.statusCode = 400;
      throw err;
    }
    if (item.stock <= 0) {
      const err = new Error(`${item.name} is currently out of stock`);
      err.statusCode = 400;
      throw err;
    }
    resolved[category] = item;
  }

  const veggieItems = [];
  for (const id of veggieIds) {
    const item = byId.get(String(id));
    if (!item || item.category !== 'veggie') {
      const err = new Error('Invalid veggie selection');
      err.statusCode = 400;
      throw err;
    }
    if (item.stock <= 0) {
      const err = new Error(`${item.name} is currently out of stock`);
      err.statusCode = 400;
      throw err;
    }
    veggieItems.push(item);
  }

  const totalPrice = [resolved.base, resolved.sauce, resolved.cheese, ...veggieItems]
    .reduce((sum, item) => sum + item.price, 0);

  return {
    totalPrice,
    ids: {
      base: resolved.base._id,
      sauce: resolved.sauce._id,
      cheese: resolved.cheese._id,
      veggies: veggieItems.map((v) => v._id),
    },
    summary: {
      base: resolved.base.name,
      sauce: resolved.sauce.name,
      cheese: resolved.cheese.name,
      veggies: veggieItems.map((v) => v.name),
    },
  };
}

// ── POST /api/orders/checkout ────────────────────────────
// Validates the builder selection, creates a pending Order, and
// opens a matching Razorpay order (test mode) for the frontend
// checkout widget.
router.post('/checkout', protect, async (req, res, next) => {
  try {
    const { totalPrice, ids, summary } = await resolveSelection(req.body);

    let razorpayOrder;
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(totalPrice * 100), // paise
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
      });
    } catch (rzpError) {
      const err = new Error(
        rzpError?.error?.description || rzpError?.message || 'Payment gateway error'
      );
      err.statusCode = 502;
      throw err;
    }

    const order = await Order.create({
      user: req.user._id,
      pizza: ids,
      totalPrice,
      payment: { razorpayOrderId: razorpayOrder.id },
    });

    res.status(201).json({
      orderId: order._id,
      summary,
      totalPrice,
      razorpay: {
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/orders/verify-payment ──────────────────────
// Verifies the Razorpay signature, marks the order paid, and
// decrements stock (1 unit per selected ingredient).
router.post('/verify-payment', protect, async (req, res, next) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing payment verification fields' });
    }

    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    if (order.payment.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ message: 'Order/payment mismatch' });
    }
    if (order.payment.isPaid) {
      return res.status(409).json({ message: 'Order already paid' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    order.payment.razorpayPaymentId = razorpay_payment_id;
    order.payment.isPaid = true;
    await order.save();

    const usedIds = [order.pizza.base, order.pizza.sauce, order.pizza.cheese, ...order.pizza.veggies];
    await Inventory.updateMany({ _id: { $in: usedIds } }, { $inc: { stock: -1 } });

    const populated = await order.populate(POPULATE_PATH, POPULATE_FIELDS);
    res.json({ message: 'Payment verified', order: populated });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/orders/my ────────────────────────────────────
router.get('/my', protect, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate(POPULATE_PATH, POPULATE_FIELDS);
    res.json({ orders });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/orders/:id ────────────────────────────────────
// Used by the user dashboard to poll for real-time status updates
// (Order Received -> In Kitchen -> Sent to Delivery).
router.get('/:id', protect, async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id })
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
