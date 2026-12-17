"use server";

import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { parseCSV } from "@/lib/csv";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Parent } from "@/models/Parent";
import { BLOOD_GROUPS, Student } from "@/models/Student";

const MAX_ROWS = 1000;
const MAX_SHOWN_ERRORS = 50;
const REQUIRED = ["admissionNo", "name", "gender", "dateOfBirth", "class", "academicYear"];
const GENDER = { male: "MALE", m: "MALE", female: "FEMALE", f: "FEMALE", other: "OTHER", o: "OTHER" };
const RELATION = { father: "FATHER", mother: "MOTHER", guardian: "GUARDIAN" };
const PHONE = /^\+?[0-9 ]{7,15}$/;

const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, "");

/** Accepts 2015-04-12 or 12/04/2015 or 12-04-2015. Returns a UTC date or null. */
function parseDate(value) {
  const v = String(value ?? "").trim();
  let parts = null;
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) parts = [iso[1], iso[2], iso[3]];
  else {
    const dmy = v.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (dmy) parts = [dmy[3], dmy[2], dmy[1]];
  }
  if (!parts) return null;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const real = dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  return real ? dt : null;
}

/**
 * csvText: file contents. commit=false checks the file only; commit=true saves it.
 * All-or-nothing: if any row has a problem, nothing is saved.
 */
