const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Food = require('../models/Food');

module.exports = async function seed() {
  if ((await Admin.countDocuments()) === 0) {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    await Admin.create({ username, password: await bcrypt.hash(password, 10) });
    console.log(`Admin account created (username: ${username})`);
  }
  if ((await Food.countDocuments()) === 0) {
    await Food.insertMany([
      { name: 'Chicken Fried Rice', description: 'Wok-fried rice with chicken & egg', price: 1200, category: 'Rice' },
      { name: 'Chicken Kottu', description: 'Chopped roti with chicken & vegetables', price: 1400, category: 'Kottu' },
      { name: 'Vegetable Noodles', description: 'Stir-fried noodles with fresh vegetables', price: 950, category: 'Noodles' },
      { name: 'Fresh Lime Juice', description: 'Chilled & refreshing', price: 350, category: 'Drinks' },
    ]);
    console.log('Sample foods added - edit them from the admin panel');
  }
};
