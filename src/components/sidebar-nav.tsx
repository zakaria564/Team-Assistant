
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
    FileText
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface SidebarNavProps {
  onLinkClick?: () => void;
  isCollapsed?: boolean;
}

export function SidebarNav({ onLinkClick, isCollapsed }: SidebarNavProps) {
  const pathname = usePathname();
  const [user] = useAuthState(auth);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [pendingSalariesCount, setPendingSalariesCount] = useState(0);

  const syncCounts = useCallback(() => {
    if (!user) return;
    const currentMonthName = format(new Date(), "MMMM", { locale: fr });

    // Sync Players & Payments
    const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (pSnap) => {
        const playerIds = pSnap.docs.map(d => d.id);
        const unsubPayments = onSnapshot(query(collection(db, "payments"), where("userId", "==", user.uid)), (paySnap) => {
            const payments = paySnap.docs.map(d => d.data());
            const paidIds = new Set(payments.filter(p => p.description?.toLowerCase().includes(currentMonthName.toLowerCase()) && p.status === 'Payé').map(p => p.playerId));
            setPendingPaymentsCount(playerIds.filter(id => !paidIds.has(id)).length);
        }, (err) => console.error("Sidebar Payments Error:", err));
        return () => unsubPayments();
    }, (err) => console.error("Sidebar Players Error:", err));

    // Sync Coaches & Salaries
    const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (cSnap) => {
        const coachIds = cSnap.docs.map(d => d.id);
        const unsubSalaries = onSnapshot(query(collection(db, "salaries"), where("userId", "==", user.uid)), (salSnap) => {
            const salaries = salSnap.docs.map(d => d.data());
            const paidIds = new Set(salaries.filter(s => s.description?.toLowerCase().includes(currentMonthName.toLowerCase()) && s.status === 'Payé').map(s => s.coachId));
            setPendingSalariesCount(coachIds.filter(id => !paidIds.has(id)).length);
        }, (err) => console.error("Sidebar Salaries Error:", err));
        return () => unsubSalaries();
    }, (err) => console.error("Sidebar Coaches Error:", err));

    return () => { if (unsubPlayers) unsubPlayers(); if (unsubCoaches) unsubCoaches(); };
  }, [user]);

  useEffect(() => {
    const cleanup = syncCounts();
    return () => { if (cleanup) cleanup(); };
  }, [syncCounts]);

  const groups = [
    {
      title: "Gestion Club",
      links: [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/dashboard/players", label: "Joueurs & Effectifs", icon: Users },
        { href: "/dashboard/coaches", label: "Staff Technique", icon: ClipboardList },
        { href: "/dashboard/events", label: "Calendrier", icon: Calendar },
      ]
    },
    {
      title: "Performance",
      links: [
        { href: "/dashboard/rankings", label: "Classements", icon: Trophy },
        { href: "/dashboard/opponents", label: "Base Adversaires", icon: Shield },
      ]
    },
    {
      title: "Finance & Admin",
      links: [
        { 
            href: "/dashboard/payments", 
            label: "Cotisations", 
            icon: CreditCard,
            badge: pendingPaymentsCount 
        },
        { 
            href: "/dashboard/salaries", 
            label: "Salaires", 
            icon: Banknote,
            badge: pendingSalariesCount 
        },
        { href: "/dashboard/reports", label: "Rapports", icon: FileText },
      ]
    },
    {
      title: "Système",
      links: [
        { href: "/dashboard/settings", label: "Configuration", icon: Settings },
      ]
    }
  ];

  return (
    <nav className="space-y-6 px-4">
      {groups.map((group, idx) => (
        <div key={idx} className="space-y-2">
          {!isCollapsed && (
            <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-sidebar-foreground/30 px-3">
              {group.title}
            </h4>
          )}
          <div className="space-y-1">
            {group.links.map((link) => {
              const isActive = pathname === link.href || (pathname.startsWith(link.href) && link.href !== "/dashboard");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onLinkClick}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group relative",
                    isActive 
                      ? "bg-primary text-[#101B2B] font-black shadow-lg shadow-primary/20" 
                      : "text-sidebar-foreground/60 hover:text-primary hover:bg-sidebar-accent"
                  )}
                >
                  <link.icon className={cn("h-5 w-5 shrink-0 transition-colors", isActive ? "text-[#101B2B]" : "group-hover:text-primary")} />
                  {!isCollapsed && (
                    <span className="flex-1 text-sm truncate uppercase tracking-tighter">
                        {link.label}
                    </span>
                  )}
                  {!isCollapsed && link.badge !== undefined && link.badge > 0 && (
                    <span className={cn(
                        "h-5 min-w-[20px] px-1.5 flex items-center justify-center rounded-full text-[10px] font-black shadow-sm",
                        isActive ? "bg-white text-primary" : "bg-primary text-[#101B2B]"
                    )}>
                        {link.badge}
                    </span>
                  )}
                  {isCollapsed && link.badge !== undefined && link.badge > 0 && (
                      <span className="absolute top-1 right-1 h-3 w-3 bg-primary rounded-full border-2 border-sidebar-background"></span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
