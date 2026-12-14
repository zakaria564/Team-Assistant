"use client";

import React, { useState, useEffect, use } from "react";
import { 
    ArrowLeft, 
    Calendar as CalendarIcon, 
    Loader2, 
    Users,
    Activity,
    Clock,
    Flag,
    Trash2,
    AlertTriangle,
    ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, onSnapshot, updateDoc, deleteDoc, addDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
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

type PageProps = {
  params: Promise<{ id: string }>;
};

const STATUSES_MAP: Record<string, any> = {
    'P': { label: 'Présent', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
    'A': { label: 'Absent', color: 'bg-red-500/10 text-red-500 border-red-500/20' },
    'AJ': { label: 'Justifié', color: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
    'R': { label: 'Retard', color: 'bg-orange-500/10 text-orange-500 border-orange-500/20' },
    'NR': { label: 'N/R', color: 'bg-slate-500/10 text-slate-500 border-slate-500/20' }
};

export default function AttendanceDetailPage(props: PageProps) {
    const { id: sheetId } = use(props.params);
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    
    const [sheet, setSheet] = useState<any>(null);
    const [records, setRecords] = useState<any[]>([]);
    const [players, setPlayers] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (!sheetId || !user) return;

        const unsubSheet = onSnapshot(doc(db, "attendanceSheets", sheetId), (snap) => {
            if (snap.exists() && snap.data().userId === user.uid) {
                setSheet({ id: snap.id, ...snap.data(), date: snap.data().date?.toDate() });
            } else {
                router.push("/dashboard/attendance");
            }
        });

        const fetchRecords = async () => {
            try {
                // Inclusion du userId pour les permissions
                const qRecords = query(
                    collection(db, "attendanceRecords"), 
                    where("userId", "==", user.uid),
                    where("sheetId", "==", sheetId)
                );
                const snapRecords = await getDocs(qRecords);
                const recordsData = snapRecords.docs.map(d => ({ id: d.id, ...d.data() }));
                setRecords(recordsData);

                const playerIds = recordsData.map(r => r.playerId);
                if (playerIds.length > 0) {
                    const pMap: Record<string, any> = {};
                    // Utilisation de userId pour les permissions sur la liste de joueurs
                    const qPlayers = query(
                        collection(db, "players"), 
                        where("userId", "==", user.uid),
                        where("__name__", "in", playerIds.slice(0, 30))
                    );
                    const snapPlayers = await getDocs(qPlayers);
                    snapPlayers.docs.forEach(d => pMap[d.id] = d.data());
                    setPlayers(pMap);
                }
                setLoading(false);
            } catch (e) { 
                console.error("Fetch Records Error:", e); 
                setLoading(false); 
            }
        };

        fetchRecords();
        return () => unsubSheet();
    }, [sheetId, user, router]);

    const handleDeleteRecord = async () => {
        if (!deletingId || !user || !sheet) return;
        setIsDeleting(true);
        try {
            const recordToDelete = records.find(r => r.id === deletingId);
            if (!recordToDelete) return;
            const batch = writeBatch(db);
            const archiveRef = doc(collection(db, "attendanceArchives"));
            batch.set(archiveRef, { ...recordToDelete, originalId: recordToDelete.id, deletedAt: serverTimestamp(), deletedBy: user.uid, archiveType: 'individual_record_deletion' });
            batch.delete(doc(db, "attendanceRecords", deletingId));
            const sheetRef = doc(db, "attendanceSheets", sheetId);
            const wasPresent = recordToDelete.status === 'P' || recordToDelete.status === 'R';
            batch.update(sheetRef, { totalCount: (sheet.totalCount || 0) - 1, presentCount: wasPresent ? (sheet.presentCount || 0) - 1 : (sheet.presentCount || 0), updatedAt: serverTimestamp() });
            await batch.commit();
            setRecords(prev => prev.filter(r => r.id !== deletingId));
            toast({ title: "Archivage effectué" });
        } catch (e) { console.error(e); toast({ variant: "destructive", title: "Erreur" }); } finally { setIsDeleting(false); setDeletingId(null); }
    };

    if (loading) return <div className="flex flex-col items-center justify-center py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
    if (!sheet) return null;

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 md:gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted text-foreground shrink-0 shadow-sm">
                        <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Registre {format(sheet.date, "dd MMM", { locale: fr })}</h1>
                        <p className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1 md:mt-2 flex items-center gap-2 truncate">
                            <Activity className="h-2.5 w-2.5" /> {sheet.category} • {sheet.type.toUpperCase()}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3 p-3 md:p-4 bg-amber-500/10 rounded-xl md:rounded-2xl border border-amber-500/20">
                    <ShieldAlert className="h-4 w-4 md:h-5 md:w-5 text-amber-500 shrink-0" />
                    <p className="text-[7px] md:text-[9px] font-black text-amber-500 uppercase leading-tight max-w-[200px]">
                        Registre scellé. Les modifications sont impossibles pour l'intégrité des données.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 md:gap-10">
                <div className="lg:col-span-1">
                    <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
                        <CardContent className="pt-6 md:pt-8 space-y-6 md:space-y-8">
                            <div className="flex flex-col items-center gap-3 md:gap-4 py-2 md:py-4">
                                <div className="h-20 w-20 md:h-24 md:w-24 rounded-2xl md:rounded-[32px] bg-primary/10 flex items-center justify-center text-primary text-3xl md:text-4xl font-black italic shadow-inner">
                                    {Math.round((sheet.presentCount / (sheet.totalCount || 1)) * 100)}%
                                </div>
                                <div className="text-center">
                                    <p className="text-[8px] md:text-[10px] font-black text-muted-foreground uppercase tracking-widest">Taux de présence</p>
                                    <p className="text-foreground font-bold text-xs md:text-sm mt-1">{sheet.presentCount} / {sheet.totalCount}</p>
                                </div>
                            </div>
                            <div className="space-y-3 md:space-y-4 border-t border-border pt-4 md:pt-6">
                                <div className="flex items-center gap-2 md:gap-3 text-muted-foreground">
                                    <Clock className="h-3.5 w-3.5 md:h-4 md:w-4" />
                                    <span className="text-[8px] md:text-[10px] font-bold uppercase tracking-widest truncate">Édité le {format(sheet.date, "dd/MM/yyyy")}</span>
                                </div>
                                <div className="flex items-center gap-2 md:gap-3 text-emerald-500">
                                    <ShieldAlert className="h-3.5 w-3.5 md:h-4 md:w-4" />
                                    <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest">Dossier Certifié</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-3">
                    <div className="grid grid-cols-1 gap-2 md:gap-3">
                        {records.map((record) => {
                            const p = players[record.playerId];
                            if (!p) return null;
                            const statusMeta = STATUSES_MAP[record.status] || STATUSES_MAP['NR'];
                            return (
                                <div key={record.id} className="bg-card p-4 md:p-6 rounded-2xl md:rounded-[24px] border border-border flex items-center justify-between transition-all hover:bg-muted/30 gap-4">
                                    <div className="flex items-center gap-4 md:gap-6 min-w-0">
                                        <Avatar className="h-10 w-10 md:h-14 md:w-14 border-2 md:border-4 border-secondary ring-2 ring-border shrink-0">
                                            <AvatarImage src={p.photoUrl} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary font-black italic text-xs">{p.name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0">
                                            <h4 className="text-xs md:text-base font-black text-foreground uppercase italic tracking-tight pr-2 truncate">{p.firstName} {p.name}</h4>
                                            <p className="text-[7px] md:text-[9px] font-black text-muted-foreground uppercase tracking-widest mt-0.5 md:mt-1 flex items-center gap-1.5">
                                                <Flag className="h-2 w-2 text-primary" /> LICENCE : {p.licenseNumber || '---'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 md:gap-6 shrink-0">
                                        <Badge className={cn("h-7 md:h-10 px-3 md:px-6 rounded-lg md:rounded-xl font-black uppercase text-[7px] md:text-[10px] border", statusMeta.color)}>
                                            {statusMeta.label}
                                        </Badge>
                                        <Button variant="ghost" size="icon" onClick={() => setDeletingId(record.id)} className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl bg-red-50/5 text-red-500 hover:bg-red-500/10 border border-red-500/10 shrink-0">
                                            <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
                <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-6 md:p-10 bg-card max-w-[90vw] md:max-w-lg mx-auto">
                    <AlertDialogHeader>
                        <div className="flex items-center gap-3 text-red-600 mb-2 md:mb-4">
                            <AlertTriangle className="h-8 w-8 md:h-10 md:w-10" />
                            <AlertDialogTitle className="text-xl md:text-3xl font-black uppercase tracking-tight italic text-left pr-2">Suppression</AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-muted-foreground font-bold text-xs md:text-base leading-relaxed text-left">
                            Voulez-vous supprimer cet enregistrement ? L'action sera archivée et l'athlète ne sera plus comptabilisé.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-6 md:mt-10 gap-2 md:gap-4">
                        <AlertDialogCancel className="h-11 md:h-14 rounded-xl md:rounded-2xl px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] bg-secondary text-foreground border-none hover:bg-muted/80">Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteRecord} disabled={isDeleting} className="bg-red-600 hover:bg-red-700 text-white h-11 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] border-none shadow-xl">
                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Archiver"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}