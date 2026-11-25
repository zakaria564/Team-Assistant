"use client";

import Link from "next/link";
import { SidebarNav } from "@/components/sidebar-nav";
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
  LogOut,
  AlertCircle,
  X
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function DashboardAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user] = useAuthState(auth);
  const router = useRouter();
  const [clubName, setClubName] = useState("VOTRE CLUB FC");
  const [adminName, setAdminName] = useState("Administrateur");
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [showIssue, setShowIssue] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, "clubs", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setClubName(data.clubName?.toUpperCase() || "VOTRE CLUB FC");
        setAdminName(user.displayName || "Administrateur");
        setUserPhoto(data.adminPhotoUrl || null);
      }
    });
    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  return (
    <div className="flex h-screen w-full bg-[#0B1220] overflow-hidden text-foreground">
      {/* Sidebar - Matches the photo style */}
      <aside className="hidden md:flex flex-col w-[280px] bg-[#101B2B] border-r border-white/5 z-30">
        <div className="p-8 pb-4">
          <Link href="/dashboard" className="flex items-center gap-4">
            <div className="h-12 w-12 bg-[#B8F34A]/10 rounded-xl flex items-center justify-center border-2 border-[#B8F34A]/30">
              <span className="text-[#B8F34A] font-black text-sm italic">TMFC</span>
            </div>
            <div className="flex flex-col">
              <span className="font-black uppercase tracking-tighter text-white text-base leading-none">
                TEAM MANAGER
              </span>
              <span className="text-[#B8F34A] text-[10px] font-black uppercase tracking-[0.2em] leading-none mt-1">PRO</span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-6">
          <SidebarNav />
        </div>

        {/* User Profile Card at Bottom - From Photo */}
        <div className="p-6 mt-auto">
            <div className="bg-[#17263A] p-4 rounded-2xl border border-white/5 space-y-4 shadow-xl">
                <div className="flex items-center gap-4">
                    <Avatar className="h-10 w-10 border-2 border-[#B8F34A]/20">
                        <AvatarImage src={userPhoto || undefined} />
                        <AvatarFallback className="bg-[#B8F34A] text-[#101B2B] font-black">
                            {adminName.charAt(0)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                        <p className="text-[9px] font-black text-[#64748B] uppercase tracking-widest leading-none mb-1">CLUB {clubName}</p>
                        <p className="text-xs font-black text-white truncate uppercase tracking-tight">{adminName}</p>
                    </div>
                </div>
                
                {/* Issue Badge - From Photo */}
                {showIssue && (
                  <div className="flex items-center justify-between bg-red-600/10 border border-red-500/20 p-2 rounded-xl">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-red-600 flex items-center justify-center">
                        <span className="text-white text-[10px] font-black">N</span>
                      </div>
                      <span className="text-[10px] font-black text-white uppercase">1 Issue</span>
                    </div>
                    <button onClick={() => setShowIssue(false)} className="text-red-500/50 hover:text-red-500">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <Button 
                    variant="ghost" 
                    onClick={handleLogout}
                    className="w-full justify-start h-8 px-0 text-[#64748B] hover:text-white hover:bg-transparent gap-2"
                >
                    <LogOut className="h-4 w-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Déconnexion</span>
                </Button>
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-20 bg-[#0B1220] flex items-center justify-between px-8 shrink-0 z-20 border-b border-white/5">
          <div className="flex items-center gap-6">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden text-white">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] bg-[#101B2B] border-none">
                 <div className="p-8">
                    <Link href="/dashboard" className="flex items-center gap-4">
                        <div className="h-10 w-10 bg-[#B8F34A] rounded-lg flex items-center justify-center">
                            <span className="text-[#101B2B] font-black text-xs">TM</span>
                        </div>
                        <span className="font-black uppercase tracking-tighter text-white">Team Manager</span>
                    </Link>
                 </div>
                 <SidebarNav onLinkClick={() => {}} />
              </SheetContent>
            </Sheet>
            
            <div className="hidden lg:flex flex-col">
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#64748B] leading-none mb-1">TABLEAU DE BORD</span>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#B8F34A]">
                    <ChevronRight className="h-3 w-3" />
                    <span className="italic">PILOTAGE</span>
                </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex relative w-64 lg:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                <Input 
                    placeholder="Rechercher joueur, coach, match..." 
                    className="pl-12 bg-[#17263A] border-none h-12 rounded-2xl text-xs text-white placeholder:text-[#64748B] focus-visible:ring-1 focus-visible:ring-[#B8F34A]/30"
                />
            </div>
            
            <div className="flex items-center gap-3">
                <Button className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] font-black uppercase tracking-widest text-[10px] h-12 rounded-2xl px-6 shadow-xl shadow-[#B8F34A]/20">
                    <Plus className="h-4 w-4 mr-2" /> AJOUT RAPIDE
                </Button>
                <NotificationCenter />
                <ThemeToggle />
                <div className="h-10 w-px bg-white/5 mx-2 hidden md:block"></div>
                
                <Avatar className="h-10 w-10 border-2 border-[#B8F34A]/50">
                   <AvatarImage src={userPhoto || undefined} />
                   <AvatarFallback className="bg-[#17263A] text-white">{adminName.charAt(0)}</AvatarFallback>
                </Avatar>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 scrollbar-premium bg-[#0B1220]">
            <div className="max-w-7xl mx-auto">
                {children}
            </div>
        </main>
      </div>
    </div>
  );
}