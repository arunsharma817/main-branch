"use server";

import bcrypt from "bcryptjs";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Parent } from "@/models/Parent";
import { BLOOD_GROUPS, GENDERS, Student } from "@/models/Student";
import { User } from "@/models/User";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PARENTS = 4;

const schema = z.object({
  admissionNo: z.string().trim().min(1, "Enter an admission number.").max(20),
  name: z.string().trim().min(2, "Enter the student's name.").max(80),
  gender: z.enum(Object.keys(GENDERS), { message: "Choose a gender." }),
  dateOfBirth: z.string().regex(DATE, "Enter the date of birth."),
  admissionDate: z.string().regex(DATE, "Enter the admission date."),
  classId: z.string().min(1, "Choose a class."),
  rollNo: z.string().trim().max(10).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).or(z.literal("")).optional(),
  email: z.string().trim().toLowerCase().email("Enter a valid email.").or(z.literal("")).optional(),
  address: z.string().trim().max(200).optional(),
});

function parse(formData, { hasLogin }) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;

  const dob = new Date(`${p.dateOfBirth}T00:00:00Z`);
  const admissionDate = new Date(`${p.admissionDate}T00:00:00Z`);
  if (isNaN(dob) || dob > new Date()) return { error: "Enter a valid date of birth." };
  if (isNaN(admissionDate)) return { error: "Enter a valid admission date." };
  if (!isValidObjectId(p.classId)) return { error: "Choose a class." };

  const parentIds = [...new Set(formData.getAll("parentIds").map(String))];
  if (parentIds.length > MAX_PARENTS) return { error: `Link at most ${MAX_PARENTS} parents or guardians.` };
  if (!parentIds.every(isValidObjectId)) return { error: "One of the selected parents is not valid." };

  const data = {
    admissionNo: p.admissionNo.toUpperCase(),
    name: p.name,
    gender: p.gender,
    dateOfBirth: dob,
    admissionDate,
    currentClass: p.classId,
    rollNo: p.rollNo ?? "",
    bloodGroup: p.bloodGroup ?? "",
    email: p.email ?? "",
    address: p.address ?? "",
    parents: parentIds,
    isActive: formData.get("isActive") === "on",
  };

  const password = String(formData.get("password") ?? "");
  const wantsNewLogin = !hasLogin && formData.get("createLogin") === "on";
  if ((hasLogin || wantsNewLogin) && !data.email) {
    return { error: "Enter an email. It is the student's login email." };
  }
  if (wantsNewLogin && !password) return { error: "Set a temporary password for the new login." };
  if (password && password.length < 8) return { error: "Password must be at least 8 characters." };

  return { data, password, wantsNewLogin };
}

/** Checks the class and parents exist. Returns an error message or null. */
async function checkReferences(data) {
  const cls = await Class.exists({ _id: data.currentClass });
  if (!cls) return "Choose a class.";
  if (data.parents.length) {
    const found = await Parent.countDocuments({ _id: { $in: data.parents } });
    if (found !== data.parents.length) return "One of the selected parents no longer exists.";
  }
  return null;
}

async function classHasRoom(classId, excludeStudentId) {
  const cls = await Class.findById(classId).lean();
  const filter = { currentClass: classId, isActive: true };
  if (excludeStudentId) filter._id = { $ne: excludeStudentId };
  return (await Student.countDocuments(filter)) < cls.capacity;
}

const FULL = { error: "This class is full. Raise its capacity or choose another class." };

function loginEmailTaken(e) {
  if (e?.code === 11000) return { error: "A login with this email already exists." };
  throw e;
}

function studentSaveError(e) {
  if (e?.code === 11000) return { error: "A student with this admission number already exists." };
  throw e;
}

function newLoginUser(data, password) {
  return bcrypt.hash(password, 12).then((passwordHash) =>
    User.create({ email: data.email, name: data.name, passwordHash, role: "STUDENT", isActive: data.isActive })
  );
}

export async function createStudent(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const result = parse(formData, { hasLogin: false });
  if (result.error) return { error: result.error };
  const { data, password, wantsNewLogin } = result;

  const refError = await checkReferences(data);
  if (refError) return { error: refError };
  if (data.isActive && !(await classHasRoom(data.currentClass))) return FULL;

  let user = null;
  if (wantsNewLogin) {
    try {
      user = await newLoginUser(data, password);
    } catch (e) {
      return loginEmailTaken(e);
    }
  }

  try {
    await Student.create({ ...data, user: user?._id ?? null });
  } catch (e) {
    if (user) await User.deleteOne({ _id: user._id }); // don't leave an orphan login
    return studentSaveError(e);
  }

  revalidatePath("/dashboard/students");
  redirect("/dashboard/students");
}

export async function updateStudent(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Student not found." };

  const student = await Student.findById(id);
  if (!student) return { error: "Student not found." };

  const result = parse(formData, { hasLogin: Boolean(student.user) });
  if (result.error) return { error: result.error };
  const { data, password, wantsNewLogin } = result;

  const refError = await checkReferences(data);
  if (refError) return { error: refError };

  const needsRoomCheck =
    data.isActive && (!student.isActive || String(student.currentClass) !== String(data.currentClass));
  if (needsRoomCheck && !(await classHasRoom(data.currentClass, student._id))) return FULL;

  if (student.user) {
    const set = { name: data.name, email: data.email, isActive: data.isActive };
    if (password) {
      set.passwordHash = await bcrypt.hash(password, 12);
      set.failedAttempts = 0;
      set.lockedUntil = null;
    }
    try {
      await User.updateOne({ _id: student.user }, set);
    } catch (e) {
      return loginEmailTaken(e);
    }
  } else if (wantsNewLogin) {
    try {
      student.user = (await newLoginUser(data, password))._id;
    } catch (e) {
      return loginEmailTaken(e);
    }
  }

  Object.assign(student, data);
  try {
    await student.save();
  } catch (e) {
    return studentSaveError(e);
  }

  revalidatePath("/dashboard/students");
  redirect("/dashboard/students");
}

export async function deleteStudent(id, _prev, _formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return {};
  // Later modules (attendance, fees) should block this or switch to marking the student inactive.
  const student = await Student.findByIdAndDelete(id);
  if (student?.user) await User.deleteOne({ _id: student.user });
  revalidatePath("/dashboard/students");
  return {};
}
