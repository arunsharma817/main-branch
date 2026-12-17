"use server";

import bcrypt from "bcryptjs";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Parent, RELATIONS } from "@/models/Parent";
import { Student } from "@/models/Student";
import { User } from "@/models/User";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the parent's name.").max(80),
  relation: z.enum(Object.keys(RELATIONS), { message: "Choose a relation." }),
  phone: z.string().trim().regex(/^\+?[0-9 ]{7,15}$/, "Enter a valid phone number."),
  email: z.string().trim().toLowerCase().email("Enter a valid email.").or(z.literal("")).optional(),
  occupation: z.string().trim().max(60).optional(),
  address: z.string().trim().max(200).optional(),
});

function parse(formData, { hasLogin }) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const data = {
    ...parsed.data,
    email: parsed.data.email ?? "",
    isActive: formData.get("isActive") === "on",
  };
  const password = String(formData.get("password") ?? "");
  const wantsNewLogin = !hasLogin && formData.get("createLogin") === "on";

  if ((hasLogin || wantsNewLogin) && !data.email) {
    return { error: "Enter an email. It is the parent's login email." };
  }
  if (wantsNewLogin && !password) return { error: "Set a temporary password for the new login." };
  if (password && password.length < 8) return { error: "Password must be at least 8 characters." };

  return { data, password, wantsNewLogin };
}

function loginEmailTaken(e) {
  if (e?.code === 11000) return { error: "A login with this email already exists." };
  throw e;
}

export async function createParent(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const result = parse(formData, { hasLogin: false });
  if (result.error) return { error: result.error };
  const { data, password, wantsNewLogin } = result;

  let user = null;
  if (wantsNewLogin) {
    try {
      user = await User.create({
        email: data.email,
        name: data.name,
        passwordHash: await bcrypt.hash(password, 12),
        role: "PARENT",
        isActive: data.isActive,
      });
    } catch (e) {
      return loginEmailTaken(e);
    }
  }

  try {
    await Parent.create({ ...data, user: user?._id ?? null });
  } catch (e) {
    if (user) await User.deleteOne({ _id: user._id }); // don't leave an orphan login
    throw e;
  }

  revalidatePath("/dashboard/parents");
  redirect("/dashboard/parents");
}

export async function updateParent(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Parent not found." };

  const parent = await Parent.findById(id);
  if (!parent) return { error: "Parent not found." };

  const result = parse(formData, { hasLogin: Boolean(parent.user) });
  if (result.error) return { error: result.error };
  const { data, password, wantsNewLogin } = result;

  if (parent.user) {
    // Keep the login in step with the profile (name, email, active flag)
    const set = { name: data.name, email: data.email, isActive: data.isActive };
    if (password) {
      set.passwordHash = await bcrypt.hash(password, 12);
      set.failedAttempts = 0;
      set.lockedUntil = null;
    }
    try {
      await User.updateOne({ _id: parent.user }, set);
    } catch (e) {
      return loginEmailTaken(e);
    }
  } else if (wantsNewLogin) {
    try {
      const user = await User.create({
        email: data.email,
        name: data.name,
        passwordHash: await bcrypt.hash(password, 12),
        role: "PARENT",
        isActive: data.isActive,
      });
      parent.user = user._id;
    } catch (e) {
      return loginEmailTaken(e);
    }
  }

  Object.assign(parent, data);
  await parent.save();

  revalidatePath("/dashboard/parents");
  redirect("/dashboard/parents");
}

export async function deleteParent(id, _prev, _formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return {};

  const kids = await Student.countDocuments({ parents: id });
  if (kids > 0) {
    const who = kids === 1 ? "1 child is" : `${kids} children are`;
    return { error: `${who} linked to this parent. Unlink them from the student first.` };
  }
  const parent = await Parent.findByIdAndDelete(id);
  if (parent?.user) await User.deleteOne({ _id: parent.user });
  revalidatePath("/dashboard/parents");
  return {};
}
