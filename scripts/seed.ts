import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "../models/User";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);

  const passwordHash = await bcrypt.hash("Welcome@123", 12);
  const users = [
    { email: "admin@school.test", name: "Asha Verma", role: "ADMIN" },
    { email: "teacher@school.test", name: "Rahul Sharma", role: "TEACHER" },
    { email: "student@school.test", name: "Priya Patel", role: "STUDENT" },
  ];
  for (const u of users) {
    await User.updateOne({ email: u.email }, { $setOnInsert: { ...u, passwordHash } }, { upsert: true });
  }
  console.log("Seeded. Password for all: Welcome@123");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
