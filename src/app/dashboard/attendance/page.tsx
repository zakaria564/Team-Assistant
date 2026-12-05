"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    CheckSquare, 
    PlusCircle, 
    Search, 
    Filter, 
    Calendar as CalendarIcon, 
    Users, 
    ArrowRight,
    TrendingUp,
    Loader2,
    MoreHorizontal,
    FileText,
    Trash2,
    AlertTriangle,
    RefreshCcw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit, deleteDoc, doc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { KpiCard } from "@/components/kpi-card";

export default function AttendancePage() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [sheets, setSheets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const fetchSheets = useCallback(() => {
        if (!user || !mounted) return;
        setLoading(true);
        setError(null);

        // Requête principale nécessitant l'index (userId, date DESC)
        const q = query(
            collection(db, "attendanceSheets"),
            where("userId", "==", user.uid),
            orderBy("date", "desc"),
            limit(50)
        );

        const unsub = onSnapshot(q, (snap) => {
            setSheets(snap.docs.map(d => ({ id: d.id, ...d.data(), date: d.data().date?.toDate() })));
            setLoading(false);
            setError(null);
        }, (err: any) => {
            console.error("Firestore Error (Attendance):", err);
            setLoading(false);
            if (err.code === 'failed-precondition' || err.message?.includes("requires an index")) {
                setError("INDEX_REQUIRED");
            } else {
                setError("Erreur lors de la récupération des registres.");
            }
        });

        return () => unsub();
    }, [user, mounted]);

    useEffect(() => {
        const unsub = fetchSheets();
        return () => { if (unsub) unsub(); };
    }, [fetchSheets]);

    const filteredSheets = useMemo(() => {
        return sheets.filter(s => 
            s.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.type.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [sheets, searchTerm]);

    const handleDelete = async (id: string) => {
        try {
            await deleteDoc(doc(db, "attendanceSheets", id));
            toast({ title: "Feuille de présence supprimée" });
        } catch (e) {
            toast({ variant: "destructive", title: "Erreur lors de la suppression" });
        }
    };

    if (!mounted || loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Accès aux registres...</p>
        </div>
    );

    if (error === "INDEX_REQUIRED") return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-6 text-center bg-[#111C2E] rounded-[40px] border-2 border-red-500/20 p-8">
            <AlertTriangle className="h-16 w-16 text-orange-400" />
            <div className="space-y-2">
                <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">Indexation Firestore Nécessaire</h2>
                <p className="text-slate-500 font-bold max-w-md">Firestore a besoin d'un index composite pour trier les registres par date pour votre compte. Le déploiement est automatique après modification du fichier de configuration.</p>
            </div>
            <Button onClick={() => fetchSheets()} className="bg-primary text-[#0B1220] font-black uppercase tracking-widest gap-3 h-14 px-10 rounded-2xl shadow-xl">
                <RefreshCcw className="h-5 w-5" /> Vérifier à nouveau
            </Button>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Gestion des Présences</h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Contrôle de l'assiduité et statistiques de présence.</span>
                    </div>
                </div>
                <Button asChild className="bg-primary hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl">
                    <Link href="/dashboard/attendance/new">
                        <PlusCircle className="mr-3 h-5 w-5" /> NOUVEL APPEL
                    </Link>
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <KpiCard 
                    title="Dernière séance" 
                    value={sheets[0] ? format(sheets[0].date, "dd MMM", { locale: fr }) : "---"}
                    icon={CalendarIcon}
                    description={sheets[0] ? `${sheets[0].category} - ${sheets[0].type}` : "Aucun appel enregistré"}
                />
                <KpiCard 
                    title="Total séances" 
                    value={sheets.length.toString()}
                    icon={CheckSquare}
                    description="Registres archivés ce mois"
                />
                <KpiCard 
                    title="Catégorie active" 
                    value={sheets[0]?.category || "---"}
                    icon={TrendingUp}
                    description="Dernier appel effectué"
                />
            </div>

            <div className="bg-[#111C2E] rounded-[40px] border border-white/5 shadow-2xl overflow-hidden">
                <div className="p-8 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <h3 className="text-xl font-black uppercase italic tracking-tighter text-white">Historique des feuilles d'appel</h3>
                    <div className="relative w-full md:w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <Input 
                            placeholder="Rechercher catégorie..." 
                            className="pl-12 bg-[#0B1220] border-none rounded-2xl text-xs font-bold text-white h-12"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-white/5 text-slate-500 h-14">
                                <th className="pl-10 font-black uppercase text-[10px] tracking-widest">Date & Heure</th>
                                <th className="font-black uppercase text-[10px] tracking-widest">Catégorie</th>
                                <th className="font-black uppercase text-[10px] tracking-widest">Activité</th>
                                <th className="font-black uppercase text-[10px] tracking-widest">Assiduité</th>
                                <th className="pr-10 text-right font-black uppercase text-[10px] tracking-widest">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredSheets.length > 0 ? filteredSheets.map((s) => (
                                <tr key={s.id} className="group hover:bg-white/5 transition-colors h-20">
                                    <td className="pl-10">
                                        <div className="flex items-center gap-4">
                                            <div className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center text-primary shadow-lg">
                                                <CalendarIcon className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-white uppercase italic">{format(s.date, "EEEE dd MMMM", { locale: fr })}</p>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{format(s.date, "HH:mm")}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <Badge className="bg-primary/10 text-primary border-none text-[9px] font-black uppercase px-3 h-5">
                                            {s.category}
                                        </Badge>
                                    </td>
                                    <td>
                                        <div className="flex items-center gap-2 text-white">
                                            <span className="text-[11px] font-bold uppercase italic">{s.type}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="flex items-center gap-2">
                                            <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
                                                <div 
                                                    className="h-full bg-primary" 
                                                    style={{ width: `${(s.presentCount / (s.totalCount || 1)) * 100}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] font-black text-slate-400">{Math.round((s.presentCount / (s.totalCount || 1)) * 100)}%</span>
                                        </div>
                                    </td>
                                    <td className="pr-10 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <Button variant="ghost" size="icon" asChild className="h-9 w-9 rounded-xl hover:bg-white/10 text-slate-400">
                                                <Link href={`/dashboard/attendance/${s.id}`}><FileText className="h-5 w-5" /></Link>
                                            </Button>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-white/10 text-slate-400">
                                                        <MoreHorizontal className="h-5 w-5" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl bg-[#111C2E] border-white/10 shadow-2xl text-white">
                                                    <DropdownMenuLabel className="text-[10px] font-black uppercase text-slate-500 px-3">Options Feuille</DropdownMenuLabel>
                                                    <DropdownMenuSeparator className="bg-white/5" />
                                                    <Link href={`/dashboard/attendance/${s.id}`} passHref>
                                                        <DropdownMenuItem className="rounded-xl h-10 gap-3 font-bold text-xs cursor-pointer">
                                                            <FileText className="h-4 w-4 text-primary" /> Consulter / Modifier
                                                        </DropdownMenuItem>
                                                    </Link>
                                                    <DropdownMenuItem 
                                                        className="rounded-xl h-10 gap-3 font-bold text-xs cursor-pointer text-red-500 focus:bg-red-500/10"
                                                        onClick={() => handleDelete(s.id)}
                                                    >
                                                        <Trash2 className="h-4 w-4" /> Supprimer registre
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={5} className="h-64 text-center">
                                        <div className="flex flex-col items-center gap-4 opacity-20">
                                            <CheckSquare className="h-16 w-16 text-slate-400" />
                                            <p className="text-xl font-black uppercase italic tracking-tighter text-white">Aucun registre trouvé</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}