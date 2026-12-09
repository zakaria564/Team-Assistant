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

// Helper pour normaliser les chaînes (retrait accents, minuscules, conversion string)
const normalize = (str: any) => 
    String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function FamiliesPage() {
    const [user] = useAuthState(auth);
    const [guardians, setGuardians] = useState<Guardian[]>([]);
    const [playersCountMap, setPlayersCountMap] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [guardianToDelete, setGuardianToDelete] = useState<Guardian | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        if (!user) return;
        setLoading(true);
        
        // Listen to Guardians
        const qGuardians = query(collection(db, "guardians"), where("userId", "==", user.uid));
        const unsubGuardians = onSnapshot(qGuardians, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Guardian));
            setGuardians(data);
            setLoading(false);
        });

        // Listen to Players to count children per guardian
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

    const filteredGuardians = useMemo(() => {
        const term = normalize(searchTerm);
        if (!term) return guardians;

        // On découpe la recherche en mots pour permettre de mixer les critères
        const searchWords = term.split(/\s+/).filter(w => w.length > 0);

        return guardians.filter(g => {
            const searchableFields = [
                normalize(g.firstName),
                normalize(g.lastName),
                normalize(`${g.firstName} ${g.lastName}`),
                normalize(g.phone),
                normalize(g.cin),
                normalize(g.email),
                normalize(g.whatsapp),
                normalize(g.address)
            ];

            // Chaque mot saisi doit se retrouver dans au moins un des champs
            return searchWords.every(word => 
                searchableFields.some(field => field.includes(word))
            );
        });
    }, [guardians, searchTerm]);

    const handleDelete = async () => {
        if (!guardianToDelete) return;
        try {
            await deleteDoc(doc(db, "guardians", guardianToDelete.id));
            toast({ title: "Dossier familial supprimé" });
        } catch (e) {
            toast({ variant: "destructive", title: "Erreur lors de la suppression" });
        } finally {
            setGuardianToDelete(null);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[500px]">
            <Loader2 className="h-12 w-12 animate-spin text-[#B8F34A]" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Chargement des familles...</p>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Familles & Tuteurs</h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                        <span>Gestion des responsables légaux et de la fratrie.</span>
                    </div>
                </div>
                <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl">
                    <Link href="/dashboard/players/add">
                        <PlusCircle className="mr-3 h-5 w-5" /> NOUVELLE FAMILLE
                    </Link>
                </Button>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="flex-1 w-full">
                    <Select value={searchTerm} onValueChange={setSearchTerm}>
                        <SelectTrigger className="h-14 bg-[#111C2E] border-none rounded-2xl text-white font-bold focus:ring-primary">
                            <SelectValue placeholder="Sélectionner une famille dans la liste..." />
                        </SelectTrigger>
                        <SelectContent className="bg-[#111C2E] border-white/10 text-white max-h-[400px]">
                            <SelectItem value=" ">Toutes les familles</SelectItem>
                            {guardians
                                .sort((a, b) => a.lastName.localeCompare(b.lastName))
                                .map((g) => (
                                    <SelectItem key={g.id} value={`${g.firstName} ${g.lastName}`}>
                                        <div className="flex items-center gap-2">
                                            <span className="font-black uppercase">{g.lastName}</span>
                                            <span>{g.firstName}</span>
                                            <span className="text-[10px] opacity-40 ml-2 font-mono">({g.cin || 'SANS CIN'})</span>
                                        </div>
                                    </SelectItem>
                                ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGuardians.length > 0 ? filteredGuardians.map((g) => (
                    <div key={g.id} className="relative group">
                        <Link href={`/dashboard/families/${g.id}`} className="block h-full">
                            <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 hover:border-[#B8F34A]/30 transition-all shadow-xl relative overflow-hidden h-full">
                                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                                    <Home className="h-24 w-24 text-white" />
                                </div>
                                
                                <div className="flex items-center gap-6 mb-8">
                                    <Avatar className="h-16 w-16 border-4 border-white/5 shadow-2xl">
                                        <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">
                                            {g.lastName?.charAt(0) || '?'}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <h3 className="text-xl font-black uppercase tracking-tighter italic text-white leading-none mb-1 group-hover:text-primary transition-colors">
                                            {g.firstName} {g.lastName}
                                        </h3>
                                        <div className="flex items-center gap-2">
                                            <Badge className="bg-white/5 text-slate-400 border-none text-[8px] font-black uppercase px-2 h-5">
                                                TUTEUR RÉFÉRENT
                                            </Badge>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 text-slate-400">
                                        <div className="h-8 w-8 rounded-xl bg-white/5 flex items-center justify-center text-primary">
                                            <Users className="h-4 w-4" />
                                        </div>
                                        <span className="text-xs font-bold uppercase tracking-widest">
                                            {playersCountMap[g.id] || 0} Enfant(s) inscrit(s)
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-slate-400">
                                        <div className="h-8 w-8 rounded-xl bg-white/5 flex items-center justify-center">
                                            <Phone className="h-4 w-4" />
                                        </div>
                                        <span className="text-xs font-mono font-bold tracking-tighter">
                                            {g.phone}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-slate-400">
                                        <div className="h-8 w-8 rounded-xl bg-white/5 flex items-center justify-center">
                                            <Fingerprint className="h-4 w-4" />
                                        </div>
                                        <span className="text-[10px] font-black uppercase tracking-widest">
                                            CIN : {g.cin}
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                                    <span className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">VOIR LE DOSSIER</span>
                                    <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-500 group-hover:bg-primary group-hover:text-[#0B1220] transition-all">
                                        <ChevronRight className="h-5 w-5" />
                                    </div>
                                </div>
                            </div>
                        </Link>
                        
                        <div className="absolute top-6 right-6 z-30">
                            <Button 
                                variant="destructive" 
                                size="icon" 
                                className="h-10 w-10 rounded-xl shadow-lg border-2 border-white/10 hover:scale-110 transition-transform"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setGuardianToDelete(g);
                                }}
                            >
                                <Trash2 className="h-5 w-5" />
                            </Button>
                        </div>
                    </div>
                )) : (
                    <div className="col-span-full py-32 text-center opacity-20">
                        <Home className="h-24 w-24 mx-auto mb-6 text-white" />
                        <p className="text-2xl font-black uppercase italic tracking-tighter text-white">
                            {searchTerm ? "Aucun tuteur correspondant" : "Aucune famille enregistrée"}
                        </p>
                    </div>
                )}
            </div>

            <AlertDialog open={!!guardianToDelete} onOpenChange={(o) => !o && setGuardianToDelete(null)}>
                <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10 bg-[#111C2E]">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-3xl font-black uppercase tracking-tighter italic text-red-600">Confirmation de Suppression</AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-400 font-bold text-base mt-4">
                            Voulez-vous vraiment supprimer le tuteur <span className="text-white font-black">{guardianToDelete?.firstName} {guardianToDelete?.lastName}</span> ? 
                            <br /><br />
                            <span className="text-red-400/80 text-xs italic">Note : Cela ne supprimera pas les dossiers des enfants, mais ils ne seront plus liés à ce tuteur.</span>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-10 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-white/5 text-white border-none hover:bg-white/10">Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDelete}
                            className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] border-none shadow-xl shadow-red-500/20"
                        >
                            Confirmer la suppression
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
