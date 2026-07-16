const cron = require('node-cron');

const Inventory = require('../models/Inventory');
const sendEmail = require('../utils/sendEmail');

const CATEGORY_LABELS = {
  base: 'Pizza Base',
  sauce: 'Sauce',
  cheese: 'Cheese',
  veggie: 'Vegetable',
};

// Finds every inventory item below its own configurable threshold and,
// if any exist, emails the admin a single summary (not one email per item).
async function checkLowStock() {
  const lowStockItems = await Inventory.find({
    $expr: { $lt: ['$stock', '$lowStockThreshold'] },
  });

  if (lowStockItems.length === 0) {
    console.log('[stock-alert] all inventory levels healthy');
    return { alerted: false, items: [] };
  }

  const rows = lowStockItems
    .map(
      (item) =>
        `<tr><td>${CATEGORY_LABELS[item.category] || item.category}</td>` +
        `<td>${item.name}</td><td>${item.stock}</td><td>${item.lowStockThreshold}</td></tr>`
    )
    .join('');

  await sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: `Low stock alert: ${lowStockItems.length} item(s) need restocking`,
    html: `<h2>Low Stock Alert</h2>
           <table border="1" cellpadding="6" cellspacing="0">
             <tr><th>Category</th><th>Item</th><th>Current Stock</th><th>Threshold</th></tr>
             ${rows}
           </table>`,
  });

  console.log(`[stock-alert] emailed admin about ${lowStockItems.length} low-stock item(s)`);
  return { alerted: true, items: lowStockItems };
}

// Every 30 minutes by default; override with STOCK_CHECK_CRON in .env.
const schedule = process.env.STOCK_CHECK_CRON || '*/30 * * * *';

cron.schedule(schedule, () => {
  checkLowStock().catch((err) => console.error('[stock-alert] check failed:', err.message));
});

module.exports = { checkLowStock };
