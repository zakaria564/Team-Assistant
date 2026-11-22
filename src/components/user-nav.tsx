"use client";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, User, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { useAuthState } from 'react-firebase-hooks/auth';
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Skeleton } from "./ui/skeleton";
import { doc, onSnapshot } from "firebase/firestore";

export function UserNav() {
  const [user, loading] = useAuthState(auth);
  const router = useRouter();
  const [userPhotoUrl, setUserPhotoUrl] = useState<string | null>(null);
  const [clubName, setClubName] = useState("Team Manager Pro");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (loading || !user) return;
    const unsub = onSnapshot(doc(db, "clubs", user.uid), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        setUserPhotoUrl(data.adminPhotoUrl || data.logoUrl || null);
        setClubName(data.clubName || "Team Manager Pro");
      }
    });
    return () => unsub();
  }, [user, loading]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  // Prevent hydration mismatch by rendering skeleton until mounted
  if (!mounted || loading) return <Skeleton className="h-10 w-10 rounded-full" />;
  if (!user) return null;

  const userInitial = user?.displayName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "A";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full ring-2 ring-primary/20 hover:ring-primary transition-all p-0 overflow-hidden shadow-md">
          <Avatar className="h-full w-full border-none">
            <AvatarImage src={userPhotoUrl || undefined} alt="Profile" className="object-cover" />
            <AvatarFallback className="bg-sidebar text-sidebar-foreground font-black">{userInitial}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64 p-2 rounded-2xl shadow-2xl border-none glass-card" align="end" forceMount>
        <DropdownMenuLabel className="font-normal p-4">
          <div className="flex flex-col space-y-2">
            <div className="flex items-center gap-2">
                <p className="text-sm font-black uppercase tracking-tighter leading-none">{user?.displayName || "Administrateur"}</p>
                <ShieldCheck className="h-3 w-3 text-primary" />
            </div>
            <p className="text-[10px] leading-none text-muted-foreground font-bold uppercase tracking-widest">{user?.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-muted/50" />
        <DropdownMenuGroup className="p-1">
           <Link href="/dashboard/settings" passHref>
            <DropdownMenuItem className="cursor-pointer rounded-xl h-11 focus:bg-primary focus:text-primary-foreground transition-all">
              <User className="mr-3 h-4 w-4" />
              <span className="font-bold text-xs uppercase tracking-widest">Mon Profil</span>
            </DropdownMenuItem>
          </Link>
          <Link href="/dashboard/settings" passHref>
            <DropdownMenuItem className="cursor-pointer rounded-xl h-11 focus:bg-primary focus:text-primary-foreground transition-all">
              <Settings className="mr-3 h-4 w-4" />
              <span className="font-bold text-xs uppercase tracking-widest">Paramètres Club</span>
            </DropdownMenuItem>
          </Link>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="bg-muted/50" />
        <div className="p-1">
            <DropdownMenuItem onClick={handleLogout} className="cursor-pointer rounded-xl h-11 text-destructive focus:bg-destructive focus:text-destructive-foreground transition-all">
                <LogOut className="mr-3 h-4 w-4" />
                <span className="font-black text-xs uppercase tracking-widest">Déconnexion</span>
            </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}