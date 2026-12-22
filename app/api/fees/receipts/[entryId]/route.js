import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { parentOwnsStudent } from "@/lib/parent-access";
import { loadReceipt } from "@/lib/receipts";
import { renderReceiptPdf } from "@/lib/receipt-pdf";
import { readSession } from "@/lib/session";
import { Student } from "@/models/Student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const session = await readSession();
  if (!session) return new Response("Please sign in.", { status: 401 });

  const { entryId } = await params;
  if (!isValidObjectId(entryId)) return new Response("Not found.", { status: 404 });

  const data = await loadReceipt(entryId);
  if (!data) return new Response("Not found.", { status: 404 });

  // Admins can open any receipt. A parent or student can only open their own family's.
  let allowed = session.role === "ADMIN";
  if (!allowed && session.role === "PARENT") allowed = await parentOwnsStudent(session.userId, data.studentId);
  if (!allowed && session.role === "STUDENT") {
    await connectDB();
    allowed = Boolean(await Student.exists({ _id: data.studentId, user: session.userId }));
  }
  if (!allowed) return new Response("Not found.", { status: 404 }); // don't reveal that it exists

  const bytes = await renderReceiptPdf(data);
  const name = `receipt-${data.receiptNo.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`;
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
