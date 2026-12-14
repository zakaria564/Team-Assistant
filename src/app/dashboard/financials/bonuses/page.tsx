"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    Gift, 
    PlusCircle, 
    Search, 
    ChevronRight, 
    ArrowLeft, 
    Loader2, 
    CheckCircle2, 
    XCircle,
    Clock,
    MoreHorizontal,
    FileText,
    TrendingUp,
    Users,
    Database,
    RefreshCcw,
    Trophy
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { formatAppDate, cn } from "@/lib/utils";
import { AddBonusModal } from "@/components/financials/add-bonus-modal";
import { BonusPaymentModal } from "@/components/financials/bonus-payment-modal";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Card } from "@/components/ui/card";

export default function BonusesPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    const [bonuses, setBonuses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedBonus, setSelectedBonus] = useState<any>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const fetchBonuses = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        const q = query(
            collection(db, "bonuses"), 
            where("userId", "==", user.uid), 
            orderBy("date", "desc")
        );

        const unsub = onSnapshot(q, (snap) => {
            setBonuses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            setLoading(false);
            setError(null);
        }, (err: any) => {
            console.error("Firestore Error (Bonuses):", err);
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
        const unsub = fetchBonuses();
        return () => { if (unsub) unsub(); };
    }, [fetchBonuses]);

    const filteredBonuses = useMemo(() => {
        return bonuses.filter(b => 
            b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            b.type.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [bonuses, searchTerm]);

    const handleValidate = async (id: string) => {
        try {
            await updateDoc(doc(db, "bonuses", id), { 
                status: "Validée",
                updatedAt: serverTimestamp() 
            });
            toast({ title: "Prime validée" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    const handleCancel = async (id: string) => {
        try {
            await updateDoc(doc(db, "bonuses", id), { 
                status: "Annulée",
                updatedAt: serverTimestamp() 
            });
            toast({ title: "Prime annulée" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    if (loading && refreshKey === 0) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Ouverture du coffre...</p>
        </div>
    );

    if (error === "INDEX_REQUIRED") return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 text-center bg-card rounded-[40px] border-2 border-red-500/20 p-12 max-w-4xl mx-auto shadow-2xl animate-in fade-in duration-500">
            <div className="h-24 w-24 rounded-full bg-red-500/10 flex items-center justify-center">
                <Database className="h-12 w-12 text-red-500 animate-pulse" />
            </div>
            <div className="space-y-4">
                <h2 className="text-3xl font-black uppercase italic tracking-tighter text-foreground">Indexation Primes en cours</h2>
                <p className="text-slate-500 font-bold max-w-md mx-auto leading-relaxed">
                    Firestore prépare l'indexation pour le tri chronologique des primes. Cette opération est en cours et vos données seront bientôt prêtes.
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
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-foreground leading-none">Registre des Primes</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Gestion des gratifications exceptionnelles</p>
                    </div>
                </div>
                <Button onClick={() => setIsAddModalOpen(true)} className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[24px] h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl active:scale-95 transition-all">
                    <PlusCircle className="mr-3 h-5 w-5" /> NOUVELLE PRIME
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                <div className="lg:col-span-1">
                    <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <div className="p-8 space-y-8">
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input 
                                    placeholder="Chercher une prime..."
                                    className="pl-12 h-14 bg-background border-border rounded-2xl text-xs font-bold shadow-inner"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Statistiques Primes</h4>
                                <div className="p-6 bg-secondary/50 rounded-3xl space-y-4 border border-border">
                                    <div className="flex justify-between items-end">
                                        <span className="text-[9px] font-black text-slate-500 uppercase">En attente</span>
                                        <span className="text-2xl font-black italic text-foreground">{bonuses.filter(b => b.status === 'En attente de validation').length}</span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        <span className="text-[9px] font-black text-slate-500 uppercase">Validées</span>
                                        <span className="text-2xl font-black italic text-primary">{bonuses.filter(b => b.status === 'Validée' || b.status === 'Partiellement payée').length}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-3 space-y-4">
                    {filteredBonuses.map((bonus) => (
                        <div key={bonus.id} className={cn(
                            "bg-card p-6 rounded-[32px] border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 hover:shadow-2xl group",
                            bonus.status === 'Validée' || bonus.status === 'Partiellement payée' ? "border-primary/20" : "border-border"
                        )}>
                            <div className="flex items-center gap-6 min-w-0">
                                <div className="h-16 w-16 bg-muted rounded-[24px] flex items-center justify-center text-primary border border-border shadow-inner group-hover:scale-110 transition-transform">
                                    <Trophy className="h-8 w-8" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xl font-black uppercase italic tracking-tight truncate pr-2">{bonus.name}</h3>
                                    <div className="flex flex-wrap items-center gap-3 mt-1">
                                        <Badge className="bg-secondary text-muted-foreground border-none text-[8px] font-black uppercase px-3 h-5">{bonus.type}</Badge>
                                        <span className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                                            <Clock className="h-3 w-3" /> {formatAppDate(bonus.date)}
                                        </span>
                                        {bonus.beneficiaryIds?.length > 1 && (
                                            <Badge variant="outline" className="text-[8px] font-black uppercase border-primary/30 text-primary">Collectif ({bonus.beneficiaryIds.length})</Badge>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-2 italic line-clamp-1">{bonus.reason || bonus.description}</p>
                                </div>
                            </div>

                            <div className="flex flex-col md:items-end gap-3 shrink-0">
                                <div className="text-right">
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant Prime</p>
                                    <div className="flex items-center gap-3">
                                        <span className="text-2xl font-black italic text-foreground">{bonus.amount} DH</span>
                                        {bonus.paidAmount > 0 && (
                                            <span className="text-sm font-black text-emerald-500 italic">(Payé: {bonus.paidAmount})</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge className={cn(
                                        "text-[9px] font-black uppercase px-4 h-6 border-none",
                                        bonus.status === 'Payée' ? "bg-emerald-500/10 text-emerald-500" :
                                        bonus.status === 'Validée' ? "bg-primary text-black" : 
                                        bonus.status === 'Partiellement payée' ? "bg-emerald-500/20 text-emerald-600" :
                                        bonus.status === 'Annulée' ? "bg-red-500/10 text-red-500" : "bg-muted text-slate-500"
                                    )}>
                                        {bonus.status}
                                    </Badge>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted"><MoreHorizontal className="h-5 w-5" /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card text-foreground">
                                            <DropdownMenuLabel className="text-[9px] font-black uppercase text-slate-500 px-3 py-2">Action Prime</DropdownMenuLabel>
                                            {bonus.status === 'En attente de validation' && (
                                                <DropdownMenuItem onClick={() => handleValidate(bonus.id)} className="rounded-xl h-11 gap-3 font-bold text-xs text-primary cursor-pointer">
                                                    <CheckCircle2 className="h-4 w-4" /> Valider la Prime
                                                </DropdownMenuItem>
                                            )}
                                            {(bonus.status === 'Validée' || bonus.status === 'Partiellement payée') && (
                                                <DropdownMenuItem onClick={() => setSelectedBonus(bonus)} className="rounded-xl h-11 gap-3 font-bold text-xs text-foreground cursor-pointer">
                                                    <TrendingUp className="h-4 w-4 text-primary" /> Enregistrer Paiement
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuSeparator className="bg-border" />
                                            {bonus.status !== 'Payée' && bonus.status !== 'Annulée' && (
                                                <DropdownMenuItem onClick={() => handleCancel(bonus.id)} className="text-red-500 rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10 cursor-pointer">
                                                    <XCircle className="h-4 w-4" /> Annuler Prime
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        </div>
                    ))}
                    {filteredBonuses.length === 0 && (
                        <div className="py-32 text-center opacity-20">
                            <Gift className="h-20 w-20 mx-auto mb-6" />
                            <p className="text-2xl font-black uppercase italic tracking-tighter">Aucune prime enregistrée</p>
                        </div>
                    )}
                </div>
            </div>

            <AddBonusModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
            {selectedBonus && <BonusPaymentModal bonus={selectedBonus} isOpen={!!selectedBonus} onClose={() => setSelectedBonus(null)} />}
        </div>
    );
}
