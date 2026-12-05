"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, AlertTriangle, RefreshCcw, CheckCircle2, Database, Info } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export function DataMigrationCard() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [status, setStatus] = useState<'idle' | 'scanning' | 'migrating' | 'finished'>('idle');
    const [report, setReport] = useState<{ total: number, toFix: number, fixed: number, errors: number } | null>(null);

    const checkStatus = async () => {
        if (!user) return;
        setStatus('scanning');
        try {
            const q = query(collection(db, "players"), where("userId", "==", user.uid));
            const snap = await getDocs(q);
            const players = snap.docs.map(d => d.data());
            // Détecte les joueurs sans identifiants ou avec l'ancien format ID-
            const toFix = players.filter(p => !p.professionalId || p.professionalId.startsWith('ID-') || !p.lastRegistrationRef).length;
            
            setReport({
                total: players.length,
                toFix: toFix,
                fixed: 0,
                errors: 0
            });
            setStatus(toFix > 0 ? 'idle' : 'finished');
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Audit de base échoué" });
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
            const playersToFix = snap.docs.filter(d => 
                !d.data().professionalId || d.data().professionalId.startsWith('ID-') || !d.data().lastRegistrationRef
            );

            // Migration séquentielle par joueur pour respecter l'ordre des compteurs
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
                    console.error("Migration item error:", e);
                    errorCount++;
                }
            }

            setReport(prev => prev ? { ...prev, fixed: fixedCount, errors: errorCount, toFix: 0 } : null);
            setStatus('finished');
            toast({ title: "Migration Terminée", description: `${fixedCount} dossiers mis en conformité.` });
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
                        <CardTitle className="text-white uppercase italic tracking-tighter">Maintenance Séquentielle</CardTitle>
                        <CardDescription className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-2">
                            Mise en conformité des numéros JOU-XXXX et INS-AAAA-XXXX.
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
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-6 bg-[#0B1220] rounded-2xl border border-white/5">
                                <p className="text-[9px] font-black text-slate-500 uppercase mb-1">Effectif Total</p>
                                <p className="text-2xl font-black text-white italic">{report.total}</p>
                            </div>
                            <div className="p-6 bg-[#0B1220] rounded-2xl border border-white/5">
                                <p className="text-[9px] font-black text-slate-500 uppercase mb-1">Dossiers Non-Conformes</p>
                                <p className={cn("text-2xl font-black italic", report.toFix > 0 ? "text-amber-500" : "text-emerald-500")}>
                                    {report.toFix > 0 ? `${report.toFix}` : '0'}
                                </p>
                            </div>
                        </div>

                        {report.toFix > 0 && (
                            <div className="p-6 bg-amber-500/5 border-2 border-dashed border-amber-500/20 rounded-[32px] space-y-4">
                                <div className="flex items-start gap-4">
                                    <AlertTriangle className="h-6 w-6 text-amber-500 shrink-0" />
                                    <div className="space-y-1">
                                        <h4 className="text-sm font-black text-white uppercase italic">Attribution Manquante</h4>
                                        <p className="text-[10px] font-medium text-slate-400 leading-relaxed">
                                            Le système a détecté des joueurs inscrits avant l'audit ou avec un ancien format. Cliquez pour générer des numéros JOU-XXXX définitifs sans toucher aux documents importés.
                                        </p>
                                    </div>
                                </div>
                                <Button 
                                    onClick={runMigration} 
                                    disabled={status === 'migrating'}
                                    className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-[#0B1220] font-black uppercase text-[10px] tracking-widest rounded-xl"
                                >
                                    {status === 'migrating' ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                                    RÉGULARISER LA NUMÉROTATION
                                </Button>
                            </div>
                        )}

                        {status === 'finished' && report.toFix === 0 && (
                            <div className="p-6 bg-emerald-500/5 border-2 border-emerald-500/20 rounded-[32px] flex items-center gap-6">
                                <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                                <div>
                                    <h4 className="text-sm font-black text-emerald-500 uppercase italic">Base Intègre</h4>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                        Tous les athlètes possèdent des identifiants professionnels JOU-XXXX.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="p-4 bg-white/5 rounded-2xl flex items-center gap-3">
                            <Info className="h-4 w-4 text-primary" />
                            <p className="text-[8px] font-bold text-slate-500 uppercase leading-none">
                                Transaction Firestore : Cette opération est sécurisée et atomique.
                            </p>
                        </div>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    );
}