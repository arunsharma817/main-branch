const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);

  const users = mongoose.connection.collection("users");
  await users.createIndex({ email: 1 }, { unique: true });

  const passwordHash = await bcrypt.hash("Welcome@123", 12);
  const seed = [
    { email: "admin@school.test", name: "Asha Verma", role: "ADMIN" },
    { email: "teacher@school.test", name: "Rahul Sharma", role: "TEACHER" },
    { email: "student@school.test", name: "Priya Patel", role: "STUDENT" },
  ];
  const now = new Date();
  for (const u of seed) {
    await users.updateOne(
      { email: u.email },
      {
        $setOnInsert: {
          ...u,
          passwordHash,
          isActive: true,
          failedAttempts: 0,
          lockedUntil: null,
          createdAt: now,
          updatedAt: now,
          __v: 0,
        },
      },
      { upsert: true }
    );
  }
  const designations = mongoose.connection.collection("designations");
  await designations.createIndex({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });
  const defaults = [
    ["Principal", "ADMINISTRATIVE"], ["Vice Principal", "ADMINISTRATIVE"], ["Office Clerk", "ADMINISTRATIVE"],
    ["Accountant", "ADMINISTRATIVE"], ["Teacher", "TEACHING"], ["Head of Department", "TEACHING"],
    ["Librarian", "SUPPORT"], ["Lab Assistant", "SUPPORT"], ["Driver", "SUPPORT"], ["Peon", "SUPPORT"],
  ];
  for (const [name, category] of defaults) {
    await designations.updateOne(
      { name },
      { $setOnInsert: { name, category, description: "", isActive: true, createdAt: now, updatedAt: now, __v: 0 } },
      { upsert: true, collation: { locale: "en", strength: 2 } }
    );
  }
  console.log("Seeded. Password for all: Welcome@123");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
