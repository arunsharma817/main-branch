"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { User } from "@/models/User";

export type ClassFormState = { error?: string };

const schema = z.object({
  name: z.string().trim().min(1, "Enter a class name.").max(20),
  section: z.string().trim().min(1, "Enter a section.").max(5),
  academicYear: z.string().trim().regex(/^\d{4}-\d{2}$/, "Use the format 2026-27."),
  classTeacher: z.string().optional(),
  room: z.string().trim().max(30).optional(),
  capacity: z.coerce.number().int("Capacity must be a whole number.").min(1).max(200),
});

async function parse(formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;

  const { classTeacher, ...rest } = parsed.data;
  let teacherId: string | null = null;
  if (classTeacher) {
    const valid =
      isValidObjectId(classTeacher) &&
      (await User.exists({ _id: classTeacher, role: "TEACHER", isActive: true }));
    if (!valid) return { error: "Choose a valid teacher." } as const;
    teacherId = classTeacher;
  }
  return { data: { ...rest, section: rest.section.toUpperCase(), classTeacher: teacherId } } as const;
}

function saveError(e: unknown): ClassFormState {
  if ((e as { code?: number }).code === 11000) {
    return { error: "This class and section already exists for that academic year." };
  }
  throw e;
}

export async function createClass(_prev: ClassFormState, formData: FormData): Promise<ClassFormState> {
  await requireSession(["ADMIN"]);
  await connectDB();
  const result = await parse(formData);
  if ("error" in result) return { error: result.error };

  try {
    await Class.create(result.data);
  } catch (e) {
    return saveError(e);
  }
  revalidatePath("/dashboard/classes");
  redirect("/dashboard/classes");
}

export async function updateClass(
  id: string,
  _prev: ClassFormState,
  formData: FormData
): Promise<ClassFormState> {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Class not found." };
  const result = await parse(formData);
  if ("error" in result) return { error: result.error };

  try {
    const updated = await Class.findByIdAndUpdate(id, result.data);
    if (!updated) return { error: "Class not found." };
  } catch (e) {
    return saveError(e);
  }
  revalidatePath("/dashboard/classes");
  redirect("/dashboard/classes");
}

export async function deleteClass(id: string) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return;
  // TODO: once the Student module exists, block deletion when students are enrolled.
  await Class.findByIdAndDelete(id);
  revalidatePath("/dashboard/classes");
}
