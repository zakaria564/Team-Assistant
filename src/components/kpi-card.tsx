import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { LucideIcon } from "lucide-react";
import { ReactNode } from "react";

interface KpiCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  description: string | ReactNode;
  extra?: ReactNode;
  loading?: boolean;
}

export function KpiCard({ title, value, icon: Icon, description, extra, loading }: KpiCardProps) {
  return (
    <Card className="bg-[#111C2E] border-none shadow-xl rounded-[20px] relative overflow-hidden group">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
            {title}
        </CardTitle>
        <div className="p-2 rounded-lg bg-white/5 text-primary">
            <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-20 bg-white/5" />
            <Skeleton className="h-4 w-32 bg-white/5" />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between">
                <div className="text-4xl font-black text-white italic tracking-tighter">
                    {value}
                </div>
                {extra && (
                    <div className="mb-1">{extra}</div>
                )}
            </div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                {description}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}