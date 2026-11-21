import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  description: string;
  trend?: string;
  loading?: boolean;
  variant?: 'default' | 'highlight';
}

export function KpiCard({ title, value, icon: Icon, description, trend, loading, variant = 'default' }: KpiCardProps) {
  return (
    <Card className={cn(
        "relative overflow-hidden transition-all duration-300 hover:shadow-2xl group border-none glass-card",
        variant === 'highlight' && "bg-primary shadow-primary/20"
    )}>
      <div className={cn(
          "absolute top-0 right-0 p-4 opacity-5 transition-transform duration-500 group-hover:scale-125 group-hover:rotate-12",
          variant === 'highlight' ? "text-primary-foreground" : "text-primary"
      )}>
          <Icon size={80} />
      </div>
      
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
        <CardTitle className={cn(
            "text-[10px] font-black uppercase tracking-[0.2em]",
            variant === 'highlight' ? "text-primary-foreground/80" : "text-muted-foreground"
        )}>{title}</CardTitle>
        <div className={cn(
            "p-2 rounded-xl transition-colors",
            variant === 'highlight' ? "bg-primary-foreground/10 text-primary-foreground" : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
        )}>
            <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      
      <CardContent className="relative z-10 pt-2">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-4 w-32" />
          </div>
        ) : (
          <div className="space-y-1">
            <div className={cn(
                "text-3xl font-black uppercase tracking-tighter italic",
                variant === 'highlight' ? "text-primary-foreground" : "text-foreground"
            )}>
                {value}
            </div>
            <div className="flex items-center justify-between gap-2">
                <p className={cn(
                    "text-[10px] font-bold uppercase",
                    variant === 'highlight' ? "text-primary-foreground/60" : "text-muted-foreground"
                )}>{description}</p>
                {trend && (
                    <span className={cn(
                        "text-[9px] font-black uppercase px-2 py-0.5 rounded-full",
                        variant === 'highlight' ? "bg-primary-foreground/20 text-white" : "bg-green-100 text-green-700"
                    )}>{trend}</span>
                )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}