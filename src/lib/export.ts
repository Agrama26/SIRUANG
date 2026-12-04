export type Cell = string | number;

export interface ExportSection {
  title: string;
  head: string[];
  body: Cell[][];
}

/** Nama file aman: huruf, angka, strip. */
const safe = (s: string) => s.replace(/[^a-z0-9-_]+/gi, "-").replace(/-+/g, "-");

/** Ekspor ke Excel: satu sheet per bagian. Library dimuat saat dibutuhkan agar halaman tetap ringan. */
export async function exportToExcel(fileName: string, sections: ExportSection[]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  sections.forEach((s, i) => {
    const rows: Cell[][] = [s.head, ...(s.body.length ? s.body : [["(tidak ada data)"]])];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = s.head.map((_, c) => ({
      wch: Math.min(48, Math.max(10, ...rows.map((r) => String(r[c] ?? "").length + 2))),
    }));
    // Nama sheet maksimal 31 karakter dan tidak boleh mengandung : \ / ? * [ ]
    const name = s.title.replace(/[:\\/?*[\]]/g, " ").slice(0, 28) || `Sheet${i + 1}`;
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, `${safe(fileName)}.xlsx`);
}

/** Blok tanda tangan di akhir PDF (mis. Kepala Ruang). */
export interface PdfSignature {
  tempatTanggal: string;
  jabatan: string;
  nama: string;
  nip?: string;
}

/** Ekspor ke PDF (A4 landscape): setiap bagian menjadi tabel tersendiri. */
export async function exportToPDF(
  fileName: string,
  title: string,
  subtitle: string,
  sections: ExportSection[],
  signature?: PdfSignature
) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = autoTableModule.default;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFontSize(16);
  doc.text(title, 40, 44);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(subtitle, 40, 62);
  doc.setTextColor(0);

  let y = 84;
  const lastY = () => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;

  sections.forEach((s) => {
    if (y > 500) {
      doc.addPage();
      y = 40;
    }
    doc.setFontSize(12);
    doc.text(s.title, 40, y);
    autoTable(doc, {
      startY: y + 8,
      head: [s.head],
      body: s.body.length ? s.body.map((r) => r.map(String)) : [[{ content: "(tidak ada data)", colSpan: s.head.length }]],
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [22, 163, 74] },
      margin: { left: 40, right: 40 },
    });
    y = lastY() + 28;
  });

  if (signature) {
    const pageH = doc.internal.pageSize.getHeight();
    const pageW = doc.internal.pageSize.getWidth();
    if (y + 110 > pageH) {
      doc.addPage();
      y = 40;
    }
    const x = pageW - 40;
    doc.setFontSize(10);
    doc.text(signature.tempatTanggal, x, y, { align: "right" });
    doc.text(signature.jabatan, x, y + 14, { align: "right" });
    doc.text(signature.nama, x, y + 70, { align: "right" });
    doc.text(signature.nip ? `NIP ${signature.nip}` : "NIP ......................................", x, y + 84, { align: "right" });
  }

  doc.save(`${safe(fileName)}.pdf`);
}
