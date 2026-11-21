"use client";

import React, { useState, useEffect, useMemo } from "react";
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
    UserX,
    TrendingUp,
    Download,
    Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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

const getStatusBadge = (status: Player['status']) => {
    switch (status) {
        case 'Actif': return <Badge className="bg-green-100 text-green-800 border-green-200">Actif</Badge>;
        case 'Inactif': return <Badge variant="outline" className="bg-slate-50 text-slate-500">Inactif</Badge>;
        case 'Suspendu': return <Badge variant="destructive" className="animate-pulse">Suspendu</Badge>;
        case 'En attente': return <Badge className="bg-orange-100 text-orange-800 border-orange-200">En attente</Badge>;
        default: return null;
    }
};

export default function PlayersPage() {
    const [user, loadingUser] = useAuthState(auth);
    const [players, setPlayers] = useState<Player[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [playerToDelete, setPlayerToDelete] = useState<Player | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        if (!user) {
            if (!loadingUser) setLoading(false);
            return;
        }
        setLoading(true);
        const q = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubscribe = onSnapshot(q, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Player));
            setPlayers(data);
            setLoading(false);
        }, (err) => {
            console.error(err);
            setLoading(false);
        });
        return () => unsubscribe();
    }, [user, loadingUser]);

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

    const PlayerList = ({ data }: { data: Player[] }) => (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <Table>
                <TableHeader className="bg-slate-50/50">
                    <TableRow>
                        <TableHead className="w-[300px] font-black uppercase text-[10px] tracking-widest pl-6">Joueur & Identité</TableHead>
                        <TableHead className="font-black uppercase text-[10px] tracking-widest">Catégorie</TableHead>
                        <TableHead className="hidden md:table-cell font-black uppercase text-[10px] tracking-widest">N° Licence</TableHead>
                        <TableHead className="hidden lg:table-cell font-black uppercase text-[10px] tracking-widest">Contact Tuteur</TableHead>
                        <TableHead className="font-black uppercase text-[10px] tracking-widest">Statut</TableHead>
                        <TableHead className="text-right pr-6 font-black uppercase text-[10px] tracking-widest">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.length > 0 ? data.map((player) => (
                        <TableRow key={player.id} className="group transition-colors hover:bg-slate-50/80 h-16">
                            <TableCell className="pl-6">
                                <div className="flex items-center gap-4">
                                    <div className="relative">
                                        <Avatar className="h-10 w-10 border-2 border-white shadow-sm ring-1 ring-slate-100">
                                            <AvatarImage src={player.photoUrl} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">{player.name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <div className="absolute -top-1 -right-1 bg-primary text-white text-[8px] font-black h-4 w-4 rounded-full flex items-center justify-center border-2 border-white">
                                            #{player.number || '--'}
                                        </div>
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <span className="font-bold text-sm text-slate-900 truncate uppercase tracking-tight">{player.name}</span>
                                        <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">{player.gender}</span>
                                    </div>
                                </div>
                            </TableCell>
                            <TableCell>
                                <Badge variant="outline" className="font-black uppercase text-[10px] border-primary/20 text-primary bg-primary/5">
                                    {player.category}
                                </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                                <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                                    <ShieldCheck className="h-3 w-3 text-slate-400" />
                                    {player.licenseNumber || 'N/A'}
                                </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                                <span className="text-xs font-bold text-slate-600 italic tracking-tighter">{player.tutorPhone || '--'}</span>
                            </TableCell>
                            <TableCell>{getStatusBadge(player.status)}</TableCell>
                            <TableCell className="text-right pr-6">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200">
                                            <MoreHorizontal className="h-4 w-4 text-slate-400" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48 p-2 rounded-xl">
                                        <DropdownMenuLabel className="text-[10px] uppercase font-black text-slate-400 px-2 py-1">Options Joueur</DropdownMenuLabel>
                                        <Link href={`/dashboard/players/${player.id}`}>
                                            <DropdownMenuItem className="cursor-pointer rounded-lg"><FileText className="mr-2 h-4 w-4" /> Consulter Fiche</DropdownMenuItem>
                                        </Link>
                                        <Link href={`/dashboard/players/${player.id}/edit`}>
                                            <DropdownMenuItem className="cursor-pointer rounded-lg"><Pencil className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                        </Link>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem 
                                            className="text-destructive focus:bg-destructive/10 cursor-pointer rounded-lg font-bold"
                                            onSelect={() => setPlayerToDelete(player)}
                                        >
                                            <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                    )) : (
                        <TableRow>
                            <TableCell colSpan={6} className="h-32 text-center text-muted-foreground italic text-sm">
                                Aucun joueur trouvé dans cette section.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    );

    if (loading || loadingUser) return (
        <div className="flex flex-col items-center justify-center min-h-[400px]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-xs font-black uppercase tracking-widest text-muted-foreground animate-pulse">Synchronisation des effectifs...</p>
        </div>
    );

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header & Quick Action */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1">
                    <h1 className="text-4xl font-black uppercase tracking-tighter italic italic leading-none">Effectifs Sportifs</h1>
                    <p className="text-muted-foreground font-medium text-sm flex items-center gap-2">
                        <Users className="h-4 w-4 text-primary" /> Gestion administrative et technique des joueurs.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button asChild variant="outline" className="rounded-full font-black uppercase tracking-widest text-[10px] h-11 border-2">
                        <Link href="/dashboard/reports/player-cards"><Download className="mr-2 h-4 w-4" /> Exporter Cartes</Link>
                    </Button>
                    <Button asChild className="rounded-full font-black uppercase tracking-widest text-[10px] h-11 px-8 shadow-xl shadow-primary/20">
                        <Link href="/dashboard/players/add"><PlusCircle className="mr-2 h-4 w-4" /> Nouveau Joueur</Link>
                    </Button>
                </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: "Total Membres", val: stats.total, icon: Users, color: "text-primary" },
                    { label: "Joueurs Actifs", val: stats.active, icon: UserCheck, color: "text-green-500" },
                    { label: "Section Masculine", val: stats.male, icon: VenetianMask, color: "text-slate-900" },
                    { label: "Section Féminine", val: stats.female, icon: VenetianMask, color: "text-primary" },
                ].map((s, i) => (
                    <Card key={i} className="border-none shadow-md overflow-hidden group">
                        <CardContent className="p-4 flex items-center gap-4">
                            <div className={cn("p-2 rounded-xl bg-slate-50 transition-colors group-hover:bg-primary group-hover:text-white", s.color)}>
                                <s.icon className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{s.label}</span>
                                <span className="text-2xl font-black italic">{s.val}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col md:flex-row items-center gap-4">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Rechercher par nom ou numéro de licence..." 
                        className="pl-10 h-12 bg-white shadow-sm border-slate-200 rounded-xl focus-visible:ring-primary"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Button variant="outline" className="h-12 px-6 rounded-xl border-slate-200 font-bold uppercase text-[10px] tracking-widest gap-2 bg-white">
                    <Filter className="h-4 w-4" /> Filtres Avancés
                </Button>
            </div>

            {/* Main Content Tabs */}
            <Tabs defaultValue="masculin" className="w-full">
                <TabsList className="grid w-full grid-cols-2 h-14 bg-slate-100 p-1 rounded-2xl mb-8">
                    <TabsTrigger value="masculin" className="rounded-xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
                        Section Masculine ({stats.male})
                    </TabsTrigger>
                    <TabsTrigger value="feminin" className="rounded-xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm">
                        Section Féminine ({stats.female})
                    </TabsTrigger>
                </TabsList>
                
                <TabsContent value="masculin" className="mt-0 outline-none">
                    <PlayerList data={filteredPlayers.filter(p => p.gender === 'Masculin')} />
                </TabsContent>
                
                <TabsContent value="feminin" className="mt-0 outline-none">
                    <PlayerList data={filteredPlayers.filter(p => p.gender === 'Féminin')} />
                </TabsContent>
            </Tabs>

            {/* Delete Confirmation */}
            <AlertDialog open={!!playerToDelete} onOpenChange={() => setPlayerToDelete(null)}>
                <AlertDialogContent className="rounded-2xl border-none shadow-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-xl font-black uppercase tracking-tighter italic">Confirmation de suppression</AlertDialogTitle>
                        <AlertDialogDescription className="text-sm font-medium text-slate-500">
                            Êtes-vous sûr de vouloir supprimer définitivement la fiche de <span className="font-bold text-slate-900">{playerToDelete?.name}</span> ? Cette action est irréversible et supprimera tout l'historique associé.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-4 gap-2">
                        <AlertDialogCancel className="rounded-xl font-bold border-2 border-slate-100 uppercase text-[10px] tracking-widest">Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDelete}
                            className="bg-destructive hover:bg-destructive/90 text-white rounded-xl font-black uppercase text-[10px] tracking-widest h-10 px-6"
                        >
                            Supprimer
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
