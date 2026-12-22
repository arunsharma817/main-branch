import { formatDate } from "@/lib/attendance-rules";
import { toCSV } from "@/lib/csv";
import { getDefaulters, parseFilters } from "@/lib/defaulters";
import { paiseToInput } from "@/lib/money";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export async function GET(request) {
  const session = await readSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (session.role !== "ADMIN") return new Response("Not allowed.", { status: 403 });

  const filters = await parseFilters(Object.fromEntries(new URL(request.url).searchParams));
  const { rows, year, today } = await getDefaulters(filters);

  const header = [
    "Admission no", "Student", "Class", "Parent 1", "Phone 1", "Parent 2", "Phone 2",
    "Overdue (Rs)", "Overdue instalments", "Oldest due date", "Days overdue",
    "1-30 days (Rs)", "31-60 days (Rs)", "61-90 days (Rs)", "Over 90 days (Rs)", "Last payment",
  ];
  const body = rows.map((r) => [
    r.admissionNo, r.name, r.className,
    r.parents[0]?.name ?? "", r.parents[0]?.phone ?? "", r.parents[1]?.name ?? "", r.parents[1]?.phone ?? "",
    paiseToInput(r.overdue), r.installments, day(r.oldestDue), r.maxDays,
    paiseToInput(r.buckets.d1_30), paiseToInput(r.buckets.d31_60), paiseToInput(r.buckets.d61_90), paiseToInput(r.buckets.d90plus),
    day(r.lastPayment),
  ]);

  // The BOM makes Excel read names with accents and other scripts correctly
  const csv = `\uFEFF${toCSV([header, ...body])}`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="defaulters-${year ?? "all"}-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
