const dotenv = require("dotenv");
const bcrypt = require("bcrypt");
const { connectDb } = require("../db");
const User = require("../models/User");

dotenv.config();

const seedAdmin = async () => {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminFirstName = process.env.ADMIN_FIRST_NAME || "System";
  const adminLastName = process.env.ADMIN_LAST_NAME || "Admin";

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

  await User.create({
    firstName: adminFirstName,
    lastName: adminLastName,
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
