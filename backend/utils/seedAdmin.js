const User = require('../models/User');

/**
 * Ensures the single Master Admin account exists and is synchronized
 * with the configured credentials on server startup while keeping
 * its public display identity strictly anonymous as "Admin".
 */
const seedAdmin = async () => {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD || 'Yash143.';
    const adminPhone = process.env.ADMIN_PHONE || '9980887370';
    const adminLoginAlias = (process.env.ADMIN_LOGIN_NAME || 'yashwanth poojari')
      .trim()
      .toLowerCase();

    const masterAdminData = {
      name: 'Admin',
      adminLoginAlias,
      phone: adminPhone,
      password: adminPassword,
      role: 'admin',
      status: 'active',
      location: {
        type: 'Point',
        coordinates: [77.5946, 12.9716], // Bengaluru coordinates
      },
    };

    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = await User.findOne({ phone: masterAdminData.phone });
    }

    if (!admin) {
      await User.create(masterAdminData);
      console.log('👑 Master Admin created successfully (Admin)');
    } else {
      admin.name = 'Admin';
      admin.adminLoginAlias = adminLoginAlias;
      admin.phone = masterAdminData.phone;
      admin.role = 'admin';
      admin.status = 'active';
      admin.avatarUrl = '';
      admin.password = masterAdminData.password;
      if (!admin.location || !admin.location.coordinates) {
        admin.location = masterAdminData.location;
      }

      await admin.save();
      console.log('👑 Master Admin verified & synchronized (Admin)');
    }
  } catch (error) {
    console.error('❌ Failed to seed master admin:', error.message);
  }
};

module.exports = seedAdmin;
