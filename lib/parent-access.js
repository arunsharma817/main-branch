import "server-only";
import { connectDB } from "@/lib/db";
import "@/models/Class";
import { Parent } from "@/models/Parent";
import { Student } from "@/models/Student";

export async function childrenOf(userId) {
  await connectDB();
  const parent = await Parent.findOne({ user: userId }).lean();
  if (!parent) return { parent: null, children: [] };
  const children = await Student.find({ parents: parent._id, isActive: true }).sort({ name: 1 }).populate("currentClass", "name section academicYear").lean();
  return { parent, children };
}

export async function parentOwnsStudent(userId, studentId) {
  await connectDB();
  const parent = await Parent.findOne({ user: userId }).select("_id").lean();
  return Boolean(parent && (await Student.exists({ _id: studentId, parents: parent._id })));
}
