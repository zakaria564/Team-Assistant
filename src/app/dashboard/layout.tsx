"use client";

import Link from "next/link";
import { SidebarNav } from "@/components/sidebar-nav";
import { UserNav } from "@/components/user-nav";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { ThemeToggle } from "@/components/theme-toggle";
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
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Desktop Sidebar */}
      <aside 
        className={cn(
          "hidden md:flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 ease-in-out z-30",
          isSidebarCollapsed ? "w-[80px]" : "w-[280px]"
        )}
      >
        <div className="p-6 flex items-center justify-between">
          {!isSidebarCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                <Shield className="h-6 w-6 text-primary-foreground fill-primary-foreground" />
              </div>
              <span className="font-black uppercase tracking-tighter text-sidebar-foreground text-xl leading-none">
                Team<br/><span className="text-primary">Manager</span>
              </span>
            </Link>
          )}
          {isSidebarCollapsed && (
             <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 mx-auto">
                <Shield className="h-6 w-6 text-primary-foreground fill-primary-foreground" />
             </div>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden lg:flex text-sidebar-foreground/50 hover:text-primary hover:bg-white/5"
          >
            <ChevronLeft className={cn("h-5 w-5 transition-transform", isSidebarCollapsed && "rotate-180")} />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-premium py-4">
          <SidebarNav isCollapsed={isSidebarCollapsed} />
        </div>

        <div className="p-4 border-t border-sidebar-border bg-black/20">
            <div className={cn("flex items-center gap-4", isSidebarCollapsed && "justify-center")}>
                <div className="h-10 w-10 rounded-full border-2 border-primary/20 overflow-hidden bg-sidebar-accent flex items-center justify-center shrink-0">
                    {clubLogoUrl ? <img src={clubLogoUrl} className="h-full w-full object-contain p-1" alt="Logo" /> : <Shield className="h-5 w-5 text-primary" />}
                </div>
                {!isSidebarCollapsed && (
                    <div className="min-w-0">
                        <p className="text-xs font-black text-sidebar-foreground truncate uppercase">{clubName}</p>
                        <p className="text-[10px] text-primary font-bold uppercase tracking-widest">Compte Premium</p>
                    </div>
                )}
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 border-b border-border bg-card flex items-center justify-between px-4 md:px-8 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5 text-muted-foreground" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] bg-sidebar border-none">
                 <div className="p-6">
                    <Link href="/dashboard" className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center">
                            <Shield className="h-6 w-6 text-primary-foreground fill-primary-foreground" />
                        </div>
                        <span className="font-black uppercase tracking-tighter text-sidebar-foreground text-xl">Team Manager</span>
                    </Link>
                 </div>
                 <SidebarNav onLinkClick={() => {}} />
              </SheetContent>
            </Sheet>
            
            <div className="hidden lg:flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <LayoutDashboard className="h-4 w-4" />
                <span>/</span>
                <span className="text-foreground">{getPageTitle()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden sm:flex relative w-64 lg:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Recherche globale..." 
                    className="pl-10 bg-secondary/50 border-border focus-visible:ring-primary h-10 rounded-full text-foreground font-medium"
                />
            </div>
            
            <div className="flex items-center gap-1 md:gap-3">
                <ThemeToggle />
                <NotificationCenter />
                <Button className="hidden sm:flex bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest text-[10px] h-10 rounded-full px-6 shadow-md shadow-primary/20 border-none">
                    <Plus className="h-4 w-4 mr-2" /> Action Rapide
                </Button>
                <div className="h-8 w-px bg-border mx-2 hidden md:block"></div>
                <UserNav />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-background scrollbar-premium">
            <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
                {children}
            </div>
        </main>
      </div>
    </div>
  );
}