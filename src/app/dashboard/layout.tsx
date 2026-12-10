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
  Users,
  ClipboardList,
  CreditCard,
  Calendar,
  ChevronDown,
  LayoutDashboard
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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
  const [clubLogo, setClubLogo] = useState<string | null>(null);
  const [adminName, setAdminName] = useState("Administrateur");
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, "clubs", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setClubName(data.clubName?.toUpperCase() || "VOTRE CLUB FC");
        setClubLogo(data.logoUrl || null);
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
      {/* Sidebar - Desktop Only */}
      <aside className="hidden lg:flex flex-col w-[280px] bg-[#101B2B] border-r border-white/5 z-30 shrink-0">
        <div className="p-8 pb-4">
          <Link href="/dashboard" className="flex items-center gap-4">
            <div className="h-12 w-12 bg-[#B8F34A]/10 rounded-xl flex items-center justify-center border-2 border-[#B8F34A]/30 overflow-hidden shadow-lg">
              {mounted && clubLogo ? (
                <img src={clubLogo} alt="Club Logo" className="h-full w-full object-contain p-1" />
              ) : (
                <span className="text-[#B8F34A] font-black text-sm italic">TMFC</span>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-black uppercase tracking-tighter text-white text-sm leading-none truncate max-w-[150px]">
                {mounted ? clubName : "VOTRE CLUB FC"}
              </span>
              <span className="text-[#B8F34A] text-[10px] font-black uppercase tracking-[0.2em] leading-none mt-1">PRO MANAGER</span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-6">
          <SidebarNav />
        </div>

        {/* User Profile Card at Bottom */}
        <div className="p-6 mt-auto">
            <div className="bg-[#17263A] p-4 rounded-2xl border border-white/5 space-y-4 shadow-xl">
                <div className="flex items-center gap-4">
                    <Avatar className="h-10 w-10 border-2 border-[#B8F34A]/20">
                        <AvatarImage src={mounted ? (userPhoto || undefined) : undefined} />
                        <AvatarFallback className="bg-[#B8F34A] text-[#101B2B] font-black">
                            {adminName.charAt(0)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                        <p className="text-[9px] font-black text-[#64748B] uppercase tracking-widest leading-none mb-1">ACCÈS ADMIN</p>
                        <p className="text-xs font-black text-white truncate uppercase tracking-tight">{mounted ? adminName : "Administrateur"}</p>
                    </div>
                </div>

                <button 
                    onClick={handleLogout}
                    className="w-full flex items-center justify-start h-8 px-0 text-[#64748B] hover:text-white transition-colors gap-2 bg-transparent border-none cursor-pointer"
                >
                    <LogOut className="h-4 w-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Déconnexion</span>
                </button>
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="h-14 md:h-20 bg-[#0B1220] flex items-center justify-between px-3 md:px-8 shrink-0 z-20 border-b border-white/5">
          <div className="flex items-center gap-1 md:gap-6 min-w-0">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden text-white h-9 w-9">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] bg-[#101B2B] border-none flex flex-col">
                 <SheetHeader className="p-8 pb-4 text-left shrink-0">
                    <SheetTitle>
                        <Link href="/dashboard" className="flex items-center gap-4" onClick={() => setIsMobileMenuOpen(false)}>
                            <div className="h-10 w-10 bg-[#B8F34A]/10 rounded-lg flex items-center justify-center border border-[#B8F34A]/30 overflow-hidden">
                                {mounted && clubLogo ? (
                                    <img src={clubLogo} alt="Logo" className="h-full w-full object-contain p-1" />
                                ) : (
                                    <span className="text-[#B8F34A] font-black text-xs">TM</span>
                                )}
                            </div>
                            <span className="font-black uppercase tracking-tighter text-white text-sm truncate">{mounted ? clubName : "VOTRE CLUB FC"}</span>
                        </Link>
                    </SheetTitle>
                 </SheetHeader>
                 <div className="flex-1 overflow-y-auto py-4 scrollbar-premium">
                    <SidebarNav onLinkClick={() => setIsMobileMenuOpen(false)} />
                 </div>
                 <div className="p-6 shrink-0 border-t border-white/5">
                    <Button 
                        variant="outline" 
                        onClick={handleLogout}
                        className="w-full justify-start h-12 rounded-xl border-white/5 text-red-500 bg-white/5 gap-3"
                    >
                        <LogOut className="h-5 w-5" />
                        <span className="text-xs font-black uppercase tracking-widest">Déconnexion</span>
                    </Button>
                 </div>
              </SheetContent>
            </Sheet>
            
            <div className="flex flex-col min-w-0">
                <span className="text-[7px] md:text-[10px] font-black uppercase tracking-[0.2em] text-[#64748B] leading-none mb-0.5 md:mb-1">PRO</span>
                <div className="flex items-center gap-1 text-[8px] md:text-[10px] font-black uppercase tracking-widest text-[#B8F34A]">
                    <ChevronRight className="h-2 w-2 md:h-3 w-3 shrink-0" />
                    <span className="italic truncate max-w-[60px] xs:max-w-[100px] md:max-w-none">{mounted ? clubName : "VOTRE CLUB"}</span>
                </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-6">
            <div className="hidden xl:flex relative w-64 lg:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                <Input 
                    placeholder="Rechercher..." 
                    className="pl-12 bg-[#17263A] border-none h-12 rounded-2xl text-xs text-white placeholder:text-[#64748B] focus-visible:ring-1 focus-visible:ring-[#B8F34A]/30"
                />
            </div>
            
            <div className="flex items-center gap-1 md:gap-3">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] font-black uppercase tracking-widest text-[9px] md:text-[10px] h-9 md:h-12 rounded-lg md:rounded-2xl px-2 md:px-6 shadow-xl shadow-[#B8F34A]/20">
                        <Plus className="h-3.5 w-3.5 md:mr-2" /> <span className="hidden sm:inline">AJOUT RAPIDE</span> <ChevronDown className="h-3 w-3 md:ml-2" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 md:w-64 p-2 rounded-2xl border-none shadow-2xl bg-[#111C2E] text-white">
                    <DropdownMenuLabel className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] text-[#64748B] px-3 py-2">Raccourcis Création</DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-white/5" />
                    <Link href="/dashboard/players/add" passHref>
                      <DropdownMenuItem className="cursor-pointer rounded-xl h-10 md:h-11 gap-3 font-bold text-[10px] md:text-xs hover:bg-[#B8F34A] hover:text-[#101B2B] transition-colors">
                        <Users className="h-4 w-4" /> Nouveau Joueur
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/dashboard/coaches/add" passHref>
                      <DropdownMenuItem className="cursor-pointer rounded-xl h-10 md:h-11 gap-3 font-bold text-[10px] md:text-xs hover:bg-[#B8F34A] hover:text-[#101B2B] transition-colors">
                        <ClipboardList className="h-4 w-4" /> Nouvel Entraîneur
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/dashboard/payments/add" passHref>
                      <DropdownMenuItem className="cursor-pointer rounded-xl h-10 md:h-11 gap-3 font-bold text-[10px] md:text-xs hover:bg-[#B8F34A] hover:text-[#101B2B] transition-colors">
                        <CreditCard className="h-4 w-4" /> Nouveau Paiement
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/dashboard/events/add" passHref>
                      <DropdownMenuItem className="cursor-pointer rounded-xl h-10 md:h-11 gap-3 font-bold text-[10px] md:text-xs hover:bg-[#B8F34A] hover:text-[#101B2B] transition-colors">
                        <Calendar className="h-4 w-4" /> Nouvel Événement
                      </DropdownMenuItem>
                    </Link>
                  </DropdownMenuContent>
                </DropdownMenu>

                <NotificationCenter />
                <ThemeToggle />
                
                <div className="hidden md:block h-10 w-px bg-white/5 mx-2"></div>
                
                <Avatar className="h-8 w-8 md:h-10 md:w-10 border-2 border-[#B8F34A]/50">
                   <AvatarImage src={mounted ? (userPhoto || undefined) : undefined} />
                   <AvatarFallback className="bg-[#17263A] text-white text-[10px]">{adminName.charAt(0)}</AvatarFallback>
                </Avatar>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-2 md:p-8 scrollbar-premium bg-[#0B1220]">
            <div className="max-w-7xl mx-auto pb-6 md:pb-20">
                {children}
            </div>
        </main>
      </div>
    </div>
  );
}