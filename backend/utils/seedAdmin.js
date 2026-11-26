const User = require('../models/User');

/**
 * Ensures the single Master Admin account exists and is synchronized
 * with the exact required credentials on server startup.
 */
const seedAdmin = async () => {
  try {
    const masterAdminData = {
      name: 'yashwanth poojari',
      phone: '9980887370',
      password: 'Yash143.',
      role: 'admin',
      status: 'active',
      location: {
        type: 'Point',
        coordinates: [77.5946, 12.9716], // Bengaluru coordinates
      },
    };

    // Find any existing admin user
    let admin = await User.findOne({ role: 'admin' });

    // If no admin by role, check by phone
    if (!admin) {
      admin = await User.findOne({ phone: masterAdminData.phone });
    }

    if (!admin) {
      // Create fresh Master Admin
      await User.create(masterAdminData);
      console.log('👑 Master Admin created successfully: yashwanth poojari (9980887370)');
    } else {
      // Ensure master credentials and active status
      admin.name = masterAdminData.name;
      admin.phone = masterAdminData.phone;
      admin.role = 'admin';
      admin.status = 'active';
      admin.password = masterAdminData.password;
      if (!admin.location || !admin.location.coordinates) {
        admin.location = masterAdminData.location;
      }

      // .save() executes the pre('save') hook to hash the password properly
      await admin.save();
      console.log('👑 Master Admin verified & synchronized: yashwanth poojari (9980887370)');
    }
  } catch (error) {
    console.error('❌ Failed to seed master admin:', error.message);
  }
};

module.exports = seedAdmin;
