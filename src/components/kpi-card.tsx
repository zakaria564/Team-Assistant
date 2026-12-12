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
    <Card className="bg-card border border-border shadow-xl rounded-2xl md:rounded-[32px] relative overflow-hidden group min-w-0">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 md:pb-4 p-3 md:p-8">
        <CardTitle className="text-[8px] md:text-[11px] font-black uppercase tracking-widest text-muted-foreground truncate pr-2">
            {title}
        </CardTitle>
        <div className="p-1.5 md:p-3 rounded-lg md:rounded-xl bg-primary/10 text-primary shrink-0">
            <Icon className="h-3.5 w-3.5 md:h-5 md:w-5" />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-1.5 md:space-y-4 px-3 md:px-8 pb-4 md:pb-8">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-7 md:h-12 w-20 bg-muted" />
            <Skeleton className="h-3 md:h-4 w-32 bg-muted" />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-1 min-w-0">
                <div className="text-lg md:text-4xl font-black text-foreground italic tracking-tight truncate leading-none pr-2">
                    {value}
                </div>
                {extra && (
                    <div className="mb-0.5 md:mb-1 shrink-0 scale-90 md:scale-100 origin-right">{extra}</div>
                )}
            </div>
            <div className="text-[8px] md:text-[11px] font-bold text-muted-foreground uppercase tracking-tight leading-tight line-clamp-1 min-h-[1em]">
                {description}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}