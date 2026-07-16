const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  pizza: {
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
    },
    sauce: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
    },
    cheese: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
    },
    veggies: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
    }],
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['Order Received', 'In Kitchen', 'Sent to Delivery'],
    default: 'Order Received',
  },
  payment: {
    razorpayOrderId: String,
    razorpayPaymentId: String,
    isPaid: { type: Boolean, default: false },
  },
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
