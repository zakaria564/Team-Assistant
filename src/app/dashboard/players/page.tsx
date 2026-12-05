
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    Users, 
    PlusCircle, 
    Search, 
    MoreHorizontal, 
    Trash2, 
    Pencil, 
    FileText, 
    Filter,
    ShieldCheck,
    Download,
    Loader2,
    AlertTriangle,
    RefreshCcw,
    Phone,
    UserCheck,
    Fingerprint
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, deleteDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Player {
  id: string;
  name: string;
  firstName: string;
  category: string;
  gender: "Masculin" | "Féminin";
  status: "Actif" | "Inactif" | "Suspendu" | "En attente";
  licenseNumber?: string;
  number?: number;
  tutorPhone?: string;
  guardianId?: string;
  photoUrl?: string;
  createdAt: any;
  professionalId?: string;
  lastRegistrationRef?: string;
}

export default function PlayersPage() {
    const [user] = useAuthState(auth);
    const [players, setPlayers] = useState<Player[]>([]);
    const [guardiansMap, setGuardiansMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [playerToDelete, setPlayerToDelete] = useState<Player | null>(null);
    const [mounted, setMounted] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        setMounted(true);
    }, []);

    const fetchPlayers = useCallback(() => {
        if (!user || !mounted) return;
        setLoading(true);
        setError(null);
        
        // Listen to Guardians to map IDs to phones
        const qG = query(collection(db, "guardians"), where("userId", "==", user.uid));
        const unsubG = onSnapshot(qG, (snap) => {
            const m: Record<string, string> = {};
            snap.docs.forEach(doc => {
                m[doc.id] = doc.data().phone;
            });
            setGuardiansMap(m);
        });

        const q = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubscribe = onSnapshot(q, 
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Player));
                setPlayers(data);
                setLoading(false);
                setError(null);
            },
            (err: any) => {
                console.error("Firestore Error:", err);
                setLoading(false);
                if (err.code === 'failed-precondition') {
                    setError("INDEX_REQUIRED");
                } else {
                    setError("Impossible de charger les données.");
                }
            }
        );

        return () => {
            unsubscribe();
            unsubG();
        };
    }, [user, mounted]);

    useEffect(() => {
        const unsub = fetchPlayers();
        return () => { if (unsub) unsub(); };
    }, [fetchPlayers]);

    const filteredPlayers = useMemo(() => {
        return players.filter(p => 
            p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.licenseNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.professionalId?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [players, searchTerm]);

    const handleDelete = async () => {
        if (!playerToDelete) return;
        try {
            await deleteDoc(doc(db, "players", playerToDelete.id));
            toast({ title: "Joueur supprimé" });
        } catch (e) {
            toast({ variant: "destructive", title: "Erreur" });
        } finally {
            setPlayerToDelete(null);
        }
    };

    if (!mounted || loading) return (
        <div className="flex flex-col items-center justify-center min-h-[500px]">
            <Loader2 className="h-12 w-12 animate-spin text-[#B8F34A]" />
        </div>
    );

    if (error === "INDEX_REQUIRED") return (
        <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-8 bg-[#111C2E] rounded-[32px] border-2 border-red-500/20">
            <AlertTriangle className="h-16 w-16 text-red-500 mb-6" />
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter mb-2">Indexation Requise</h2>
            <p className="text-[#64748B] max-w-md mb-8 font-bold">
                Firestore doit construire un index pour trier ces données. Cliquez sur le lien dans votre console Firebase ou patientez 5 minutes.
            </p>
            <Button onClick={() => fetchPlayers()} className="bg-[#B8F34A] text-[#101B2B] font-black uppercase px-10 h-14 rounded-2xl shadow-xl">
                <RefreshCcw className="mr-2 h-5 w-5" /> RÉESSAYER LA SYNCHRONISATION
            </Button>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Effectifs Sportifs</h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                        <span>Gestion administrative et technique des joueurs.</span>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <Button variant="outline" className="bg-[#111C2E] border-white/5 rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px] text-white hover:bg-[#17263A]">
                        <Download className="mr-3 h-5 w-5 text-[#B8F34A]" /> EXPORTER CARTES
                    </Button>
                    <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-[#B8F34A]/20">
                        <Link href="/dashboard/players/add">
                            <PlusCircle className="mr-3 h-5 w-5" /> NOUVEAU JOUEUR
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="flex items-center gap-4 mb-2">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                    <Input 
                        placeholder="Rechercher par nom, ID, licence..."
                        className="pl-12 h-14 bg-[#111C2E] border-none rounded-2xl text-white font-bold shadow-xl"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="bg-[#111C2E] rounded-[40px] overflow-hidden shadow-2xl border border-white/5">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-[#17263A] text-[#64748B] h-16">
                                <th className="pl-10 font-black uppercase text-[10px] tracking-[0.3em]">JOUEUR & RÉFÉRENCE</th>
                                <th className="font-black uppercase text-[10px] tracking-[0.3em]">GENRE</th>
                                <th className="font-black uppercase text-[10px] tracking-[0.3em]">CATÉGORIE</th>
                                <th className="font-black uppercase text-[10px] tracking-[0.3em]">LICENCE</th>
                                <th className="font-black uppercase text-[10px] tracking-[0.3em]">TUTEUR</th>
                                <th className="pr-10 text-right font-black uppercase text-[10px] tracking-[0.3em]">STATUT</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredPlayers.length > 0 ? filteredPlayers.map((player) => (
                                <tr key={player.id} className="group hover:bg-white/5 transition-colors h-24">
                                    <td className="pl-10">
                                        <div className="flex items-center gap-6">
                                            <div className="relative">
                                                <Avatar className="h-16 w-16 border-4 border-[#17263A] ring-2 ring-white/5 shadow-xl">
                                                    <AvatarImage src={player.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-[#B8F34A]/10 text-[#B8F34A] font-black text-xl italic">
                                                        {player.name.charAt(0)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="absolute -top-1 -right-1 bg-primary text-[#101B2B] border-2 border-[#111C2E] text-[9px] font-black h-6 w-6 rounded-full flex items-center justify-center shadow-lg">
                                                    #{player.number || '--'}
                                                </div>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="font-black text-white uppercase tracking-tighter text-lg leading-none mb-1 group-hover:text-[#B8F34A]">
                                                    {player.firstName} {player.name}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[9px] text-[#B8F34A] font-black uppercase tracking-[0.2em] bg-[#B8F34A]/5 px-1.5 rounded">{player.professionalId || "ID-N/A"}</span>
                                                    <span className="text-[9px] text-[#64748B] font-black uppercase tracking-[0.1em]">{player.lastRegistrationRef || "INS-N/A"}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <span className="text-[11px] font-black uppercase tracking-widest text-[#64748B] italic">
                                            {player.gender}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="text-[11px] font-black uppercase tracking-widest text-[#B8F34A] bg-[#B8F34A]/5 px-4 py-1.5 rounded-full border border-[#B8F34A]/20">
                                            {player.category}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="flex items-center gap-3 text-slate-400">
                                            <ShieldCheck className="h-4 w-4" />
                                            <span className="text-xs font-black uppercase tracking-widest">{player.licenseNumber || 'N/A'}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="bg-[#17263A] text-white px-4 py-2 rounded-full font-black text-xs tracking-tighter w-fit shadow-md">
                                            { (player.guardianId && guardiansMap[player.guardianId]) || player.tutorPhone || 'Non renseigné' }
                                        </div>
                                    </td>
                                    <td className="pr-10 text-right">
                                        <div className="flex items-center justify-end gap-6">
                                            <div className="bg-transparent border-2 border-[#B8F34A] text-[#B8F34A] font-black uppercase text-[10px] px-6 py-1.5 rounded-full shadow-sm">
                                                {player.status}
                                            </div>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white/10">
                                                        <MoreHorizontal className="h-6 w-6 text-slate-400" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-56 p-3 rounded-3xl border-none shadow-2xl bg-[#111C2E]">
                                                    <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-[#64748B] mb-2 px-3">Options Joueur</DropdownMenuLabel>
                                                    <Link href={`/dashboard/players/${player.id}`} passHref>
                                                        <DropdownMenuItem className="cursor-pointer rounded-2xl h-12 gap-4 font-bold text-xs text-white focus:bg-[#B8F34A] focus:text-[#101B2B]">
                                                            <FileText className="h-5 w-5 text-[#B8F34A] group-focus:text-inherit" /> Consulter Fiche
                                                        </DropdownMenuItem>
                                                    </Link>
                                                    <Link href={`/dashboard/players/${player.id}/edit`} passHref>
                                                        <DropdownMenuItem className="cursor-pointer rounded-2xl h-12 gap-4 font-bold text-xs text-white focus:bg-[#B8F34A] focus:text-[#101B2B]">
                                                            <Pencil className="h-5 w-5 text-[#B8F34A] group-focus:text-inherit" /> Modifier Profil
                                                        </DropdownMenuItem>
                                                    </Link>
                                                    <DropdownMenuSeparator className="my-2 bg-white/5" />
                                                    <DropdownMenuItem 
                                                        className="text-red-600 focus:bg-red-500/10 focus:text-red-600 cursor-pointer rounded-2xl h-12 gap-4 font-black text-xs"
                                                        onClick={() => setPlayerToDelete(player)}
                                                    >
                                                        <Trash2 className="h-5 w-5" /> Supprimer
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="h-64 text-center">
                                        <div className="flex flex-col items-center gap-4 opacity-20">
                                            <Users className="h-20 w-20 text-[#64748B]" />
                                            <p className="text-xl font-black uppercase italic tracking-tighter text-white">Aucun joueur enregistré</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <AlertDialog open={!!playerToDelete} onOpenChange={() => setPlayerToDelete(null)}>
                <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10 bg-[#111C2E]">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-3xl font-black uppercase tracking-tighter italic text-red-600">Confirmation Finale</AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-400 font-bold text-base mt-4">
                            Êtes-vous certain de vouloir supprimer la fiche de <span className="text-white font-black">{playerToDelete?.firstName} {playerToDelete?.name}</span> ? Cette action est irréversible.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-10 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-white/5 text-white border-none">Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] border-none shadow-xl shadow-red-500/20">
                            Supprimer Définitivement
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
