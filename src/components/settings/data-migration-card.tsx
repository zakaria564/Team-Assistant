
"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, AlertTriangle, RefreshCcw, CheckCircle2, Database, Info, Users, HeartPulse, Search } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getNextSequence } from "@/lib/sequences";

export function DataMigrationCard() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [status, setStatus] = useState<'idle' | 'scanning' | 'migrating' | 'finished'>('idle');
    const [report, setReport] = useState<{ total: number, toFix: number, fixed: number, errors: number, orphanedGuardians: number } | null>(null);

    const checkStatus = async () => {
        if (!user) return;
        setStatus('scanning');
        try {
            const qPlayers = query(collection(db, "players"), where("userId", "==", user.uid));
            const snapPlayers = await getDocs(qPlayers);
            const players = snapPlayers.docs.map(d => d.data());
            const toFix = players.filter(p => !p.professionalId || p.professionalId.startsWith('ID-') || !p.lastRegistrationRef).length;
            const guardianIds = Array.from(new Set(snapPlayers.docs.map(d => d.data().guardianId).filter(Boolean)));
            let orphanedGuardians = 0;
            for (const gid of guardianIds as string[]) {
                try {
                    const gSnap = await getDocs(query(
                        collection(db, "guardians"), 
                        where("userId", "==", user.uid),
                        where("__name__", "==", gid)
                    ));
                    if (gSnap.empty) orphanedGuardians++;
                } catch (e) { orphanedGuardians++; }
            }
            setReport({ total: players.length, toFix: toFix, fixed: 0, errors: 0, orphanedGuardians: orphanedGuardians });
            setStatus('idle');
        } catch (e) { setStatus('idle'); }
    };

    useEffect(() => { checkStatus(); }, [user]);

    const runReferenceMigration = async () => {
        if (!user) return;
        setStatus('migrating');
        try {
            // Migration des références pour les collections financières
            const collections = ['advances', 'bonuses', 'payments'];
            const prefixes: Record<string, any> = { advances: 'ADV', bonuses: 'PRI', payments: 'PAY' };

            for (const col of collections) {
                const q = query(collection(db, col), where("userId", "==", user.uid));
                const snap = await getDocs(q);
                const toFix = snap.docs.filter(d => !d.data().reference);
                
                for (const docSnap of toFix) {
                    await runTransaction(db, async (transaction) => {
                        const refCode = await getNextSequence(transaction, user.uid, prefixes[col]);
                        transaction.update(docSnap.ref, { reference: refCode, updatedAt: serverTimestamp() });
                    });
                }
            }

            toast({ title: "Séquences financières initialisées" });
            setStatus('idle');
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur migration" });
            setStatus('idle');
        }
    };

    const runMigration = async () => {
        if (!user) return;
        setStatus('migrating');
        const currentYear = new Date().getFullYear().toString();
        try {
            const q = query(collection(db, "players"), where("userId", "==", user.uid));
            const snap = await getDocs(q);
            const guardianIds = Array.from(new Set(snap.docs.map(d => d.data().guardianId).filter(Boolean)));
            for (const gid of guardianIds as string[]) {
                try { await setDoc(doc(db, "guardians", gid), { userId: user.uid, updatedAt: serverTimestamp() }, { merge: true }); } catch (e) {}
            }
            const playersToFix = snap.docs.filter(d => !d.data().professionalId || d.data().professionalId.startsWith('ID-') || !d.data().lastRegistrationRef);
            for (const playerDoc of playersToFix) {
                try {
                    await runTransaction(db, async (transaction) => {
                        const countersRef = doc(db, "clubs", user.uid, "internal", "counters");
                        const countersSnap = await transaction.get(countersRef);
                        let playerSeq = 1; let regSeq = 1;
                        if (countersSnap.exists()) { const d = countersSnap.data(); playerSeq = (d.playerCount || 0) + 1; regSeq = (d.regCount || 0) + 1; }
                        transaction.set(countersRef, { playerCount: playerSeq, regCount: regSeq, lastUpdated: serverTimestamp() }, { merge: true });
                        transaction.update(playerDoc.ref, { professionalId: `JOU-${playerSeq.toString().padStart(4, '0')}`, lastRegistrationRef: `INS-${currentYear}-${regSeq.toString().padStart(4, '0')}`, updatedAt: serverTimestamp() });
                    });
                } catch (e) {}
            }
            toast({ title: "Base synchronisée" }); await checkStatus();
        } catch (e) { setStatus('idle'); }
    };

    return (
        <Card className="border-none shadow-2xl bg-card rounded-3xl md:rounded-[40px] overflow-hidden">
            <CardHeader className="p-6 md:p-8 border-b border-border">
                <div className="flex items-center gap-4">
                    <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500"><Database className="h-5 w-5 md:h-6 md:w-6" /></div>
                    <div><CardTitle className="text-base md:text-lg font-black uppercase italic tracking-tighter leading-none">Maintenance Base</CardTitle><CardDescription className="text-[8px] md:text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-1 md:mt-2">Restauration des accès et numérotation séquentielle.</CardDescription></div>
                </div>
            </CardHeader>
            <CardContent className="p-6 md:p-8 space-y-6 md:space-y-8">
                {status === 'scanning' ? (
                    <div className="py-10 flex flex-col items-center gap-4"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="text-[10px] font-black uppercase text-slate-500">Audit d'intégrité...</p></div>
                ) : (
                    <div className="space-y-6 md:space-y-8">
                        {report && (
                            <div className="grid grid-cols-3 gap-3 md:gap-4">
                                <div className="p-3 md:p-4 bg-muted/30 rounded-xl md:rounded-2xl border border-border"><p className="text-[7px] md:text-[8px] font-black text-slate-500 uppercase mb-1">Effectif</p><p className="text-sm md:text-xl font-black text-foreground italic">{report.total}</p></div>
                                <div className="p-3 md:p-4 bg-muted/30 rounded-xl md:rounded-2xl border border-border"><p className="text-[7px] md:text-[8px] font-black text-slate-500 uppercase mb-1">Anomalies</p><p className={cn("text-sm md:text-xl font-black italic", report.toFix > 0 ? "text-amber-500" : "text-emerald-500")}>{report.toFix}</p></div>
                                <div className="p-3 md:p-4 bg-muted/30 rounded-xl md:rounded-2xl border border-border"><p className="text-[7px] md:text-[8px] font-black text-slate-500 uppercase mb-1">Invisibles</p><p className={cn("text-sm md:text-xl font-black italic", report.orphanedGuardians > 0 ? "text-red-500" : "text-emerald-500")}>{report.orphanedGuardians}</p></div>
                            </div>
                        )}
                        <div className="p-5 md:p-8 bg-amber-500/5 border-2 border-dashed border-amber-500/20 rounded-2xl md:rounded-[32px] space-y-6">
                            <div className="flex items-start gap-3 md:gap-4"><AlertTriangle className="h-5 w-5 md:h-6 md:w-6 text-amber-500 shrink-0" /><div className="space-y-1"><h4 className="text-xs md:text-sm font-black text-foreground uppercase italic leading-none">Outil de Synchronisation</h4><p className="text-[8px] md:text-[10px] font-medium text-slate-500 leading-relaxed">Restauration forcée de la visibilité et initialisation des séquences officielles.</p></div></div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Button onClick={runMigration} disabled={status === 'migrating'} className="h-12 md:h-14 bg-secondary text-foreground font-black uppercase text-[10px] rounded-xl shadow-md">{status === 'migrating' ? <Loader2 className="h-4 w-4 animate-spin" /> : "Réparer Joueurs"}</Button>
                                <Button onClick={runReferenceMigration} disabled={status === 'migrating'} className="h-12 md:h-14 bg-primary text-black font-black uppercase text-[10px] rounded-xl shadow-md">{status === 'migrating' ? <Loader2 className="h-4 w-4 animate-spin" /> : "Initialiser Séquences"}</Button>
                            </div>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
