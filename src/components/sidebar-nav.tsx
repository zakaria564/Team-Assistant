
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { 
    LayoutDashboard, 
    Users, 
    Calendar, 
    Settings, 
    ClipboardList, 
    CreditCard, 
    Shield, 
    Banknote, 
    Trophy,
    FileText,
    ChevronDown,
    Home,
    Printer,
    CheckSquare,
    Trash2,
    DollarSign,
    Gift,
    FileCheck
} from "lucide-react";
import { useState, useEffect } from "react";

interface SidebarNavProps {
  onLinkClick?: () => void;
}

export function SidebarNav({ onLinkClick }: SidebarNavProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const groups = [
    {
      title: "SPORTIF",
      links: [
        { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
        { href: "/dashboard/players", label: "Joueurs", icon: Users },
        { href: "/dashboard/families", label: "Familles & Tuteurs", icon: Home },
        { href: "/dashboard/attendance", label: "Présences", icon: CheckSquare },
        { href: "/dashboard/coaches", label: "Entraîneurs", icon: ClipboardList },
        { href: "/dashboard/events", label: "Événements", icon: Calendar },
        { href: "/dashboard/opponents", label: "Adversaires", icon: Shield },
        { href: "/dashboard/rankings", label: "Classements", icon: Trophy },
      ]
    },
    {
      title: "FINANCES PRO",
      links: [
        { href: "/dashboard/financials", label: "Avances & Primes", icon: DollarSign },
        { href: "/dashboard/payments", label: "Cotisations Joueurs", icon: CreditCard },
        { href: "/dashboard/salaries", label: "Staff Technique", icon: Banknote },
        { href: "/dashboard/financials/receipts", label: "Centre de Reçus", icon: FileCheck },
        { href: "/dashboard/print-center", label: "Impression Diplômes", icon: Printer },
        { href: "/dashboard/reports", label: "Rapports", icon: FileText },
      ]
    },
    {
      title: "ADMINISTRATION",
      links: [
        { href: "/dashboard/settings", label: "Paramètres", icon: Settings },
      ]
    }
  ];

  return (
    <nav className="space-y-8 px-6">
      {groups.map((group, idx) => (
        <div key={idx} className="space-y-3">
          <div className="flex items-center justify-between px-2 mb-2">
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60">
              {group.title}
            </h4>
            <ChevronDown className="h-3 w-3 text-muted-foreground/30" />
          </div>
          <div className="space-y-1">
            {group.links.map((link) => {
              const isActive = mounted && pathname.startsWith(link.href) && (link.href !== "/dashboard" || pathname === "/dashboard");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onLinkClick}
                  className={cn(
                    "flex items-center gap-4 px-4 py-3 rounded-2xl transition-all group relative overflow-hidden",
                    isActive 
                      ? "bg-primary/10 text-foreground shadow-sm" 
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {isActive && <div className="absolute left-0 w-1 h-6 bg-primary rounded-r-full" />}
                  <link.icon className={cn("h-5 w-5 shrink-0 transition-colors", isActive ? "text-primary" : "group-hover:text-primary")} />
                  <span className="text-[13px] font-bold tracking-tight uppercase">
                    {link.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
