"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { applyConcessions, revokeConcession } from "@/lib/fee-engine";
import { toBps, toPaise } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Concession } from "@/models/Concession";
import { FeeHead } from "@/models/FeeHead";
import { Student } from "@/models/Student";

const schema = z.object({
  studentId: z.string().min(1, "Choose a student."),
  name: z.string().trim().min(2, "Enter a name, like Sibling discount.").max(60),
  type: z.enum(["PERCENT", "FLAT"], { message: "Choose percentage or flat amount." }),
  value: z.string().trim().min(1, "Enter the discount."),
  note: z.string().trim().max(200).optional(),
});

export async function createConcession(_prev, formData) {
  const session = await requireSession(["ADMIN"]);
  await connectDB();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  if (!isValidObjectId(p.studentId)) return { error: "Choose a student." };

  const value = p.type === "PERCENT" ? toBps(p.value) : toPaise(p.value);
  if (!value) return { error: p.type === "PERCENT" ? "Percentage must be between 0.01 and 100." : "Enter a valid amount, like 500 or 500.50." };

  const student = await Student.findById(p.studentId).select("currentClass").lean();
  const cls = student && (await Class.findById(student.currentClass).select("academicYear").lean());
  if (!cls) return { error: "That student has no class, so the academic year can't be worked out." };

  const heads = formData.getAll("heads").map(String);
  if (!heads.every(isValidObjectId)) return { error: "One of the selected fee heads is not valid." };
  if (heads.length && (await FeeHead.countDocuments({ _id: { $in: heads } })) !== heads.length) return { error: "One of the selected fee heads no longer exists." };

  await Concession.create({
    student: p.studentId, academicYear: cls.academicYear, name: p.name, type: p.type, value,
    heads, note: p.note ?? "", createdBy: session.userId,
  });
  await applyConcessions(p.studentId, cls.academicYear, session.userId); // existing charges get it now

  revalidatePath("/dashboard/fees/concessions");
  redirect("/dashboard/fees/concessions");
}

export async function revokeConcessionAction(id, _prev, _fd) {
  const session = await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Concession not found." };
  const r = await revokeConcession(id, session.userId);
  revalidatePath("/dashboard/fees/concessions");
  return r;
}
