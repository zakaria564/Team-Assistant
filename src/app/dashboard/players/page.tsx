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
    ShieldCheck,
    Download,
    Loader2,
    AlertTriangle,
    RefreshCcw,
    Fingerprint,
    User,
    VenetianMask,
    Phone,
    Shield
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  positionMain?: string;
}

const normalize = (str: any) => 
    String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function PlayersPage() {
    const [user] = useAuthState(auth);
    const [players, setPlayers] = useState<Player[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [genderFilter, setGenderFilter] = useState("all");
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
                if (err.code === 'failed-precondition') setError("INDEX_REQUIRED");
                else setError("Impossible de charger les données.");
            }
        );

        return () => unsubscribe();
    }, [user, mounted]);

    useEffect(() => {
        const unsub = fetchPlayers();
        return () => { if (unsub) unsub(); };
    }, [fetchPlayers]);

    const filteredPlayers = useMemo(() => {
        let results = players;

        if (genderFilter !== "all") {
            results = results.filter(p => p.gender === (genderFilter === "male" ? "Masculin" : "Féminin"));
        }

        const term = normalize(searchTerm);
        if (!term) return results;

        const searchWords = term.split(/\s+/).filter(w => w.length > 0);

        return results.filter(p => {
            const searchableFields = [
                normalize(p.firstName),
                normalize(p.name),
                normalize(`${p.firstName} ${p.name}`),
                normalize(p.professionalId),
                normalize(p.licenseNumber),
                normalize(p.category),
                normalize(p.number)
            ];

            return searchWords.every(word => 
                searchableFields.some(field => field.includes(word))
            );
        });
    }, [players, searchTerm, genderFilter]);

    const counts = useMemo(() => ({
        total: players.length,
        male: players.filter(p => p.gender === "Masculin").length,
        female: players.filter(p => p.gender === "Féminin").length
    }), [players]);

    const handleDelete = async () => {
        if (!playerToDelete) return;
        try {
            await deleteDoc(doc(db, "players", playerToDelete.id));
            toast({ title: "Joueur supprimé" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
        finally { setPlayerToDelete(null); }
    };

    if (!mounted || loading) return (
        <div className="flex flex-col items-center justify-center min-h-[400px]">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
    );

    return (
        <div className="space-y-4 md:space-y-10 animate-in fade-in duration-700 px-1 md:px-0">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-8">
                <div className="space-y-1 md:space-y-2">
                    <h1 className="text-2xl md:text-5xl font-black uppercase tracking-tighter italic text-foreground leading-none">Effectifs Sportifs</h1>
                    <div className="text-muted-foreground font-bold text-[8px] md:text-sm flex items-center gap-2 md:gap-3">
                        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                        <span>Pilotage technique du club.</span>
                    </div>
                </div>
                <div className="flex items-center gap-2 md:gap-3">
                    <Button variant="outline" className="flex-1 md:flex-none bg-card border-border rounded-xl h-10 md:h-14 px-3 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-foreground">
                        <Download className="mr-1.5 md:mr-2 h-3.5 w-3.5 text-primary" /> EXPORTER
                    </Button>
                    <Button asChild className="flex-1 md:flex-none bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl h-10 md:h-14 px-4 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl">
                        <Link href="/dashboard/players/add"><PlusCircle className="mr-1.5 md:mr-2 h-3.5 w-3.5" /> NOUVEAU</Link>
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="all" onValueChange={setGenderFilter} className="w-full">
                <div className="overflow-x-auto scrollbar-none mb-4 md:mb-6">
                    <TabsList className="bg-card border border-border h-12 md:h-16 p-1 rounded-xl md:rounded-3xl w-max min-w-full sm:min-w-0">
                        <TabsTrigger value="all" className="rounded-lg md:rounded-2xl font-black uppercase text-[7px] md:text-[10px] tracking-widest px-3 md:px-8 h-full data-[state=active]:bg-secondary data-[state=active]:text-foreground">
                            TOUS ({counts.total})
                        </TabsTrigger>
                        <TabsTrigger value="male" className="rounded-lg md:rounded-2xl font-black uppercase text-[7px] md:text-[10px] tracking-widest px-3 md:px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                            MASCULIN ({counts.male})
                        </TabsTrigger>
                        <TabsTrigger value="female" className="rounded-lg md:rounded-2xl font-black uppercase text-[7px] md:text-[10px] tracking-widest px-3 md:px-8 h-full data-[state=active]:bg-pink-600 data-[state=active]:text-white">
                            FÉMININ ({counts.female})
                        </TabsTrigger>
                    </TabsList>
                </div>

                <div className="flex items-center gap-4 mb-4 md:mb-8">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Rechercher athlète..." 
                            className="pl-10 h-11 md:h-14 bg-card border-border rounded-xl md:rounded-2xl text-[10px] md:text-sm font-bold text-foreground shadow-xl" 
                            value={searchTerm} 
                            onChange={(e) => setSearchTerm(e.target.value)} 
                        />
                    </div>
                </div>

                {/* Desktop Table View */}
                <div className="hidden lg:block bg-card rounded-[40px] overflow-hidden shadow-2xl border border-border">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-secondary text-muted-foreground h-16">
                                    <th className="pl-10 font-black uppercase text-[10px] tracking-[0.3em]">JOUEUR</th>
                                    <th className="font-black uppercase text-[10px] tracking-[0.3em]">CATÉGORIE</th>
                                    <th className="font-black uppercase text-[10px] tracking-[0.3em]">LICENCE</th>
                                    <th className="font-black uppercase text-[10px] tracking-[0.3em]">INSCRIPTION</th>
                                    <th className="pr-10 text-right font-black uppercase text-[10px] tracking-[0.3em]">STATUT</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredPlayers.length > 0 ? filteredPlayers.map((player) => (
                                    <tr key={player.id} className="group hover:bg-muted/30 transition-colors h-24">
                                        <td className="pl-10">
                                            <div className="flex items-center gap-6">
                                                <div className="relative shrink-0">
                                                    <Avatar className="h-16 w-16 border-4 border-background ring-2 ring-border shadow-xl">
                                                        <AvatarImage src={player.photoUrl} className="object-cover" />
                                                        <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">{player.name?.charAt(0) || '?'}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="absolute -top-1 -right-1 bg-primary text-primary-foreground border-2 border-card text-[9px] font-black h-6 w-6 rounded-full flex items-center justify-center">#{player.number || '--'}</div>
                                                </div>
                                                <div className="flex flex-col min-w-0">
                                                    <span className="font-black text-foreground uppercase tracking-tighter text-lg leading-none truncate group-hover:text-primary">{player.firstName} {player.name}</span>
                                                    <span className="text-[9px] text-primary font-black uppercase tracking-[0.2em]">{player.professionalId || "JOU-PENDING"}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td><span className="text-[11px] font-black uppercase text-primary bg-primary/5 px-4 py-1.5 rounded-full border border-primary/20">{player.category}</span></td>
                                        <td><div className="flex items-center gap-2 text-muted-foreground"><ShieldCheck className="h-4 w-4" /><span className="text-xs font-black uppercase">{player.licenseNumber || 'N/A'}</span></div></td>
                                        <td><span className="text-[9px] text-muted-foreground font-black uppercase">{player.lastRegistrationRef || "---"}</span></td>
                                        <td className="pr-10 text-right">
                                            <div className="flex items-center justify-end gap-4">
                                                <Badge variant="outline" className="text-[10px] font-black uppercase px-4 py-1 rounded-full border-2 border-primary text-primary">{player.status}</Badge>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted"><MoreHorizontal className="h-6 w-6 text-muted-foreground" /></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card">
                                                        <Link href={`/dashboard/players/${player.id}`} passHref><DropdownMenuItem className="cursor-pointer rounded-xl h-11 gap-3 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground"><FileText className="h-4 w-4" /> Consulter</DropdownMenuItem></Link>
                                                        <Link href={`/dashboard/players/${player.id}/edit`} passHref><DropdownMenuItem className="cursor-pointer rounded-xl h-11 gap-3 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground"><Pencil className="h-4 w-4" /> Modifier</DropdownMenuItem></Link>
                                                        <DropdownMenuSeparator className="bg-border" />
                                                        <DropdownMenuItem className="text-red-500 cursor-pointer rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10" onClick={() => setPlayerToDelete(player)}><Trash2 className="h-4 w-4" /> Supprimer</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr><td colSpan={5} className="h-64 text-center opacity-20"><Users className="h-20 w-20 mx-auto mb-4" /><p className="text-xl font-black uppercase italic tracking-tighter text-foreground">Aucun athlète</p></td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Mobile/Tablet Compact Card View */}
                <div className="lg:hidden space-y-2 md:space-y-4">
                    {filteredPlayers.length > 0 ? filteredPlayers.map((player) => (
                        <div key={player.id} className="bg-card p-3 md:p-4 rounded-xl md:rounded-3xl border border-border space-y-3 shadow-xl">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                    <div className="relative shrink-0">
                                        <Avatar className="h-11 w-11 md:h-14 md:w-14 border-2 border-background ring-1 ring-border">
                                            <AvatarImage src={player.photoUrl} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary font-black italic text-xs md:text-sm">{player.name?.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <div className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[7px] md:text-[8px] font-black h-4.5 w-4.5 md:h-5 md:w-5 rounded-full flex items-center justify-center border border-card">#{player.number || '--'}</div>
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-black text-foreground uppercase italic tracking-tighter truncate leading-none mb-0.5 md:mb-1 text-[11px] md:text-[13px]">{player.firstName} {player.name}</h3>
                                        <div className="flex items-center gap-1.5">
                                            <Badge className="bg-muted text-primary border-none text-[6px] md:text-[8px] font-black h-4 md:h-5">{player.category}</Badge>
                                            <span className="text-[6px] md:text-[8px] text-muted-foreground font-black uppercase tracking-widest truncate">{player.professionalId}</span>
                                        </div>
                                    </div>
                                </div>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl bg-muted/30 shrink-0"><MoreHorizontal className="h-4 w-4 text-muted-foreground" /></Button></DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-52 md:w-56 p-2 rounded-2xl bg-card border-border">
                                        <Link href={`/dashboard/players/${player.id}`} passHref><DropdownMenuItem className="h-10 md:h-12 rounded-lg md:rounded-xl gap-3 font-bold text-[10px] md:text-xs text-foreground focus:bg-primary focus:text-primary-foreground"><FileText className="h-4 w-4" /> Voir Profil</DropdownMenuItem></Link>
                                        <Link href={`/dashboard/players/${player.id}/edit`} passHref><DropdownMenuItem className="h-10 md:h-12 rounded-lg md:rounded-xl gap-3 font-bold text-[10px] md:text-xs text-foreground focus:bg-primary focus:text-primary-foreground"><Pencil className="h-4 w-4" /> Modifier</DropdownMenuItem></Link>
                                        <DropdownMenuSeparator className="bg-border" />
                                        <DropdownMenuItem className="h-10 md:h-12 rounded-lg md:rounded-xl gap-3 font-black text-[10px] md:text-xs text-red-500 focus:bg-red-500/10" onClick={() => setPlayerToDelete(player)}><Trash2 className="h-4 w-4" /> Supprimer</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            <div className="grid grid-cols-2 gap-2 pt-2 md:pt-3 border-t border-border">
                                <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                                    <Shield className="h-2.5 w-2.5 md:h-3 md:w-3 text-primary shrink-0" />
                                    <span className="text-[7px] md:text-[9px] font-bold uppercase truncate">{player.positionMain || "JOUEUR"}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-muted-foreground justify-end">
                                    <div className={cn("h-1 w-1 md:h-1.5 md:w-1.5 rounded-full shrink-0", player.status === 'Actif' ? "bg-emerald-500" : "bg-red-500")} />
                                    <span className="text-[7px] md:text-[9px] font-black uppercase">{player.status}</span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="py-16 text-center opacity-20"><Users className="h-12 w-12 md:h-16 md:w-16 mx-auto mb-4" /><p className="text-[10px] md:text-sm font-black uppercase tracking-widest text-foreground">Aucun résultat</p></div>
                    )}
                </div>
            </Tabs>

            <AlertDialog open={!!playerToDelete} onOpenChange={(o) => !o && setPlayerToDelete(null)}>
                <AlertDialogContent className="rounded-2xl md:rounded-[32px] border-none shadow-2xl p-6 md:p-10 bg-card max-w-[90vw] md:max-w-lg mx-auto">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-xl md:text-3xl font-black uppercase tracking-tighter italic text-red-600 leading-none text-left">Supprimer ?</AlertDialogTitle>
                        <AlertDialogDescription className="text-muted-foreground font-bold text-[10px] md:text-base mt-2 md:mt-4 text-left leading-relaxed">Voulez-vous supprimer <span className="text-foreground font-black">{playerToDelete?.firstName} {playerToDelete?.name}</span> ? Cette action est irréversible.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-6 md:mt-10 gap-2 md:gap-3">
                        <AlertDialogCancel className="h-10 md:h-14 rounded-lg md:rounded-2xl px-4 md:px-8 font-black uppercase text-[8px] md:text-[10px] bg-muted text-foreground border-none hover:bg-muted/80">Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white h-10 md:h-14 rounded-lg md:rounded-2xl px-4 md:px-10 font-black uppercase text-[8px] md:text-[10px] border-none">Confirmer</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}