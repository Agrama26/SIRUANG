"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface DistribusiDatum {
  name: string;
  jumlah: number;
}

const WARNA = ["#16A34A", "#22C55E", "#4ADE80", "#86EFAC", "#15803D", "#65A30D", "#0D9488"];

/** Grafik batang horizontal ringkas untuk distribusi (masalah keperawatan / tingkat ketergantungan). */
export function DistribusiChart({ data, label }: { data: DistribusiDatum[]; label: string }) {
  const tinggi = Math.max(120, data.length * 34 + 16);
  return (
    <div className="w-full" style={{ height: tinggi }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }} barSize={16}>
          <CartesianGrid horizontal={false} stroke="#E2E8F0" />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 11 }} />
          <YAxis type="category" dataKey="name" width={64} tickLine={false} axisLine={false} tick={{ fill: "#334155", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            formatter={(value) => [`${value} pasien`, "Jumlah"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }}
          />
          <Bar dataKey="jumlah" radius={[0, 6, 6, 0]} label={{ position: "right", fontSize: 11, fill: "#334155" }}>
            {data.map((_, i) => (
              <Cell key={i} fill={WARNA[i % WARNA.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
