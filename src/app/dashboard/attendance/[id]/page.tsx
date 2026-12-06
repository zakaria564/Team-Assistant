"use client";

import React, { useState, useEffect, use } from "react";
import { 
    ArrowLeft, 
    Calendar as CalendarIcon, 
    CheckSquare, 
    Loader2, 
    ShieldCheck, 
    Users,
    Activity,
    Clock,
    FileText,
    Flag
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, onSnapshot, updateDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ id: string }>;
};

const STATUSES = [
    { code: 'P', label: 'Présent', color: 'bg-emerald-500', activeColor: 'bg-emerald-500 text-white border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]' },
    { code: 'A', label: 'Absent', color: 'bg-red-500', activeColor: 'bg-red-500 text-white border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]' },
    { code: 'AJ', label: 'Justifié', color: 'bg-blue-500', activeColor: 'bg-blue-500 text-white border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.4)]' },
    { code: 'R', label: 'Retard', color: 'bg-orange-500', activeColor: 'bg-orange-500 text-white border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)]' }
];

export default function AttendanceDetailPage({ params }: PageProps) {
    const { id: sheetId } = use(params);
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    
    const [sheet, setSheet] = useState<any>(null);
    const [records, setRecords] = useState<any[]>([]);
    const [players, setPlayers] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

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

                // 3. Fetch Player details for display
                const playerIds = recordsData.map(r => r.playerId);
                if (playerIds.length > 0) {
                    const pMap: Record<string, any> = {};
                    // Chunk player IDs if more than 30 (Firestore limit)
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

    const handleUpdateStatus = (recordId: string, newStatus: string) => {
        setRecords(prev => prev.map(r => r.id === recordId ? { ...r, status: newStatus } : r));
    };

    const handleSave = async () => {
        if (!user || !sheet) return;
        setSaving(true);
        try {
            const batch = writeBatch(db);
            const stats = {
                present: records.filter(r => r.status === 'P' || r.status === 'R').length
            };

            // 1. Update Records
            records.forEach(r => {
                const rRef = doc(db, "attendanceRecords", r.id);
                batch.update(rRef, { status: r.status });
            });

            // 2. Update Sheet stats
            const sRef = doc(db, "attendanceSheets", sheetId);
            batch.update(sRef, {
                presentCount: stats.present,
                updatedAt: serverTimestamp()
            });

            await batch.commit();
            toast({ title: "Modifications enregistrées" });
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur technique" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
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
                            <Activity className="h-3 w-3" /> TYPE : {sheet.type.toUpperCase()} • {records.length} JOUEURS CONVOCUÉS
                        </p>
                    </div>
                </div>
                <Button onClick={handleSave} disabled={saving} className="bg-primary hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl">
                    {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ShieldCheck className="mr-3 h-5 w-5" /> ENREGISTRER MODIFICATIONS</>}
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                <div className="lg:col-span-1 space-y-6">
                    <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardContent className="pt-8 space-y-8">
                            <div className="flex flex-col items-center gap-4 py-4">
                                <div className="h-24 w-24 rounded-[32px] bg-primary/10 flex items-center justify-center text-primary text-4xl font-black italic">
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
                                <div className="flex items-center gap-3 text-slate-400">
                                    <Users className="h-4 w-4" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest">Responsable: Staff Technique</span>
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
                                    
                                    <div className="flex bg-[#0B1220] p-1.5 rounded-2xl border border-white/5 w-full sm:w-auto justify-center gap-1.5">
                                        {STATUSES.map((s) => (
                                            <button
                                                key={s.code}
                                                onClick={() => handleUpdateStatus(record.id, s.code)}
                                                className={cn(
                                                    "flex-1 sm:flex-none h-11 min-w-[50px] px-3 rounded-xl flex flex-col items-center justify-center transition-all duration-300 border-2",
                                                    record.status === s.code 
                                                        ? s.activeColor
                                                        : "bg-transparent border-transparent text-slate-600 hover:text-slate-400"
                                                )}
                                            >
                                                <span className="text-[12px] font-black leading-none">{s.code}</span>
                                                <span className="text-[6px] font-black uppercase tracking-tighter mt-0.5">{s.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
