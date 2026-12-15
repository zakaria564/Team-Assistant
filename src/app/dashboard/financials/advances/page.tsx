"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    DollarSign, 
    PlusCircle, 
    Search, 
    HandCoins, 
    ChevronRight, 
    ArrowLeft, 
    Loader2, 
    CheckCircle2, 
    XCircle,
    Clock,
    MoreHorizontal,
    FileText,
    Download,
    History,
    AlertTriangle,
    RefreshCcw,
    Database
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { formatAppDate, cn } from "@/lib/utils";
import { AddAdvanceModal } from "@/components/financials/add-advance-modal";
import { RepaymentModal } from "@/components/financials/repayment-modal";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";

export default function AdvancesPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    const [advances, setAdvances] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedAdvance, setSelectedAdvance] = useState<any>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const fetchAdvances = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        const q = query(
            collection(db, "advances"), 
            where("userId", "==", user.uid), 
            orderBy("date", "desc")
        );

        const unsub = onSnapshot(q, (snap) => {
            setAdvances(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            setLoading(false);
            setError(null);
        }, (err: any) => {
            console.error("Firestore Error (Advances):", err);
            setLoading(false);
            if (err.code === 'failed-precondition' || err.message?.includes("index")) {
                setError("INDEX_REQUIRED");
            } else {
                setError("Erreur de récupération.");
            }
        });

        return () => unsub();
    }, [user, refreshKey]);

    useEffect(() => {
        const unsub = fetchAdvances();
        return () => { if (unsub) unsub(); };
    }, [fetchAdvances]);

    const filteredAdvances = useMemo(() => {
        return advances.filter(a => 
            a.beneficiaryName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.reason.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [advances, searchTerm]);

    const handleValidate = async (id: string) => {
        try {
            await updateDoc(doc(db, "advances", id), { 
                status: "Accordée",
                updatedAt: serverTimestamp() 
            });
            toast({ title: "Avance validée" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    const handleCancel = async (id: string) => {
        try {
            await updateDoc(doc(db, "advances", id), { 
                status: "Annulée",
                updatedAt: serverTimestamp() 
            });
            toast({ title: "Avance annulée" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    if (loading && refreshKey === 0) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Accès au registre...</p>
        </div>
    );

    if (error === "INDEX_REQUIRED") return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 text-center bg-card rounded-[40px] border-2 border-red-500/20 p-12 max-w-4xl mx-auto shadow-2xl animate-in fade-in duration-500">
            <div className="h-24 w-24 rounded-full bg-red-500/10 flex items-center justify-center">
                <Database className="h-12 w-12 text-red-500 animate-pulse" />
            </div>
            <div className="space-y-4">
                <h2 className="text-3xl font-black uppercase italic tracking-tighter text-foreground">Indexation en cours</h2>
                <p className="text-slate-500 font-bold max-w-md mx-auto leading-relaxed">
                    Firestore prépare l'indexation pour le tri chronologique des avances. Cette opération est en cours et les données seront bientôt disponibles.
                </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
                <Button onClick={() => setRefreshKey(prev => prev + 1)} className="bg-primary text-primary-foreground font-black uppercase tracking-widest gap-3 h-14 px-10 rounded-2xl shadow-xl">
                    <RefreshCcw className="h-5 w-5" /> Actualiser
                </Button>
                <Button variant="outline" asChild className="h-14 px-10 rounded-2xl font-black uppercase text-[10px] tracking-widest border-border">
                    <Link href="/dashboard/financials">Retour Finances</Link>
                </Button>
            </div>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-secondary border border-border h-12 w-12 hover:bg-muted text-foreground">
                        <ArrowLeft className="h-6 w-6" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-foreground leading-none">Registre des Avances</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Suivi financier des débours techniques</p>
                    </div>
                </div>
                <Button onClick={() => setIsAddModalOpen(true)} className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[24px] h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl active:scale-95 transition-all">
                    <PlusCircle className="mr-3 h-5 w-5" /> NOUVELLE AVANCE
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                <div className="lg:col-span-1">
                    <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <div className="p-8 space-y-8">
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input 
                                    placeholder="Chercher bénéficiaire..."
                                    className="pl-12 h-14 bg-background border-border rounded-2xl text-xs font-bold shadow-inner"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Statistiques Rapides</h4>
                                <div className="p-6 bg-secondary/50 rounded-3xl space-y-4 border border-border">
                                    <div className="flex justify-between items-end">
                                        <span className="text-[9px] font-black text-slate-500 uppercase">En attente</span>
                                        <span className="text-2xl font-black italic text-foreground">{advances.filter(a => a.status === 'En attente de validation').length}</span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        <span className="text-[9px] font-black text-slate-500 uppercase">Actives</span>
                                        <span className="text-2xl font-black italic text-primary">{advances.filter(a => a.status === 'Accordée' || a.status === 'Partiellement remboursée').length}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-3 space-y-4">
                    {filteredAdvances.map((advance) => (
                        <div key={advance.id} className={cn(
                            "bg-card p-6 rounded-[32px] border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 hover:shadow-2xl group",
                            advance.status === 'Accordée' || advance.status === 'Partiellement remboursée' ? "border-primary/20" : "border-border"
                        )}>
                            <div className="flex items-center gap-6 min-w-0">
                                <div className="h-16 w-16 bg-muted rounded-[24px] flex items-center justify-center text-primary border border-border shadow-inner group-hover:scale-110 transition-transform">
                                    <HandCoins className="h-8 w-8" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xl font-black uppercase italic tracking-tight truncate pr-2">{advance.beneficiaryName}</h3>
                                    <div className="flex flex-wrap items-center gap-3 mt-1">
                                        <Badge className="bg-secondary text-muted-foreground border-none text-[8px] font-black uppercase px-3 h-5">{advance.beneficiaryType}</Badge>
                                        <span className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                                            <Clock className="h-3 w-3" /> {formatAppDate(advance.date)}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-2 italic line-clamp-1">{advance.reason}</p>
                                </div>
                            </div>

                            <div className="flex flex-col md:items-end gap-3 shrink-0">
                                <div className="text-right">
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant / Solde</p>
                                    <div className="flex items-center gap-3">
                                        <span className="text-2xl font-black italic text-foreground">{advance.amount} DH</span>
                                        {advance.repaidAmount > 0 && (
                                            <span className="text-sm font-black text-emerald-500 italic">(-{advance.repaidAmount})</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge className={cn(
                                        "text-[9px] font-black uppercase px-4 h-6 border-none",
                                        advance.status === 'Remboursée' ? "bg-emerald-500/10 text-emerald-500" :
                                        advance.status === 'Accordée' ? "bg-primary text-black" : 
                                        advance.status === 'Partiellement remboursée' ? "bg-emerald-500/20 text-emerald-600" :
                                        advance.status === 'Annulée' ? "bg-red-500/10 text-red-500" : "bg-muted text-slate-500"
                                    )}>
                                        {advance.status}
                                    </Badge>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted"><MoreHorizontal className="h-5 w-5" /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card">
                                            <DropdownMenuLabel className="text-[9px] font-black uppercase text-slate-500 px-3 py-2">Action de Dossier</DropdownMenuLabel>
                                            {advance.status === 'En attente de validation' && (
                                                <DropdownMenuItem onClick={() => handleValidate(advance.id)} className="rounded-xl h-11 gap-3 font-bold text-xs text-primary cursor-pointer">
                                                    <CheckCircle2 className="h-4 w-4" /> Valider l'Avance
                                                </DropdownMenuItem>
                                            )}
                                            {(advance.status === 'Accordée' || advance.status === 'Partiellement remboursée') && (
                                                <DropdownMenuItem onClick={() => setSelectedAdvance(advance)} className="rounded-xl h-11 gap-3 font-bold text-xs text-foreground cursor-pointer">
                                                    <History className="h-4 w-4 text-primary" /> Enregistrer Remboursement
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuSeparator className="bg-border" />
                                            {advance.status !== 'Remboursée' && advance.status !== 'Annulée' && (
                                                <DropdownMenuItem onClick={() => handleCancel(advance.id)} className="text-red-500 rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10 cursor-pointer">
                                                    <XCircle className="h-4 w-4" /> Annuler l'Opération
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        </div>
                    ))}
                    {filteredAdvances.length === 0 && (
                        <div className="py-32 text-center opacity-20">
                            <HandCoins className="h-20 w-20 mx-auto mb-6" />
                            <p className="text-2xl font-black uppercase italic tracking-tighter">Aucun dossier trouvé</p>
                        </div>
                    )}
                </div>
            </div>

            <AddAdvanceModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
            {selectedAdvance && <RepaymentModal advance={selectedAdvance} isOpen={!!selectedAdvance} onClose={() => setSelectedAdvance(null)} />}
        </div>
    );
}
