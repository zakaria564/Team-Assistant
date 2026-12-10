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
    'NR': { label: 'Non Renseigné', color: 'bg-slate-500/10 text-slate-500 border-slate-500/20' }
};

export default function AttendanceDetailPage({ params }: PageProps) {
    const { id: sheetId } = use(params);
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

        // 1. Listen to Sheet
        const unsubSheet = onSnapshot(doc(db, "attendanceSheets", sheetId), (snap) => {
            if (snap.exists()) {
                setSheet({ id: snap.id, ...snap.data(), date: snap.data().date?.toDate() });
            } else {
                router.push("/dashboard/attendance");
            }
        });

        // 2. Fetch Records
        const fetchRecords = async () => {
            try {
                const qRecords = query(collection(db, "attendanceRecords"), where("sheetId", "==", sheetId));
                const snapRecords = await getDocs(qRecords);
                const recordsData = snapRecords.docs.map(d => ({ id: d.id, ...d.data() }));
                setRecords(recordsData);

                // 3. Fetch Player details
                const playerIds = recordsData.map(r => r.playerId);
                if (playerIds.length > 0) {
                    const pMap: Record<string, any> = {};
                    const qPlayers = query(collection(db, "players"), where("__name__", "in", playerIds.slice(0, 30)));
                    const snapPlayers = await getDocs(qPlayers);
                    snapPlayers.docs.forEach(d => pMap[d.id] = d.data());
                    setPlayers(pMap);
                }
                setLoading(false);
            } catch (e) {
                console.error(e);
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

            // 1. Archivage administratif (Soft Delete)
            const archiveRef = doc(collection(db, "attendanceArchives"));
            batch.set(archiveRef, {
                ...recordToDelete,
                originalId: recordToDelete.id,
                deletedAt: serverTimestamp(),
                deletedBy: user.uid,
                archiveType: 'individual_record_deletion'
            });

            // 2. Suppression de l'enregistrement actif
            const recordRef = doc(db, "attendanceRecords", deletingId);
            batch.delete(recordRef);

            // 3. Mise à jour des statistiques de la feuille
            const sheetRef = doc(db, "attendanceSheets", sheetId);
            const wasPresent = recordToDelete.status === 'P' || recordToDelete.status === 'R';
            
            batch.update(sheetRef, {
                totalCount: (sheet.totalCount || 0) - 1,
                presentCount: wasPresent ? (sheet.presentCount || 0) - 1 : (sheet.presentCount || 0),
                updatedAt: serverTimestamp()
            });

            await batch.commit();
            
            setRecords(prev => prev.filter(r => r.id !== deletingId));
            toast({ title: "Enregistrement archivé avec succès" });
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur lors de la suppression" });
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase text-slate-500 tracking-widest">Ouverture du registre définitif...</p>
        </div>
    );

    if (!sheet) return null;

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10 text-white">
                        <ArrowLeft className="h-6 w-6" />
                    </Button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">Registre du {format(sheet.date, "dd MMM", { locale: fr })}</h1>
                            <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black uppercase px-4 h-6">
                                {sheet.category}
                            </Badge>
                        </div>
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mt-2 flex items-center gap-2">
                            <Activity className="h-3 w-3" /> TYPE : {sheet.type.toUpperCase()} • {records.length} ENREGISTREMENTS DÉFINITIFS
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20">
                    <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0" />
                    <p className="text-[9px] font-black text-amber-500 uppercase leading-tight max-w-[200px]">
                        Ce registre est scellé. Les modifications sont impossibles pour garantir l'intégrité des données.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                <div className="lg:col-span-1 space-y-6">
                    <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardContent className="pt-8 space-y-8">
                            <div className="flex flex-col items-center gap-4 py-4">
                                <div className="h-24 w-24 rounded-[32px] bg-primary/10 flex items-center justify-center text-primary text-4xl font-black italic shadow-inner">
                                    {Math.round((sheet.presentCount / (sheet.totalCount || 1)) * 100)}%
                                </div>
                                <div className="text-center">
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Taux de présence</p>
                                    <p className="text-white font-bold text-sm mt-1">{sheet.presentCount} présents sur {sheet.totalCount}</p>
                                </div>
                            </div>
                            
                            <div className="space-y-4 border-t border-white/5 pt-6">
                                <div className="flex items-center gap-3 text-slate-400">
                                    <Clock className="h-4 w-4" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest">Édité le {format(sheet.date, "dd/MM/yyyy HH:mm")}</span>
                                </div>
                                <div className="flex items-center gap-3 text-emerald-500">
                                    <ShieldAlert className="h-4 w-4" />
                                    <span className="text-[10px] font-black uppercase tracking-widest">Dossier Certifié</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-3">
                    <div className="grid grid-cols-1 gap-3">
                        {records.map((record) => {
                            const p = players[record.playerId];
                            if (!p) return null;
                            const statusMeta = STATUSES_MAP[record.status] || STATUSES_MAP['NR'];
                            return (
                                <div key={record.id} className="bg-[#111C2E] p-4 sm:p-6 rounded-[24px] border border-white/5 flex flex-col sm:flex-row items-center justify-between transition-all hover:bg-white/[0.02] gap-6">
                                    <div className="flex items-center gap-6 w-full sm:w-auto">
                                        <Avatar className="h-14 w-14 border-4 border-[#17263A] ring-2 ring-white/5">
                                            <AvatarImage src={p.photoUrl} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary font-black italic">{p.name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0">
                                            <h4 className="text-base font-black text-white uppercase italic tracking-tighter truncate">{p.firstName} {p.name}</h4>
                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mt-1 flex items-center gap-2">
                                                <Flag className="h-2 w-2 text-primary" /> LICENCE : {p.licenseNumber || '---'}
                                            </p>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-6 w-full sm:w-auto justify-end">
                                        <Badge className={cn("h-10 px-6 rounded-xl font-black uppercase text-[10px] border-2", statusMeta.color)}>
                                            {statusMeta.label}
                                        </Badge>
                                        
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={() => setDeletingId(record.id)}
                                            className="h-10 w-10 rounded-xl bg-red-500/5 text-red-500 hover:bg-red-500/10 border border-red-500/10"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ALERT DIALOG FOR RECORD DELETION */}
            <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
                <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10 bg-[#111C2E]">
                    <AlertDialogHeader>
                        <div className="flex items-center gap-4 text-red-600 mb-4">
                            <AlertTriangle className="h-10 w-10" />
                            <AlertDialogTitle className="text-3xl font-black uppercase tracking-tighter italic leading-none">Suppression Critique</AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-slate-400 font-bold text-base leading-relaxed">
                            Voulez-vous vraiment supprimer cet enregistrement de présence ? <br/><br/>
                            L'action sera archivée administrativement et l'élève ne sera plus comptabilisé dans ce registre.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-10 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-white/5 text-white border-none hover:bg-white/10">Annuler</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDeleteRecord}
                            disabled={isDeleting}
                            className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] border-none shadow-xl shadow-red-500/20"
                        >
                            {isDeleting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Confirmer l'Archivage"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}