export async function importStudents(csvText, commit) {
  await requireSession(["ADMIN"]);
  if (typeof csvText !== "string" || !csvText.trim()) return { error: "The file is empty." };

  const rows = parseCSV(csvText).filter((r) => r.some((c) => c.trim() !== ""));
  if (rows.length < 2) return { error: "Add at least one student row below the header row." };
  if (rows.length - 1 > MAX_ROWS) return { error: `Upload at most ${MAX_ROWS} students at a time.` };

  const headers = rows[0].map(norm);
  const missing = REQUIRED.filter((h) => !headers.includes(norm(h)));
  if (missing.length) {
    return { error: `Missing column: ${missing.join(", ")}. Download the template to see the expected columns.` };
  }
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  const get = (row, key) => String(row[idx[norm(key)]] ?? "").trim();
  const dataRows = rows.slice(1);

  await connectDB();

  // Load what we need to check against, in a few queries
  const classDocs = await Class.find().lean();
  const classMap = new Map(classDocs.map((c) => [`${c.name}|${c.section}|${c.academicYear}`.toLowerCase(), c]));

  const admissionNos = dataRows.map((r) => get(r, "admissionNo").toUpperCase()).filter(Boolean);
  const existingNos = new Set(
    (await Student.find({ admissionNo: { $in: admissionNos } }).select("admissionNo").lean()).map((s) => s.admissionNo)
  );

  const phones = dataRows.flatMap((r) => [get(r, "parent1Phone"), get(r, "parent2Phone")]).filter(Boolean);
  const parentIdByKey = new Map(
    (await Parent.find({ phone: { $in: phones } }).select("name phone").lean()).map((p) => [
      `${p.phone}|${p.name.toLowerCase()}`,
      p._id,
    ])
  );
  const newParents = new Map(); // key -> parent doc to create
  const linkedExisting = new Set();

  const used = new Map(
    (
      await Student.aggregate([
        { $match: { isActive: true, currentClass: { $in: classDocs.map((c) => c._id) } } },
        { $group: { _id: "$currentClass", n: { $sum: 1 } } },
      ])
    ).map((r) => [String(r._id), r.n])
  );

  const errors = [];
  const docs = [];
  const seenNos = new Set();
  const today = new Date();

  dataRows.forEach((row, i) => {
    const rowNo = i + 2; // spreadsheet row number (header is row 1)
    const problems = [];

    const admissionNo = get(row, "admissionNo").toUpperCase();
    const name = get(row, "name");
    if (!admissionNo) problems.push("Admission number is missing.");
    else if (admissionNo.length > 20) problems.push("Admission number is longer than 20 characters.");
    else if (seenNos.has(admissionNo)) problems.push(`Admission number ${admissionNo} appears twice in this file.`);
    else if (existingNos.has(admissionNo)) problems.push(`Admission number ${admissionNo} already exists.`);
    seenNos.add(admissionNo);

    if (name.length < 2 || name.length > 80) problems.push("Name must be 2 to 80 characters.");

    const gender = GENDER[get(row, "gender").toLowerCase()];
    if (!gender) problems.push("Gender must be Male, Female or Other.");

    const dob = parseDate(get(row, "dateOfBirth"));
    if (!dob || dob > today) problems.push("Date of birth must be a past date like 2015-04-12 or 12/04/2015.");

    const admissionText = get(row, "admissionDate");
    const admissionDate = admissionText ? parseDate(admissionText) : new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    if (!admissionDate) problems.push("Admission date must look like 2026-04-01 or 01/04/2026.");

    // Class like "5-A" plus academic year
    let cls = null;
    const classText = get(row, "class");
    const dash = classText.lastIndexOf("-");
    if (dash < 1) problems.push("Write the class like 5-A.");
    else {
      const key = `${classText.slice(0, dash).trim()}|${classText.slice(dash + 1).trim()}|${get(row, "academicYear")}`.toLowerCase();
      cls = classMap.get(key) ?? null;
      if (!cls) problems.push(`Class ${classText} for ${get(row, "academicYear")} does not exist. Add it under Classes first.`);
    }

    const bloodGroup = get(row, "bloodGroup").toUpperCase();
    if (bloodGroup && !BLOOD_GROUPS.includes(bloodGroup)) problems.push(`Blood group must be one of ${BLOOD_GROUPS.join(", ")}.`);

    const email = get(row, "email").toLowerCase();
    if (email && !z.string().email().safeParse(email).success) problems.push("Email is not valid.");

    // Up to two parents. Same name + phone reuses one parent record, so siblings share it.
    const parentIds = [];
    for (const n of [1, 2]) {
      const pName = get(row, `parent${n}Name`);
      const pPhone = get(row, `parent${n}Phone`);
      const pRelationText = get(row, `parent${n}Relation`);
      if (!pName && !pPhone && !pRelationText) continue;

      const pRelation = RELATION[pRelationText.toLowerCase()];
      if (!pName || !pPhone || !pRelation) {
        problems.push(`Parent ${n} needs a name, a phone and a relation (Father, Mother or Guardian).`);
        continue;
      }
      if (!PHONE.test(pPhone)) {
        problems.push(`Parent ${n} phone is not valid.`);
        continue;
      }
      const key = `${pPhone}|${pName.toLowerCase()}`;
      let id = parentIdByKey.get(key);
      if (id) linkedExisting.add(String(id));
      else {
        id = new Types.ObjectId();
        parentIdByKey.set(key, id);
        newParents.set(key, { _id: id, name: pName, relation: pRelation, phone: pPhone, email: "", isActive: true });
      }
      if (!parentIds.some((p) => String(p) === String(id))) parentIds.push(id);
    }

    if (cls) {
      const cid = String(cls._id);
      const count = used.get(cid) ?? 0;
      if (count >= cls.capacity) problems.push(`Class ${cls.name}-${cls.section} would go over its capacity of ${cls.capacity}.`);
      used.set(cid, count + 1);
    }

    if (problems.length) {
      errors.push({ row: rowNo, message: problems.join(" ") });
      return;
    }

    docs.push({
      _id: new Types.ObjectId(),
      admissionNo,
      name,
      gender,
      dateOfBirth: dob,
      admissionDate,
      currentClass: cls._id,
      rollNo: get(row, "rollNo").slice(0, 10),
      bloodGroup,
      email,
      address: get(row, "address").slice(0, 200),
      parents: parentIds,
      user: null,
      isActive: true,
    });
  });

  const summary = {
    total: dataRows.length,
    valid: docs.length,
    newParents: newParents.size,
    linkedParents: linkedExisting.size,
  };

  if (errors.length) {
    return { summary, errors: errors.slice(0, MAX_SHOWN_ERRORS), errorCount: errors.length, ok: false };
  }
  if (!commit) return { summary, errors: [], errorCount: 0, ok: true };

  const parentDocs = [...newParents.values()];
  try {
    if (parentDocs.length) await Parent.insertMany(parentDocs);
    await Student.insertMany(docs);
  } catch (e) {
    console.error("Student import failed", e);
    await Student.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
    await Parent.deleteMany({ _id: { $in: parentDocs.map((p) => p._id) } });
    return { error: "The import failed and nothing was saved. Check the file and try again." };
  }

  revalidatePath("/dashboard/students");
  revalidatePath("/dashboard/parents");
  revalidatePath("/dashboard/classes");
  return { summary, errors: [], errorCount: 0, ok: true, imported: docs.length };
}
