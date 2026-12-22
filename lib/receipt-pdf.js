import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { amountInWords, formatRs } from "@/lib/money";

const A4 = [595.28, 841.89];
const INK = rgb(0.11, 0.14, 0.2);
const BLUE = rgb(0.12, 0.23, 0.37);
const GREY = rgb(0.36, 0.4, 0.45);
const LINE = rgb(0.72, 0.75, 0.8);

// Standard PDF fonts only cover Western characters. Anything else is shown as "?".
function clean(text, font) {
  const ok = new Set(font.getCharacterSet());
  return [...String(text ?? "").replace(/\s+/g, " ")].map((ch) => (ok.has(ch.codePointAt(0)) ? ch : "?")).join("");
}

function fit(text, font, size, maxWidth) {
  let t = clean(text, font);
  if (font.widthOfTextAtSize(t, size) <= maxWidth) return t;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > maxWidth) t = t.slice(0, -1);
  return `${t}...`;
}

function wrap(text, font, size, maxWidth, maxLines) {
  const words = clean(text, font).split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function drawCopy(page, f, d, top, label) {
  const x = 30, w = A4[0] - 60, h = 380, inner = x + 14, right = x + w - 14;
  const text = (t, px, py, o = {}) => {
    const font = o.bold ? f.bold : f.font;
    const size = o.size ?? 9.5;
    let s = o.maxWidth ? fit(t, font, size, o.maxWidth) : clean(t, font);
    let tx = px;
    if (o.align === "right") tx = px - font.widthOfTextAtSize(s, size);
    if (o.align === "center") tx = px - font.widthOfTextAtSize(s, size) / 2;
    page.drawText(s, { x: tx, y: py, size, font, color: o.color ?? INK });
  };

  page.drawRectangle({ x, y: top - h, width: w, height: h, borderColor: LINE, borderWidth: 0.8 });

  // Header
  text(d.schoolName, x + w / 2, top - 26, { bold: true, size: 15, align: "center", color: BLUE, maxWidth: w - 40 });
  if (d.schoolAddress) text(d.schoolAddress, x + w / 2, top - 40, { size: 8.5, align: "center", color: GREY, maxWidth: w - 40 });
  if (d.schoolPhone) text(`Phone: ${d.schoolPhone}`, x + w / 2, top - 51, { size: 8.5, align: "center", color: GREY });
  text("FEE RECEIPT", inner, top - 72, { bold: true, size: 11 });
  text(label, right, top - 72, { size: 8.5, align: "right", color: GREY });
  page.drawLine({ start: { x, y: top - 79 }, end: { x: x + w, y: top - 79 }, thickness: 0.6, color: LINE });

  // Details, two columns
  const col2 = x + w / 2 + 6;
  const pairs = [
    [["Receipt no.", d.receiptNo], ["Date", d.date]],
    [["Student", d.student.name], ["Admission no.", d.student.admissionNo]],
    [["Class", d.student.className], ["Academic year", d.student.academicYear]],
    [["Parent / guardian", d.parentName || "-"], ["Paid by", d.paymentMode + (d.reference ? ` (${d.reference})` : "")]],
  ];
  let y = top - 97;
  for (const [a, b] of pairs) {
    text(a[0], inner, y, { size: 8.5, color: GREY });
    text(a[1], inner + 88, y, { bold: true, maxWidth: col2 - inner - 96 });
    text(b[0], col2, y, { size: 8.5, color: GREY });
    text(b[1], col2 + 78, y, { bold: true, maxWidth: right - col2 - 78 });
    y -= 15;
  }

  // Table
  y -= 6;
  page.drawRectangle({ x: inner - 4, y: y - 4, width: w - 20, height: 16, color: rgb(0.94, 0.95, 0.97) });
  text("Particulars", inner, y, { bold: true, size: 9 });
  text("Amount", right, y, { bold: true, size: 9, align: "right" });
  y -= 17;
  for (const g of d.groups) {
    text(g.label, inner, y, { maxWidth: 250 });
    if (g.detail) text(g.detail, inner + 258, y, { size: 8.5, color: GREY, maxWidth: right - inner - 258 - 80 });
    text(formatRs(g.amount), right, y, { align: "right" });
    y -= 15;
  }
  if (d.advance > 0) {
    text("Paid in advance (adjusts against future fees)", inner, y, { maxWidth: 330 });
    text(formatRs(d.advance), right, y, { align: "right" });
    y -= 15;
  }
  page.drawLine({ start: { x: inner - 4, y: y + 8 }, end: { x: right + 4, y: y + 8 }, thickness: 0.6, color: LINE });
  y -= 6;
  text("Amount received", inner, y, { bold: true, size: 10.5 });
  text(formatRs(d.amount), right, y, { bold: true, size: 10.5, align: "right" });
  y -= 16;
  for (const line of wrap(amountInWords(d.amount), f.font, 8.5, w - 28, 2)) {
    text(line, inner, y, { size: 8.5, color: GREY });
    y -= 11;
  }
  y -= 5;
  text(d.balanceAfter < 0 ? `Paid in advance after this payment: ${formatRs(-d.balanceAfter)}` : `Balance after this payment: ${formatRs(d.balanceAfter)}`, inner, y, { bold: true, size: 9.5 });

  // Footer
  const fy = top - h + 24;
  page.drawLine({ start: { x: right - 130, y: fy + 12 }, end: { x: right, y: fy + 12 }, thickness: 0.6, color: GREY });
  text("Received by (signature)", right, fy, { size: 8, align: "right", color: GREY });
  text("This is a computer-generated receipt.", inner, fy, { size: 8, color: GREY });

  if (d.cancelled) {
    page.drawText("CANCELLED", { x: x + 95, y: top - 270, size: 58, font: f.bold, color: rgb(0.75, 0.1, 0.1), opacity: 0.22, rotate: degrees(24) });
    text(`Cancelled on ${d.cancelled.date}${d.cancelled.reason ? `: ${d.cancelled.reason}` : ""}`, inner, fy + 20, { bold: true, size: 8.5, color: rgb(0.64, 0.15, 0.13), maxWidth: w - 190 });
  }
}

/**
 * d = { schoolName, schoolAddress, schoolPhone, receiptNo, date, paymentMode, reference, parentName,
 *       student: { name, admissionNo, className, academicYear },
 *       groups: [{ label, detail, amount }], advance, amount, balanceAfter, cancelled: { date, reason } | null }
 * Returns the PDF bytes: one A4 page with a parent copy and an office copy.
 */
export async function renderReceiptPdf(d) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Fee receipt ${d.receiptNo}`);
  pdf.setProducer("School ERP");
  const page = pdf.addPage(A4);
  const f = { font: await pdf.embedFont(StandardFonts.Helvetica), bold: await pdf.embedFont(StandardFonts.HelveticaBold) };

  drawCopy(page, f, d, A4[1] - 24, "PARENT COPY");
  page.drawLine({ start: { x: 20, y: A4[1] / 2 }, end: { x: A4[0] - 20, y: A4[1] / 2 }, thickness: 0.6, color: LINE, dashArray: [4, 3] });
  drawCopy(page, f, d, A4[1] / 2 - 12, "OFFICE COPY");
  return pdf.save();
}
