const dotenv = require("dotenv");
const bcrypt = require("bcrypt");
const { connectDb } = require("../db");
const User = require("../models/User");

dotenv.config();

const seedAdmin = async () => {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env");
    process.exit(1);
  }

  await connectDb();

  const existing = await User.findOne({ email: adminEmail.toLowerCase().trim() });
  if (existing) {
    console.log("Admin user already exists");
    process.exit(0);
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  // Admin user only has authentication fields (email, password, role)
  // No profile needed for admin - it's a system-level administrator
  await User.create({
    email: adminEmail.toLowerCase().trim(),
    password: hashedPassword,
    role: "admin",
  });

  console.log("Admin user created successfully");
  process.exit(0);
};

seedAdmin().catch((error) => {
  console.error("Failed to seed admin:", error.message);
  process.exit(1);
});
