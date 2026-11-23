"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface ShiftChartDatum {
  name: string;
  terisi: number;
}

export function ShiftChart({ data, max }: { data: ShiftChartDatum[]; max: number }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Grafik jumlah laporan terisi per shift">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barSize={40}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
          <YAxis
            allowDecimals={false}
            domain={[0, Math.max(max, 1)]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            formatter={(value) => [`${value} laporan`, "Terisi"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }}
          />
          <Bar dataKey="terisi" fill="#16A34A" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
