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
  ChevronRight,
  LogOut
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";

export default function DashboardAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user] = useAuthState(auth);
  const router = useRouter();
  const [clubName, setClubName] = useState("TEAM MANAGER");
  const pathname = usePathname();

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, "clubs", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setClubName(docSnap.data().clubName || "TEAM MANAGER");
      }
    });
    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Sidebar - Direct match to photo */}
      <aside className="hidden md:flex flex-col w-[260px] bg-[#101B2B] border-r border-white/5 z-30">
        <div className="p-6 pb-2">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="h-10 w-10 bg-primary/20 rounded-lg flex items-center justify-center border border-primary/30">
              <span className="text-primary font-black text-xs">TMFC</span>
            </div>
            <div className="flex flex-col">
              <span className="font-black uppercase tracking-tighter text-white text-sm leading-none">
                TEAM MANAGER
              </span>
              <span className="text-primary text-[10px] font-bold uppercase tracking-widest">PRO</span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-6">
          <SidebarNav />
        </div>

        <div className="p-4 mt-auto border-t border-white/5">
            <div className="bg-white/5 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">
                        {user?.displayName?.charAt(0) || "U"}
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">{clubName} FC</p>
                        <p className="text-xs font-bold text-white truncate">{user?.displayName || "Administrateur"}</p>
                    </div>
                </div>
                <Button 
                    variant="ghost" 
                    onClick={handleLogout}
                    className="w-full justify-start h-8 px-0 text-slate-400 hover:text-white hover:bg-transparent gap-2"
                >
                    <LogOut className="h-4 w-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Déconnexion</span>
                </Button>
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 border-b border-white/5 bg-background flex items-center justify-between px-6 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[260px] bg-[#101B2B] border-none">
                 <div className="p-6">
                    <Link href="/dashboard" className="flex items-center gap-3">
                        <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center">
                            <span className="text-black font-black text-[10px]">TM</span>
                        </div>
                        <span className="font-black uppercase tracking-tighter text-white">Team Manager</span>
                    </Link>
                 </div>
                 <SidebarNav onLinkClick={() => {}} />
              </SheetContent>
            </Sheet>
            
            <div className="hidden lg:flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                <span>Tableau de bord</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-primary">Pilotage</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex relative w-64 lg:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <Input 
                    placeholder="Rechercher joueur, coach, match..." 
                    className="pl-10 bg-white/5 border-none h-10 rounded-lg text-xs"
                />
            </div>
            
            <div className="flex items-center gap-2">
                <Button className="bg-primary hover:bg-primary/90 text-black font-black uppercase tracking-widest text-[10px] h-10 rounded-lg px-4">
                    <Plus className="h-4 w-4 mr-2" /> Ajout rapide
                </Button>
                <NotificationCenter />
                <ThemeToggle />
                <div className="h-8 w-px bg-white/5 mx-1 hidden md:block"></div>
                <UserNav />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 scrollbar-premium">
            <div className="max-w-7xl mx-auto">
                {children}
            </div>
        </main>
      </div>
    </div>
  );
}