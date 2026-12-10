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
    <Card className="bg-[#111C2E] border-none shadow-xl rounded-2xl md:rounded-[20px] relative overflow-hidden group">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 md:pb-4 p-4 md:p-6">
        <CardTitle className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 truncate pr-2">
            {title}
        </CardTitle>
        <div className="p-1.5 md:p-2 rounded-lg bg-white/5 text-primary shrink-0">
            <Icon className="h-3.5 w-3.5 md:h-4 w-4" />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3 md:space-y-4 px-4 md:px-6 pb-4 md:pb-6">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 md:h-10 w-20 bg-white/5" />
            <Skeleton className="h-3 md:h-4 w-32 bg-white/5" />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-2">
                <div className="text-2xl md:text-4xl font-black text-white italic tracking-tighter truncate">
                    {value}
                </div>
                {extra && (
                    <div className="mb-0.5 md:mb-1 shrink-0">{extra}</div>
                )}
            </div>
            <div className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                {description}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
