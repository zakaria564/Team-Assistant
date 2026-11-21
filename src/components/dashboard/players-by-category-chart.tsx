"use client"

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { useIsMobile } from "@/hooks/use-mobile";

interface ChartData {
  name: string;
  value: number;
  fill: string;
}

interface PlayersByCategoryChartProps {
  data: ChartData[];
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="p-3 bg-white dark:bg-[#101B2B] border-none shadow-2xl rounded-xl">
        <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-1">{data.name}</p>
        <p className="text-xl font-black italic tracking-tighter">{data.value} Membre(s)</p>
        <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest">{`(${(payload[0].percent * 100).toFixed(1)}% du total)`}</p>
      </div>
    );
  }
  return null;
};

export function PlayersByCategoryChart({ data }: PlayersByCategoryChartProps) {
  const isMobile = useIsMobile();
  const sortedData = [...data].sort((a, b) => b.value - a.value);

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={sortedData}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius={isMobile ? 80 : 110}
            innerRadius={isMobile ? 50 : 75}
            fill="#8884d8"
            dataKey="value"
            paddingAngle={4}
            stroke="none"
          >
            {sortedData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.fill} 
                className="hover:opacity-80 transition-opacity cursor-pointer outline-none"
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            iconType="circle" 
            layout={isMobile ? "horizontal" : "vertical"} 
            verticalAlign={isMobile ? "bottom" : "middle"} 
            align={isMobile ? "center" : "right"}
            formatter={(value) => <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{value}</span>}
            wrapperStyle={isMobile ? { bottom: -10 } : { paddingLeft: 20 }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}