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
    ChevronDown
} from "lucide-react";

interface SidebarNavProps {
  onLinkClick?: () => void;
}

export function SidebarNav({ onLinkClick }: SidebarNavProps) {
  const pathname = usePathname();

  const groups = [
    {
      title: "SPORTIF",
      links: [
        { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
        { href: "/dashboard/players", label: "Joueurs", icon: Users },
        { href: "/dashboard/coaches", label: "Entraîneurs", icon: ClipboardList },
        { href: "/dashboard/events", label: "Événements", icon: Calendar },
        { href: "/dashboard/opponents", label: "Adversaires", icon: Shield },
        { href: "/dashboard/rankings", label: "Classements", icon: Trophy },
      ]
    },
    {
      title: "FINANCES",
      links: [
        { href: "/dashboard/payments", label: "Paiements Joueurs", icon: CreditCard },
        { href: "/dashboard/salaries", label: "Salaires Staff", icon: Banknote },
        { href: "/dashboard/reports", label: "Rapports", icon: FileText },
      ]
    },
    {
      title: "ADMIN",
      links: [
        { href: "/dashboard/settings", label: "Paramètres", icon: Settings },
      ]
    }
  ];

  return (
    <nav className="space-y-8 px-4">
      {groups.map((group, idx) => (
        <div key={idx} className="space-y-2">
          <div className="flex items-center justify-between px-3 mb-4">
            <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              {group.title}
            </h4>
            <ChevronDown className="h-3 w-3 text-slate-600" />
          </div>
          <div className="space-y-1">
            {group.links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onLinkClick}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group",
                    isActive 
                      ? "sidebar-item-active" 
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  )}
                >
                  <link.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "group-hover:text-primary")} />
                  <span className="text-sm font-medium tracking-tight">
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