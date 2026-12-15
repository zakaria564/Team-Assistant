
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    FileText, 
    Search, 
    ArrowLeft, 
    Loader2, 
    Calendar,
    ChevronRight,
    Filter,
    Download,
    Printer,
    User,
    CheckCircle2,
    DollarSign,
    RefreshCcw,
    Database,
    ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { formatAppDate, cn } from "@/lib/utils";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ReceiptsCenterPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const [operations, setOperations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [refreshKey, setRefreshKey] = useState(0);

    const fetchData = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        // On récupère les opérations financières validées
        const unsubAdvances = onSnapshot(
            query(collection(db, "advances"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'ADV', ...d.data() }));
                setOperations(prev => [...prev.filter(o => o.opType !== 'ADV'), ...data]);
            }
        );

        const unsubBonuses = onSnapshot(
            query(collection(db, "bonuses"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PRI', ...d.data() }));
                setOperations(prev => [...prev.filter(o => o.opType !== 'PRI'), ...data]);
            }
        );

        const unsubPayments = onSnapshot(
            query(collection(db, "payments"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PAY', ...d.data() }));
                setOperations(prev => {
                    const filtered = [...prev.filter(o => o.opType !== 'PAY'), ...data];
                    // Tri final chronologique inverse
                    return filtered.sort((a: any, b: any) => {
                        const dateA = a.date?.seconds || a.createdAt?.seconds || 0;
                        const dateB = b.date?.seconds || b.createdAt?.seconds || 0;
                        return dateB - dateA;
                    });
                });
                setLoading(false);
            }
        );

        return () => { unsubAdvances(); unsubBonuses(); unsubPayments(); };
    }, [user, refreshKey]);

    useEffect(() => {
        const unsub = fetchData();
        return () => { if (unsub) unsub(); };
    }, [fetchData]);

    const filteredOperations = useMemo(() => {
        return operations.filter(op => {
            const matchesSearch = 
                op.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.beneficiaryName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.reason?.toLowerCase().includes(searchTerm.toLowerCase());
            
            const matchesType = typeFilter === "all" || op.opType === typeFilter;
            
            return matchesSearch && matchesType;
        });
    }, [operations, searchTerm, typeFilter]);

    if (loading && refreshKey === 0) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Centre d'Audit des Reçus...</p>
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
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-foreground leading-none">Centre de Reçus</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Génération et archivage des justificatifs officiels</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardHeader className="p-8 border-b border-border bg-muted/10">
                            <CardTitle className="text-sm font-black uppercase italic tracking-widest flex items-center gap-3"><Filter className="h-4 w-4 text-primary" /> Filtres</CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500">Rechercher</label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Réf, Nom..." className="pl-10 h-11 bg-background" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500">Type d'opération</label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="h-11 bg-background"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">TOUT LE REGISTRE</SelectItem>
                                        <SelectItem value="PAY">PAIEMENTS (PAY)</SelectItem>
                                        <SelectItem value="ADV">AVANCES (ADV)</SelectItem>
                                        <SelectItem value="PRI">PRIMES (PRI)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="p-8 bg-[#0B1220] rounded-[40px] text-white space-y-6 border border-primary/20 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700 pointer-events-none"><ShieldCheck className="h-32 w-32 text-primary" /></div>
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-primary italic">Certification Pro</h4>
                        <p className="text-xs font-bold text-slate-400 leading-relaxed">Chaque document généré est certifié conforme et inclut les signatures numérisées de votre direction.</p>
                        <Button variant="outline" asChild className="w-full border-white/10 hover:bg-white/5 h-12 rounded-xl text-[10px] font-black uppercase"><Link href="/dashboard/settings?tab=visual">GÉRER LES SIGNATURES</Link></Button>
                    </div>
                </div>

                <div className="lg:col-span-3 space-y-4">
                    {filteredOperations.length > 0 ? filteredOperations.map((op) => (
                        <div key={`${op.opType}-${op.id}`} className="bg-card p-4 md:p-6 rounded-[32px] border border-border hover:border-primary/20 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 group hover:shadow-xl">
                            <div className="flex items-center gap-6 min-w-0">
                                <div className={cn(
                                    "h-14 w-14 rounded-2xl flex items-center justify-center border border-border shadow-inner group-hover:scale-110 transition-transform",
                                    op.opType === 'ADV' ? "bg-orange-500/10 text-orange-500" :
                                    op.opType === 'PRI' ? "bg-yellow-500/10 text-yellow-500" : "bg-emerald-500/10 text-emerald-500"
                                )}>
                                    <FileText className="h-6 w-6" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Badge variant="outline" className="font-mono text-[9px] border-primary/20 text-primary h-5">{op.reference || "RÉF-PENDING"}</Badge>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase">{formatAppDate(op.date || op.createdAt)}</span>
                                    </div>
                                    <h3 className="text-lg font-black uppercase italic tracking-tight truncate pr-2">{op.beneficiaryName || "Bénéficiaire Inconnu"}</h3>
                                    <p className="text-[10px] text-slate-500 font-bold uppercase truncate max-w-md">{op.description || op.reason || "Opération financière"}</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between md:justify-end gap-6 shrink-0 pt-4 md:pt-0 border-t md:border-none border-border/50">
                                <div className="text-left md:text-right">
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant de l'opération</p>
                                    <p className="text-2xl font-black italic text-foreground">{op.amount || op.totalAmount} DH</p>
                                </div>
                                <Button asChild className="h-12 w-12 rounded-xl bg-primary text-black hover:scale-105 transition-transform shadow-lg">
                                    <Link href={`/dashboard/financials/receipts/${op.opType}-${op.id}`}>
                                        <Download className="h-5 w-5" />
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    )) : (
                        <div className="py-32 text-center bg-muted/10 rounded-[48px] border-4 border-dashed border-border opacity-20">
                            <FileText className="h-20 w-20 mx-auto mb-6" />
                            <p className="text-2xl font-black uppercase italic tracking-tighter">Aucune opération disponible</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
