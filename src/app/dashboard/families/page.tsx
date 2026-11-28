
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
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, deleteDoc, getDocs } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

export default function FamiliesPage() {
    const [user] = useAuthState(auth);
    const [guardians, setGuardians] = useState<Guardian[]>([]);
    const [playersCountMap, setPlayersCountMap] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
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
        return guardians.filter(g => 
            `${g.firstName} ${g.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
            g.phone.includes(searchTerm) ||
            g.cin.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [guardians, searchTerm]);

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
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                    <Input 
                        placeholder="Rechercher par nom, téléphone, CIN..."
                        className="pl-12 h-14 bg-[#111C2E] border-none rounded-2xl text-white font-bold"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGuardians.length > 0 ? filteredGuardians.map((g) => (
                    <Link key={g.id} href={`/dashboard/families/${g.id}`}>
                        <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 hover:border-[#B8F34A]/30 transition-all group shadow-xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                                <Home className="h-24 w-24 text-white" />
                            </div>
                            
                            <div className="flex items-center gap-6 mb-8">
                                <Avatar className="h-16 w-16 border-4 border-white/5 shadow-2xl">
                                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">
                                        {g.lastName.charAt(0)}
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
                )) : (
                    <div className="col-span-full py-32 text-center opacity-20">
                        <Home className="h-24 w-24 mx-auto mb-6 text-white" />
                        <p className="text-2xl font-black uppercase italic tracking-tighter text-white">
                            {searchTerm ? "Aucun tuteur correspondant" : "Aucune famille enregistrée"}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
