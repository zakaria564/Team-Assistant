"use client";

import Link from "next/link";
import { SidebarNav } from "@/components/sidebar-nav";
import { UserNav } from "@/components/user-nav";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { Button } from "@/components/ui/button";
import { 
  Menu, 
  Search, 
  Plus, 
  ChevronLeft, 
  LayoutDashboard,
  Shield
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

export default function DashboardAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, loadingUser] = useAuthState(auth);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [clubName, setClubName] = useState("Team Manager Pro");
  const [clubLogoUrl, setClubLogoUrl] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, "clubs", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setClubName(data.clubName || "Team Manager Pro");
        setClubLogoUrl(data.logoUrl || null);
      }
    });
    return () => unsubscribe();
  }, [user]);

  const getPageTitle = () => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length <= 1) return "Tableau de bord";
    const last = segments[segments.length - 1];
    const titles: Record<string, string> = {
      players: "Gestion des Joueurs",
      coaches: "Staff Technique",
      events: "Calendrier & Matchs",
      opponents: "Base Adversaires",
      rankings: "Performance & Classements",
      payments: "Trésorerie Joueurs",
      salaries: "Gestion des Salaires",
      reports: "Rapports d'Activité",
      settings: "Configuration Club",
      add: "Nouvel Enregistrement",
      edit: "Modification",
      details: "Fiche Officielle"
    };
    return titles[last] || last.charAt(0).toUpperCase() + last.slice(1);
  };

  return (
    <div className="flex h-screen w-full bg-[#F3F5F8] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside 
        className={cn(
          "hidden md:flex flex-col bg-[#101B2B] border-r border-slate-800 transition-all duration-300 ease-in-out z-30",
          isSidebarCollapsed ? "w-[80px]" : "w-[280px]"
        )}
      >
        <div className="p-6 flex items-center justify-between">
          {!isSidebarCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="h-10 w-10 bg-[#B8F34A] rounded-xl flex items-center justify-center shadow-lg shadow-[#B8F34A]/20">
                <Shield className="h-6 w-6 text-[#101B2B] fill-[#101B2B]" />
              </div>
              <span className="font-black uppercase tracking-tighter text-white text-xl leading-none">
                Team<br/><span className="text-[#B8F34A]">Manager</span>
              </span>
            </Link>
          )}
          {isSidebarCollapsed && (
             <div className="h-10 w-10 bg-[#B8F34A] rounded-xl flex items-center justify-center shadow-lg shadow-[#B8F34A]/20 mx-auto">
                <Shield className="h-6 w-6 text-[#101B2B] fill-[#101B2B]" />
             </div>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden lg:flex text-slate-400 hover:text-[#B8F34A] hover:bg-white/5"
          >
            <ChevronLeft className={cn("h-5 w-5 transition-transform", isSidebarCollapsed && "rotate-180")} />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-premium py-4">
          <SidebarNav isCollapsed={isSidebarCollapsed} />
        </div>

        <div className="p-4 border-t border-slate-800 bg-black/20">
            <div className={cn("flex items-center gap-4", isSidebarCollapsed && "justify-center")}>
                <div className="h-10 w-10 rounded-full border-2 border-[#B8F34A]/20 overflow-hidden bg-[#17263A] flex items-center justify-center shrink-0">
                    {clubLogoUrl ? <img src={clubLogoUrl} className="h-full w-full object-contain p-1" alt="Logo" /> : <Shield className="h-5 w-5 text-[#B8F34A]" />}
                </div>
                {!isSidebarCollapsed && (
                    <div className="min-w-0">
                        <p className="text-xs font-black text-white truncate uppercase">{clubName}</p>
                        <p className="text-[10px] text-[#B8F34A] font-bold uppercase tracking-widest">Compte Premium</p>
                    </div>
                )}
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-4 md:px-8 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5 text-slate-600" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] bg-[#101B2B] border-none">
                 <div className="p-6">
                    <Link href="/dashboard" className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-[#B8F34A] rounded-xl flex items-center justify-center">
                            <Shield className="h-6 w-6 text-[#101B2B] fill-[#101B2B]" />
                        </div>
                        <span className="font-black uppercase tracking-tighter text-white text-xl">Team Manager</span>
                    </Link>
                 </div>
                 <SidebarNav onLinkClick={() => {}} />
              </SheetContent>
            </Sheet>
            
            <div className="hidden lg:flex items-center gap-2 text-sm font-bold text-slate-400">
                <LayoutDashboard className="h-4 w-4" />
                <span>/</span>
                <span className="text-[#101B2B]">{getPageTitle()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden sm:flex relative w-64 lg:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input 
                    placeholder="Recherche globale..." 
                    className="pl-10 bg-slate-50 border-slate-200 focus-visible:ring-[#B8F34A] h-10 rounded-full text-slate-900 font-medium"
                />
            </div>
            
            <div className="flex items-center gap-1 md:gap-3">
                <NotificationCenter />
                <Button className="hidden sm:flex bg-[#B8F34A] hover:bg-[#B8F34A]/90 text-[#101B2B] font-black uppercase tracking-widest text-[10px] h-10 rounded-full px-6 shadow-md shadow-[#B8F34A]/20 border-none">
                    <Plus className="h-4 w-4 mr-2" /> Action Rapide
                </Button>
                <div className="h-8 w-px bg-slate-200 mx-2 hidden md:block"></div>
                <UserNav />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#F3F5F8] scrollbar-premium">
            <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
                {children}
            </div>
        </main>
      </div>
    </div>
  );
}