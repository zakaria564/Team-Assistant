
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
    VenetianMask,
    UserCheck,
    Download,
    Loader2,
    ClipboardList,
    AlertTriangle,
    RefreshCcw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  category: string;
  gender: "Masculin" | "Féminin";
  status: "Actif" | "Inactif" | "Suspendu" | "En attente";
  licenseNumber?: string;
  number?: number;
  tutorPhone?: string;
  photoUrl?: string;
  createdAt: any;
}

const toTitleCase = (str: string) => {
  if (!str) return '';
  return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

const getStatusBadge = (status: Player['status']) => {
    switch (status) {
        case 'Actif': return <Badge className="bg-green-100 text-green-800 border-green-300">Actif</Badge>;
        case 'Inactif': return <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-300">Inactif</Badge>;
        case 'Suspendu': return <Badge variant="destructive" className="animate-pulse">Suspendu</Badge>;
        case 'En attente': return <Badge className="bg-orange-100 text-orange-800 border-orange-300">En attente</Badge>;
        default: return null;
    }
};

export default function PlayersPage() {
    const [user, loadingUser] = useAuthState(auth);
    const [players, setPlayers] = useState<Player[]>([]);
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
        
        const q = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubscribe = onSnapshot(q, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Player));
            setPlayers(data);
            setLoading(false);
            setError(null);
        }, (err) => {
            console.error("Firestore Error (Players):", err);
            setLoading(false);
            if (err.code === 'failed-precondition') {
                setError("Indexation Firestore nécessaire. Veuillez réessayer dans un instant.");
            } else {
                setError("Erreur de synchronisation avec la base de données.");
            }
        });
        return unsubscribe;
    }, [user, mounted]);

    useEffect(() => {
        const unsub = fetchPlayers();
        return () => { if (unsub) unsub(); };
    }, [fetchPlayers]);

    const filteredPlayers = useMemo(() => {
        return players.filter(p => 
            p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.licenseNumber?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [players, searchTerm]);

    const stats = useMemo(() => {
        return {
            total: players.length,
            active: players.filter(p => p.status === 'Actif').length,
            inactive: players.filter(p => p.status === 'Inactif').length,
            male: players.filter(p => p.gender === 'Masculin').length,
            female: players.filter(p => p.gender === 'Féminin').length
        };
    }, [players]);

    const handleDelete = async () => {
        if (!playerToDelete) return;
        try {
            await deleteDoc(doc(db, "players", playerToDelete.id));
            toast({ title: "Joueur supprimé définitivement" });
        } catch (e) {
            toast({ variant: "destructive", title: "Erreur lors de la suppression" });
        } finally {
            setPlayerToDelete(null);
        }
    };

    if (!mounted || loading || loadingUser) return (
        <div className="flex flex-col items-center justify-center min-h-[500px]">
            <Loader2 className="h-16 w-16 animate-spin text-primary" />
            <p className="mt-6 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 animate-pulse">Chargement de la base...</p>
        </div>
    );

    if (error) return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-6 text-center">
            <AlertTriangle className="h-16 w-16 text-orange-400" />
            <div className="space-y-2">
                <h2 className="text-2xl font-black uppercase italic tracking-tighter">Erreur de Flux</h2>
                <p className="text-slate-500 font-bold max-w-md">{error}</p>
            </div>
            <Button onClick={() => fetchPlayers()} className="font-black uppercase tracking-widest gap-3 h-12 px-10">
                <RefreshCcw className="h-5 w-5" /> Réessayer la connexion
            </Button>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700 p-2 sm:p-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-4xl font-black uppercase tracking-tighter italic leading-none text-slate-900 dark:text-white">Effectifs Sportifs</h1>
                    <div className="text-slate-500 dark:text-slate-400 font-bold text-sm flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-primary" /> <span>Gestion administrative et technique des joueurs.</span>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" className="rounded-2xl font-black uppercase tracking-widest text-[10px] h-12 border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm hover:shadow-lg transition-all">
                        <Link href="/dashboard/reports/player-cards"><Download className="mr-3 h-5 w-5 text-primary" /> Exporter Cartes</Link>
                    </Button>
                    <Button asChild className="rounded-2xl font-black uppercase tracking-widest text-[10px] h-12 px-10 shadow-2xl shadow-primary/30 hover:scale-[1.02] transition-all">
                        <Link href="/dashboard/players/add"><PlusCircle className="mr-3 h-5 w-5" /> Nouveau Joueur</Link>
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: "Total Membres", val: stats.total, icon: Users, color: "text-slate-900 dark:text-white" },
                    { label: "Joueurs Actifs", val: stats.active, icon: UserCheck, color: "text-green-600" },
                    { label: "Section Masculine", val: stats.male, icon: VenetianMask, color: "text-slate-900 dark:text-white" },
                    { label: "Section Féminine", val: stats.female, icon: VenetianMask, color: "text-primary" },
                ].map((s, i) => (
                    <Card key={i} className="border-2 border-slate-300 dark:border-slate-700 shadow-xl overflow-hidden group hover:border-primary transition-all">
                        <CardContent className="p-6 flex items-center gap-5">
                            <div className={cn("p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors group-hover:bg-primary group-hover:text-primary-foreground", s.color)}>
                                <s.icon className="h-6 w-6" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em]">{s.label}</span>
                                <span className="text-3xl font-black italic tracking-tighter text-slate-900 dark:text-white">{s.val}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <Input 
                        placeholder="Rechercher un membre par nom, licence..." 
                        className="pl-12 h-14 bg-white dark:bg-slate-900 shadow-xl border-2 border-slate-400 dark:border-slate-600 rounded-2xl focus-visible:ring-primary font-bold text-slate-900 dark:text-white"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Button variant="outline" className="h-14 px-8 rounded-2xl border-2 border-slate-300 dark:border-slate-700 font-black uppercase text-[10px] tracking-[0.2em] gap-3 bg-white dark:bg-slate-900 shadow-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
                    <Filter className="h-5 w-5 text-primary" /> Filtres Avancés
                </Button>
            </div>

            <Tabs defaultValue="masculin" className="w-full">
                <TabsList className="grid w-full grid-cols-2 h-16 bg-slate-200 dark:bg-slate-800 p-1.5 rounded-[20px] mb-10 shadow-inner border-2 border-slate-300 dark:border-slate-700">
                    <TabsTrigger value="masculin" className="rounded-[14px] font-black uppercase text-[10px] tracking-[0.2em] data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-white data-[state=active]:shadow-2xl transition-all">
                        Section Masculine ({stats.male})
                    </TabsTrigger>
                    <TabsTrigger value="feminin" className="rounded-[14px] font-black uppercase text-[10px] tracking-[0.2em] data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-primary data-[state=active]:shadow-2xl transition-all">
                        Section Féminine ({stats.female})
                    </TabsTrigger>
                </TabsList>
                
                <TabsContent value="masculin" className="mt-0 outline-none">
                    <PlayerTable data={filteredPlayers.filter(p => p.gender === 'Masculin')} onDelete={setPlayerToDelete} />
                </TabsContent>
                
                <TabsContent value="feminin" className="mt-0 outline-none">
                    <PlayerTable data={filteredPlayers.filter(p => p.gender === 'Féminin')} onDelete={setPlayerToDelete} />
                </TabsContent>
            </Tabs>

            <AlertDialog open={!!playerToDelete} onOpenChange={(isOpen) => !isOpen && setPlayerToDelete(null)}>
                <AlertDialogContent className="rounded-[32px] border-none shadow-2xl p-8 bg-white dark:bg-slate-900">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-2xl font-black uppercase tracking-tighter italic text-red-600">Confirmation Critique</AlertDialogTitle>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">
                            Êtes-vous certain de vouloir supprimer définitivement la fiche de <span className="text-slate-900 dark:text-white font-black">{playerToDelete?.name}</span> ? Cette action effacera également son historique financier.
                        </div>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-8 gap-4">
                        <AlertDialogCancel className="rounded-2xl font-black uppercase text-[10px] tracking-widest border-2 border-slate-100 dark:border-slate-800 h-12 px-8">Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDelete}
                            className="bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest h-12 px-10 shadow-xl shadow-red-200"
                        >
                            Supprimer définitivement
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function PlayerTable({ data, onDelete }: { data: Player[], onDelete: (p: Player) => void }) {
    return (
        <div className="rounded-2xl border-2 border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader className="bg-[#111C2E] dark:bg-slate-950 text-white">
                        <TableRow className="hover:bg-transparent border-none">
                            <TableHead className="w-[300px] font-black uppercase text-[10px] tracking-widest pl-6 text-slate-300">Joueur & Identité</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-300">Catégorie</TableHead>
                            <TableHead className="hidden md:table-cell font-black uppercase text-[10px] tracking-widest text-slate-300">N° Licence</TableHead>
                            <TableHead className="hidden lg:table-cell font-black uppercase text-[10px] tracking-widest text-slate-300">Contact Tuteur</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-300">Statut</TableHead>
                            <TableHead className="text-right pr-6 font-black uppercase text-[10px] tracking-widest text-slate-300">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.length > 0 ? data.map((player) => (
                            <TableRow key={player.id} className="group transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 h-20 border-b-2 border-slate-100 dark:border-slate-800 last:border-0">
                                <TableCell className="pl-6">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <Avatar className="h-12 w-12 border-2 border-slate-200 dark:border-slate-700 shadow-md ring-2 ring-white dark:ring-slate-900">
                                                <AvatarImage src={player.photoUrl} className="object-cover" />
                                                <AvatarFallback className="bg-primary/20 text-primary font-black text-sm">{player.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                            <div className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[9px] font-black h-5 w-5 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-sm">
                                                #{player.number || '--'}
                                            </div>
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className="font-black text-sm text-slate-900 dark:text-white truncate uppercase tracking-tight">{toTitleCase(player.name)}</span>
                                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">{player.gender}</span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className="font-black uppercase text-[10px] border-primary/30 text-primary bg-primary/5 shadow-sm">
                                        {player.category}
                                    </Badge>
                                </TableCell>
                                <TableCell className="hidden md:table-cell">
                                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-600 dark:text-slate-400">
                                        <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                                        {player.licenseNumber || 'N/A'}
                                    </div>
                                </TableCell>
                                <TableCell className="hidden lg:table-cell">
                                    <span className="text-xs font-black text-slate-700 dark:text-slate-300 italic tracking-tighter bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">{player.tutorPhone || '--'}</span>
                                </TableCell>
                                <TableCell>{getStatusBadge(player.status)}</TableCell>
                                <TableCell className="text-right pr-6">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-white dark:hover:bg-slate-800 hover:shadow-lg border-2 border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all">
                                                <MoreHorizontal className="h-5 w-5 text-slate-400" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-52 p-2 rounded-2xl shadow-2xl border-none glass-card">
                                            <DropdownMenuLabel className="text-[10px] uppercase font-black text-slate-400 px-4 py-2">Options Joueur</DropdownMenuLabel>
                                            <Link href={`/dashboard/players/${player.id}`} passHref>
                                                <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs"><FileText className="h-4 w-4 text-primary" /> Consulter Fiche</DropdownMenuItem>
                                            </Link>
                                            <Link href={`/dashboard/players/${player.id}/edit`} passHref>
                                                <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs"><Pencil className="h-4 w-4 text-primary" /> Modifier</DropdownMenuItem>
                                            </Link>
                                            <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800" />
                                            <DropdownMenuItem 
                                                className="text-red-600 focus:bg-red-50 dark:focus:bg-red-950/30 cursor-pointer rounded-xl h-10 gap-3 font-black text-xs"
                                                onClick={() => onDelete(player)}
                                            >
                                                <Trash2 className="h-4 w-4" /> Supprimer
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        )) : (
                            <TableRow>
                                <TableCell colSpan={6} className="h-48 text-center text-slate-400 italic text-sm bg-slate-50/30">
                                    <div className="flex flex-col items-center gap-4">
                                        <Users className="h-12 w-12 opacity-10" />
                                        <p>Aucun joueur trouvé dans cette section.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
