"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, AlertTriangle, RefreshCcw, CheckCircle2, Database, Info, Users, HeartPulse } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, runTransaction, serverTimestamp, writeBatch } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export function DataMigrationCard() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [status, setStatus] = useState<'idle' | 'scanning' | 'migrating' | 'finished'>('idle');
    const [report, setReport] = useState<{ total: number, toFix: number, fixed: number, errors: number, orphanedGuardians: number } | null>(null);

    const checkStatus = async () => {
        if (!user) return;
        setStatus('scanning');
        try {
            // 1. Audit des Joueurs (Numérotation)
            const qPlayers = query(collection(db, "players"), where("userId", "==", user.uid));
            const snapPlayers = await getDocs(qPlayers);
            const players = snapPlayers.docs.map(d => d.data());
            const toFix = players.filter(p => !p.professionalId || p.professionalId.startsWith('ID-') || !p.lastRegistrationRef).length;
            
            // 2. Audit des Tuteurs (Visibilité)
            // On cherche les tuteurs via les IDs stockés dans les joueurs du club pour contourner les problèmes de userId manquant
            const guardianIds = Array.from(new Set(snapPlayers.docs.map(d => d.data().guardianId).filter(Boolean)));
            let orphanedGuardians = 0;
            
            // On vérifie par lots si on peut les lire
            for (const gid of guardianIds as string[]) {
                const gSnap = await getDocs(query(collection(db, "guardians"), where("__name__", "==", gid)));
                if (gSnap.empty) {
                    // Si on ne peut pas lire le tuteur alors qu'il est lié à un joueur du club, 
                    // c'est qu'il lui manque le userId (ou qu'il est supprimé)
                    orphanedGuardians++;
                }
            }

            setReport({
                total: players.length,
                toFix: toFix,
                fixed: 0,
                errors: 0,
                orphanedGuardians: orphanedGuardians
            });
            setStatus((toFix > 0 || orphanedGuardians > 0) ? 'idle' : 'finished');
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Audit de base échoué" });
            setStatus('idle');
        }
    };

    useEffect(() => {
        checkStatus();
    }, [user]);

    const runMigration = async () => {
        if (!user) return;
        setStatus('migrating');
        const currentYear = new Date().getFullYear().toString();
        let fixedCount = 0;
        let errorCount = 0;

        try {
            const q = query(collection(db, "players"), where("userId", "==", user.uid));
            const snap = await getDocs(q);
            
            // Étape 1 : Récupérer et corriger les tuteurs (Priorité visibilité)
            const guardianIds = Array.from(new Set(snap.docs.map(d => d.data().guardianId).filter(Boolean)));
            for (const gid of guardianIds as string[]) {
                try {
                    // On force la ré-écriture du userId sur le document tuteur s'il est lié à un joueur actif
                    const gRef = doc(db, "guardians", gid);
                    await setDoc(gRef, { userId: user.uid, updatedAt: serverTimestamp() }, { merge: true });
                } catch (e) {
                    console.error("Guardian recovery failed for", gid, e);
                }
            }

            // Étape 2 : Numérotation séquentielle des joueurs
            const playersToFix = snap.docs.filter(d => 
                !d.data().professionalId || d.data().professionalId.startsWith('ID-') || !d.data().lastRegistrationRef
            );

            for (const playerDoc of playersToFix) {
                try {
                    await runTransaction(db, async (transaction) => {
                        const countersRef = doc(db, "clubs", user.uid, "internal", "counters");
                        const countersSnap = await transaction.get(countersRef);
                        
                        let playerSeq = 1;
                        let regSeq = 1;
                        
                        if (countersSnap.exists()) {
                            const data = countersSnap.data();
                            playerSeq = (data.playerCount || 0) + 1;
                            regSeq = (data.regCount || 0) + 1;
                        }
                        
                        transaction.set(countersRef, { 
                            playerCount: playerSeq, 
                            regCount: regSeq,
                            lastUpdated: serverTimestamp() 
                        }, { merge: true });

                        const profId = `JOU-${playerSeq.toString().padStart(4, '0')}`;
                        const regRef = `INS-${currentYear}-${regSeq.toString().padStart(4, '0')}`;

                        transaction.update(playerDoc.ref, {
                            professionalId: profId,
                            lastRegistrationRef: regRef,
                            updatedAt: serverTimestamp()
                        });
                    });
                    fixedCount++;
                } catch (e) {
                    errorCount++;
                }
            }

            await checkStatus();
            toast({ title: "Base de données synchronisée", description: "La visibilité et la numérotation ont été rétablies." });
        } catch (e) {
            console.error("Global migration error:", e);
            setStatus('idle');
        }
    };

    return (
        <Card className="border-none shadow-xl bg-[#111C2E] rounded-[32px] overflow-hidden">
            <CardHeader className="p-8 border-b border-white/5">
                <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                        <Database className="h-6 w-6" />
                    </div>
                    <div>
                        <CardTitle className="text-white uppercase italic tracking-tighter">Maintenance & Visibilité</CardTitle>
                        <CardDescription className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-2">
                            Restauration de l'accès aux familles et numérotation JOU-XXXX.
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
                {status === 'scanning' ? (
                    <div className="py-10 flex flex-col items-center gap-4">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <p className="text-[10px] font-black uppercase text-slate-500">Audit de l'intégrité séquentielle...</p>
                    </div>
                ) : report ? (
                    <div className="space-y-6">
                        <div className="grid grid-cols-3 gap-4">
                            <div className="p-4 bg-[#0B1220] rounded-2xl border border-white/5">
                                <p className="text-[8px] font-black text-slate-500 uppercase mb-1">Effectif Total</p>
                                <p className="text-xl font-black text-white italic">{report.total}</p>
                            </div>
                            <div className="p-4 bg-[#0B1220] rounded-2xl border border-white/5">
                                <p className="text-[8px] font-black text-slate-500 uppercase mb-1">Non-Conformes</p>
                                <p className={cn("text-xl font-black italic", report.toFix > 0 ? "text-amber-500" : "text-emerald-500")}>
                                    {report.toFix}
                                </p>
                            </div>
                            <div className="p-4 bg-[#0B1220] rounded-2xl border border-white/5">
                                <p className="text-[8px] font-black text-slate-500 uppercase mb-1">Invisibles (Audit)</p>
                                <p className={cn("text-xl font-black italic", report.orphanedGuardians > 0 ? "text-red-500" : "text-emerald-500")}>
                                    {report.orphanedGuardians}
                                </p>
                            </div>
                        </div>

                        {(report.toFix > 0 || report.orphanedGuardians > 0) ? (
                            <div className="p-6 bg-amber-500/5 border-2 border-dashed border-amber-500/20 rounded-[32px] space-y-4">
                                <div className="flex items-start gap-4">
                                    <AlertTriangle className="h-6 w-6 text-amber-500 shrink-0" />
                                    <div className="space-y-1">
                                        <h4 className="text-sm font-black text-white uppercase italic">Anomalies de base détectées</h4>
                                        <p className="text-[10px] font-medium text-slate-400 leading-relaxed">
                                            Le système a détecté des dossiers orphelins (invisibles dans la liste) ou sans numérotation officielle.
                                            Cliquez pour restaurer la visibilité de Monsieur **Zakaria Boukhari** et des autres dossiers impactés.
                                        </p>
                                    </div>
                                </div>
                                <Button 
                                    onClick={runMigration} 
                                    disabled={status === 'migrating'}
                                    className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-[#0B1220] font-black uppercase text-[10px] tracking-widest rounded-xl"
                                >
                                    {status === 'migrating' ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                                    RÉPARER LA VISIBILITÉ & NUMÉROTATION
                                </Button>
                            </div>
                        ) : (
                            <div className="p-6 bg-emerald-500/5 border-2 border-emerald-500/20 rounded-[32px] flex items-center gap-6">
                                <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                                <div>
                                    <h4 className="text-sm font-black text-emerald-500 uppercase italic">Base de données saine</h4>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                        Toutes les familles sont visibles et les athlètes possèdent des IDs certifiés.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="p-4 bg-white/5 rounded-2xl flex items-center gap-3">
                            <Info className="h-4 w-4 text-primary" />
                            <p className="text-[8px] font-bold text-slate-500 uppercase leading-none">
                                Transaction Firestore : Opération sécurisée respectant vos droits d'accès.
                            </p>
                        </div>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    );
}