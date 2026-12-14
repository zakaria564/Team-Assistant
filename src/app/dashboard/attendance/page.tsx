"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    CheckSquare, 
    PlusCircle, 
    Search, 
    Calendar as CalendarIcon, 
    Loader2, 
    MoreHorizontal, 
    FileText, 
    Trash2, 
    AlertTriangle, 
    RefreshCcw,
    Activity,
    ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit, deleteDoc, doc, getDocs, writeBatch, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { cn, formatAppDate, formatAppTime } from "@/lib/utils";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { KpiCard } from "@/components/kpi-card";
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

export default function AttendancePage() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [sheets, setSheets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [mounted, setMounted] = useState(false);
    const [sheetToDelete, setSheetToDelete] = useState<any>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const fetchSheets = useCallback(() => {
        if (!user || !mounted) return;
        setLoading(true);
        setError(null);

        const q = query(
            collection(db, "attendanceSheets"),
            where("userId", "==", user.uid),
            orderBy("date", "desc"),
            limit(50)
        );

        const unsub = onSnapshot(q, (snap) => {
            setSheets(snap.docs.map(d => ({ id: d.id, ...d.data(), date: d.data().date })));
            setLoading(false);
            setError(null);
        }, (err: any) => {
            console.error("Firestore Error (Attendance):", err);
            setLoading(false);
            if (err.code === 'failed-precondition' || err.message?.includes("requires an index")) {
                setError("INDEX_REQUIRED");
            } else {
                setError("Erreur de récupération.");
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

    const handleDeleteSheet = async () => {
        if (!sheetToDelete || !user) return;
        setIsDeleting(true);
        try {
            const batch = writeBatch(db);

            // 1. Récupération de tous les enregistrements liés filtrés par userId pour les permissions
            const qRecords = query(
                collection(db, "attendanceRecords"), 
                where("userId", "==", user.uid),
                where("sheetId", "==", sheetToDelete.id)
            );
            const snapRecords = await getDocs(qRecords);

            // 2. Archivage et suppression de chaque enregistrement
            snapRecords.docs.forEach(recordDoc => {
                const archiveRef = doc(collection(db, "attendanceArchives"));
                batch.set(archiveRef, {
                    ...recordDoc.data(),
                    originalId: recordDoc.id,
                    deletedAt: serverTimestamp(),
                    deletedBy: user.uid,
                    archiveType: 'bulk_sheet_deletion'
                });
                batch.delete(recordDoc.ref);
            });

            // 3. Suppression du registre parent
            batch.delete(doc(db, "attendanceSheets", sheetToDelete.id));

            await batch.commit();
            toast({ title: "Registre entièrement archivé" });
        } catch (e) {
            console.error("Delete Sheet Error:", e);
            toast({ variant: "destructive", title: "Erreur lors de la suppression" });
        } finally {
            setIsDeleting(false);
            setSheetToDelete(null);
        }
    };

    if (!mounted || loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
                <div className="space-y-2">
                    <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Gestion Présences</h1>
                    <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Contrôle définitif et certifié.</span>
                    </div>
                </div>
                <Button asChild className="bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-12 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[9px] md:text-[10px] shadow-2xl">
                    <Link href="/dashboard/attendance/new">
                        <PlusCircle className="mr-2 h-4 w-4" /> NOUVEL APPEL
                    </Link>
                </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                <KpiCard 
                    title="Dernière séance" 
                    value={sheets[0] ? formatAppDate(sheets[0].date) : "---"}
                    icon={CalendarIcon}
                    description={sheets[0] ? `${sheets[0].category} - ${sheets[0].type}` : "Aucun appel"}
                />
                <KpiCard 
                    title="Total séances" 
                    value={sheets.length.toString()}
                    icon={CheckSquare}
                    description="Registres certifiés"
                />
                <KpiCard 
                    title="Statut Système" 
                    value="SCELLÉ"
                    icon={ShieldAlert}
                    description="Immutabilité active"
                />
            </div>

            <div className="bg-card rounded-3xl md:rounded-[40px] border border-border shadow-2xl overflow-hidden">
                <div className="p-6 md:p-8 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <h3 className="text-lg md:text-xl font-black uppercase italic tracking-tight text-foreground pr-2">Historique Certifié</h3>
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Rechercher catégorie..." 
                            className="pl-12 bg-background border-border rounded-xl md:rounded-2xl text-xs font-bold text-foreground h-12"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[600px] lg:min-w-0">
                        <thead>
                            <tr className="bg-muted/50 text-muted-foreground h-14">
                                <th className="pl-6 md:pl-10 font-black uppercase text-[9px] md:text-[10px] tracking-widest">Date & Heure</th>
                                <th className="font-black uppercase text-[9px] md:text-[10px] tracking-widest">Catégorie</th>
                                <th className="font-black uppercase text-[9px] md:text-[10px] tracking-widest">Type</th>
                                <th className="font-black uppercase text-[9px] md:text-[10px] tracking-widest">Assiduité</th>
                                <th className="pr-6 md:pr-10 text-right font-black uppercase text-[9px] md:text-[10px] tracking-widest">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredSheets.length > 0 ? filteredSheets.map((s) => (
                                <tr key={s.id} className="group hover:bg-muted/30 transition-colors h-16 md:h-20">
                                    <td className="pl-6 md:pl-10">
                                        <div className="flex items-center gap-3">
                                            <div className="h-8 md:h-10 w-8 md:w-10 rounded-lg md:rounded-xl bg-muted flex items-center justify-center text-primary">
                                                <CalendarIcon className="h-4 md:h-5 w-4 md:w-5" />
                                            </div>
                                            <div>
                                                <p className="text-xs md:sm font-black text-foreground uppercase italic pr-1">{formatAppDate(s.date)}</p>
                                                <p className="text-[8px] md:text-[9px] font-bold text-muted-foreground uppercase">{formatAppTime(s.date)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <Badge className="bg-primary/10 text-primary border-none text-[8px] md:text-[9px] font-black uppercase px-2 md:px-3 h-5">
                                            {s.category}
                                        </Badge>
                                    </td>
                                    <td><span className="text-[10px] md:text-[11px] font-bold uppercase italic text-muted-foreground">{s.type}</span></td>
                                    <td>
                                        <div className="flex items-center gap-2">
                                            <div className="w-12 md:w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                                <div className="h-full bg-primary" style={{ width: `${(s.presentCount / (s.totalCount || 1)) * 100}%` }} />
                                            </div>
                                            <span className="text-[9px] md:text-[10px] font-black text-muted-foreground">{Math.round((s.presentCount / (s.totalCount || 1)) * 100)}%</span>
                                        </div>
                                    </td>
                                    <td className="pr-6 md:pr-10 text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-muted text-muted-foreground">
                                                    <MoreHorizontal className="h-5 w-5" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl bg-card border-border shadow-2xl text-foreground">
                                                <Link href={`/dashboard/attendance/${s.id}`} passHref>
                                                    <DropdownMenuItem className="rounded-xl h-11 gap-3 font-bold text-xs cursor-pointer">
                                                        <FileText className="h-4 w-4 text-primary" /> Consulter Registre
                                                    </DropdownMenuItem>
                                                </Link>
                                                <DropdownMenuSeparator className="bg-border" />
                                                <DropdownMenuItem 
                                                    className="rounded-xl h-11 gap-3 font-bold text-xs cursor-pointer text-red-500 focus:bg-red-500/10" 
                                                    onClick={() => setSheetToDelete(s)}
                                                >
                                                    <Trash2 className="h-4 w-4" /> Archiver Tout
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </td>
                                </tr>
                            )) : (
                                <tr><td colSpan={5} className="h-40 text-center opacity-20"><CheckSquare className="h-12 w-12 mx-auto mb-4" /><p className="text-sm font-black uppercase">Aucun registre</p></td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ALERT DIALOG FOR SHEET DELETION */}
            <AlertDialog open={!!sheetToDelete} onOpenChange={(o) => !o && setSheetToDelete(null)}>
                <AlertDialogContent className="rounded-[40px] border-border shadow-2xl p-10 bg-card">
                    <AlertDialogHeader>
                        <div className="flex items-center gap-4 text-red-600 mb-4">
                            <AlertTriangle className="h-10 w-10" />
                            <AlertDialogTitle className="text-3xl font-black uppercase tracking-tight italic leading-none pr-2">Action Critique</AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-muted-foreground font-bold text-base leading-relaxed">
                            Vous allez archiver définitivement le registre du **{sheetToDelete ? formatAppDate(sheetToDelete.date) : ""}**. <br/><br/>
                            Tous les records de présence associés seront supprimés de la base active et archivés. Cette action est irréversible.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-10 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-secondary text-foreground border-none hover:bg-muted">Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDeleteSheet}
                            disabled={isDeleting}
                            className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] border-none shadow-xl shadow-red-500/20"
                        >
                            {isDeleting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Tout Archiver"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}