require('dotenv').config();
const mongoose = require('mongoose');

const Pizza = require('../models/Pizza');
const Inventory = require('../models/Inventory');
const User = require('../models/User');

const pizzas = [
  { name: 'Margherita', description: 'Classic tomato, mozzarella, and basil', basePrice: 199 },
  { name: 'Pepperoni Feast', description: 'Loaded with pepperoni and extra cheese', basePrice: 249 },
  { name: 'Farmhouse', description: 'Bell peppers, onions, mushrooms, and corn', basePrice: 229 },
  { name: 'Peri Peri Paneer', description: 'Spicy peri peri paneer with mixed veggies', basePrice: 259 },
  { name: 'BBQ Chicken', description: 'Smoky BBQ sauce with grilled chicken', basePrice: 279 },
];

const inventory = [
  // base (5 options — builder step 1)
  { category: 'base', name: 'Thin Crust', price: 0, stock: 100 },
  { category: 'base', name: 'Classic Hand Tossed', price: 20, stock: 100 },
  { category: 'base', name: 'Cheese Burst', price: 60, stock: 100 },
  { category: 'base', name: 'Whole Wheat', price: 30, stock: 100 },
  { category: 'base', name: 'Gluten Free', price: 80, stock: 15, lowStockThreshold: 20 },

  // sauce (5 options — builder step 2)
  { category: 'sauce', name: 'Classic Tomato', price: 0, stock: 100 },
  { category: 'sauce', name: 'BBQ', price: 15, stock: 100 },
  { category: 'sauce', name: 'Peri Peri', price: 15, stock: 100 },
  { category: 'sauce', name: 'Pesto', price: 25, stock: 80 },
  { category: 'sauce', name: 'White Garlic', price: 20, stock: 80 },

  // cheese (builder step 3)
  { category: 'cheese', name: 'Mozzarella', price: 0, stock: 100 },
  { category: 'cheese', name: 'Cheddar', price: 20, stock: 100 },
  { category: 'cheese', name: 'Vegan Cheese', price: 35, stock: 60 },
  { category: 'cheese', name: 'Extra Cheese', price: 40, stock: 100 },

  // veggie (builder step 4 — multi-select)
  { category: 'veggie', name: 'Onion', price: 10, stock: 100 },
  { category: 'veggie', name: 'Capsicum', price: 10, stock: 100 },
  { category: 'veggie', name: 'Mushroom', price: 15, stock: 100 },
  { category: 'veggie', name: 'Tomato', price: 10, stock: 100 },
  { category: 'veggie', name: 'Corn', price: 12, stock: 100 },
  { category: 'veggie', name: 'Jalapeno', price: 15, stock: 80 },
  { category: 'veggie', name: 'Olives', price: 18, stock: 80 },
  { category: 'veggie', name: 'Paneer', price: 25, stock: 60 },
];

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Seeding...');

  await Pizza.deleteMany({});
  await Inventory.deleteMany({});

  await Pizza.insertMany(pizzas);
  await Inventory.insertMany(inventory);

  console.log(`Seeded ${pizzas.length} pizzas and ${inventory.length} inventory items.`);

  // Admin accounts are never created via /api/auth/register — this seed
  // script (or a direct DB promotion) is the only way one gets made.
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await User.create({ name: 'Admin', email: adminEmail, password: adminPassword, role: 'admin' });
    console.log(`Created admin user: ${adminEmail}`);
  } else if (existingAdmin.role !== 'admin') {
    existingAdmin.role = 'admin';
    await existingAdmin.save();
    console.log(`Promoted existing user to admin: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
