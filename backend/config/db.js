const mongoose = require('mongoose');

/**
 * Establishes a connection to MongoDB using Mongoose.
 * Reads the connection URI from the MONGO_URI environment variable.
 * Terminates the process on connection failure to prevent the server
 * from running in a degraded state without a database.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;

