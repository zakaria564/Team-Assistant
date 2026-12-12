"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
    Home, 
    PlusCircle, 
    Search, 
    MoreHorizontal, 
    Trash2, 
    FileText, 
    Loader2, 
    Users, 
    Phone,
    Fingerprint,
    ChevronRight,
    ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { 
    DropdownMenu, 
    DropdownMenuTrigger, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuLabel, 
    DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, deleteDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";

interface Guardian {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    cin: string;
    email: string;
    address: string;
    whatsapp?: string;
}

const normalize = (str: any) => 
    String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function FamiliesPage() {
    const [user] = useAuthState(auth);
    const [guardians, setGuardians] = useState<Guardian[]>([]);
    const [playersCountMap, setPlayersCountMap] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [selectedFamilyId, setSelectedFamilyId] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
    const [guardianToDelete, setGuardianToDelete] = useState<Guardian | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        if (!user) return;
        setLoading(true);
        
        const qGuardians = query(collection(db, "guardians"), where("userId", "==", user.uid));
        const unsubGuardians = onSnapshot(qGuardians, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Guardian));
            setGuardians(data);
            setLoading(false);
        }, (error) => {
            console.error("Firestore Error:", error);
            setLoading(false);
        });

        const qPlayers = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubPlayers = onSnapshot(qPlayers, (snap) => {
            const counts: Record<string, number> = {};
            snap.docs.forEach(d => {
                const gid = d.data().guardianId;
                if (gid) counts[gid] = (counts[gid] || 0) + 1;
            });
            setPlayersCountMap(counts);
        });

        return () => { unsubGuardians(); unsubPlayers(); };
    }, [user]);

    const displayedGuardians = useMemo(() => {
        let results = guardians;
        
        if (selectedFamilyId !== "all") {
            results = results.filter(g => g.id === selectedFamilyId);
        }

        const term = normalize(searchTerm);
        if (term) {
            const searchWords = term.split(/\s+/).filter(w => w.length > 0);
            results = results.filter(g => {
                const searchableText = `${normalize(g.firstName)} ${normalize(g.lastName)} ${normalize(g.cin)} ${normalize(g.phone)} ${normalize(g.email)}`;
                return searchWords.every(word => searchableText.includes(word));
            });
        }

        return results.sort((a, b) => (a.lastName || "").localeCompare(b.lastName || ""));
    }, [guardians, selectedFamilyId, searchTerm]);

    const handleDelete = async () => {
        if (!guardianToDelete) return;
        try {
            await deleteDoc(doc(db, "guardians", guardianToDelete.id));
            toast({ title: "Dossier supprimé" });
            if (selectedFamilyId === guardianToDelete.id) setSelectedFamilyId("all");
        } catch (e) {
            toast({ variant: "destructive", title: "Erreur" });
        } finally {
            setGuardianToDelete(null);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[400px]">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
                <div className="space-y-2">
                    <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Familles & Tuteurs</h1>
                    <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Base de données des parents.</span>
                    </div>
                </div>
                <Button asChild className="bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-12 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[9px] md:text-[10px] shadow-2xl">
                    <Link href="/dashboard/players/add">
                        <PlusCircle className="mr-2 h-4 w-4" /> NOUVELLE FAMILLE
                    </Link>
                </Button>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6">
                <div className="w-full md:flex-[2]">
                    <Select value={selectedFamilyId} onValueChange={setSelectedFamilyId}>
                        <SelectTrigger className="h-12 md:h-14 bg-card border-border rounded-xl md:rounded-2xl text-foreground font-bold shadow-sm">
                            <SelectValue placeholder="Choisir une famille..." />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border text-foreground max-h-[400px]">
                            <SelectItem value="all" className="font-black italic">Toutes les familles ({guardians.length})</SelectItem>
                            {guardians
                                .sort((a, b) => (a.lastName || "").localeCompare(b.lastName || ""))
                                .map((g) => (
                                    <SelectItem key={g.id} value={g.id}>
                                        <span className="font-black uppercase pr-2">{g.lastName}</span> {g.firstName}
                                    </SelectItem>
                                ))}
                        </SelectContent>
                    </Select>
                </div>
                
                <div className="w-full md:flex-1 relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input 
                        placeholder="Rechercher..." 
                        className="pl-12 h-12 md:h-14 bg-card border-border rounded-xl md:rounded-2xl text-foreground font-bold shadow-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {displayedGuardians.length > 0 ? displayedGuardians.map((g) => (
                    <div key={g.id} className="relative h-full">
                        <div className="bg-card p-6 md:p-8 rounded-[32px] md:rounded-[40px] border border-border hover:border-primary/30 transition-all shadow-xl h-full flex flex-col">
                            <div className="flex-1 flex flex-col group">
                                <div className="flex items-center gap-4 md:gap-6 mb-6 md:mb-8">
                                    <Avatar className="h-12 w-12 md:h-16 md:w-16 border-2 border-border/50">
                                        <AvatarFallback className="bg-primary/10 text-primary font-black md:text-xl italic">
                                            {g.lastName?.charAt(0)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <Link href={`/dashboard/families/${g.id}`}>
                                            <h3 className="text-lg md:text-xl font-black uppercase tracking-tight italic text-foreground leading-none mb-1 truncate group-hover:text-primary transition-colors pr-2">
                                                {g.firstName} {g.lastName}
                                            </h3>
                                        </Link>
                                        <Badge className="bg-secondary text-muted-foreground border-none text-[7px] md:text-[8px] font-black uppercase h-5">TUTEUR</Badge>
                                    </div>
                                </div>

                                <div className="space-y-4 flex-1">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <Users className="h-4 w-4 text-primary shrink-0" />
                                        <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">
                                            {playersCountMap[g.id] || 0} Enfant(s)
                                        </span>
                                    </div>
                                    <a href={`tel:${g.phone}`} className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors group/tel">
                                        <Phone className="h-4 w-4 shrink-0 group-hover/tel:scale-110 transition-transform" />
                                        <span className="text-[10px] md:text-xs font-mono font-bold truncate group-hover/tel:underline">{g.phone}</span>
                                    </a>
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <Fingerprint className="h-4 w-4 shrink-0" />
                                        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest truncate">CIN : {g.cin}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 md:mt-8 pt-4 md:pt-6 border-t border-border flex items-center justify-between">
                                <span className="text-[8px] md:text-[9px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-muted-foreground pr-2">DOSSIER COMPLET</span>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10 rounded-xl md:rounded-2xl bg-secondary hover:bg-muted text-muted-foreground">
                                            <MoreHorizontal className="h-4 w-4 md:h-5 md:w-5" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-52 p-2 rounded-2xl bg-card border-border shadow-2xl">
                                        <DropdownMenuLabel className="text-[9px] font-black uppercase tracking-widest text-slate-500 px-3 py-2">Actions Dossier</DropdownMenuLabel>
                                        <Link href={`/dashboard/families/${g.id}`} passHref>
                                            <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs">
                                                <FileText className="h-4 w-4 text-primary" /> Consulter Dossier
                                            </DropdownMenuItem>
                                        </Link>
                                        <DropdownMenuSeparator className="bg-border" />
                                        <DropdownMenuItem 
                                            className="text-red-500 focus:bg-red-500/10 font-black cursor-pointer rounded-xl h-10 gap-3 text-xs"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setGuardianToDelete(g);
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4" /> Supprimer Dossier
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>
                    </div>
                )) : (
                    <div className="col-span-full py-24 text-center opacity-20">
                        <Home className="h-16 w-16 mx-auto mb-4" />
                        <p className="text-sm font-black uppercase tracking-widest text-foreground pr-2">Aucune famille trouvée</p>
                    </div>
                )}
            </div>

            <AlertDialog open={!!guardianToDelete} onOpenChange={(o) => !o && setGuardianToDelete(null)}>
                <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8 md:p-10 bg-card">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-2xl md:text-3xl font-black uppercase tracking-tight italic text-red-600 leading-none pr-2">Supprimer ?</AlertDialogTitle>
                        <AlertDialogDescription className="text-muted-foreground font-bold text-sm md:text-base mt-4">
                            Supprimer le tuteur <span className="text-foreground font-black">{guardianToDelete?.firstName} {guardianToDelete?.lastName}</span> ? Cette action est irréversible.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-8 md:mt-10 gap-3">
                        <AlertDialogCancel className="h-12 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-8 font-black uppercase text-[10px] bg-secondary text-foreground border-none">Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white h-12 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-8 md:px-10 font-black uppercase text-[10px] border-none">Confirmer</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}