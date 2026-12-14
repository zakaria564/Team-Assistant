"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    DollarSign, 
    HandCoins, 
    Gift, 
    History, 
    TrendingUp, 
    TrendingDown, 
    ArrowUpRight, 
    Users, 
    PlusCircle,
    Loader2,
    Calendar,
    ChevronRight,
    Search,
    AlertTriangle,
    RefreshCcw,
    Database
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/kpi-card";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { formatAppDate } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { 
    BarChart, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend
} from "recharts";
import { Badge } from "@/components/ui/badge";

export default function FinancialsDashboardPage() {
    const [user] = useAuthState(auth);
    const [advances, setAdvances] = useState<any[]>([]);
    const [bonuses, setBonuses] = useState<any[]>([]);
    const [movements, setMovements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const fetchData = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        // Listener for Advances
        const unsubAdvances = onSnapshot(
            query(collection(db, "advances"), where("userId", "==", user.uid)),
            (snap) => {
                setAdvances(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            },
            (err) => console.error("Advances fetch error:", err)
        );

        // Listener for Bonuses
        const unsubBonuses = onSnapshot(
            query(collection(db, "bonuses"), where("userId", "==", user.uid)),
            (snap) => {
                setBonuses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            },
            (err) => console.error("Bonuses fetch error:", err)
        );

        // Listener for Movements (The one triggering the index error)
        const unsubMovements = onSnapshot(
            query(
                collection(db, "financialMovements"), 
                where("userId", "==", user.uid), 
                orderBy("date", "desc"), 
                limit(10)
            ),
            (snap) => {
                setMovements(snap.docs.map(d => ({ id: d.id, ...d.data() })));
                setLoading(false);
                setError(null);
            },
            (err: any) => {
                console.error("Movements fetch error:", err);
                setLoading(false);
                if (err.code === 'failed-precondition' || err.message?.includes("index")) {
                    setError("INDEX_REQUIRED");
                } else {
                    setError("Erreur de récupération des données.");
                }
            }
        );

        return () => { 
            unsubAdvances(); 
            unsubBonuses(); 
            unsubMovements(); 
        };
    }, [user, refreshKey]);

    useEffect(() => {
        const unsub = fetchData();
        return () => { if (unsub) unsub(); };
    }, [fetchData]);

    const stats = useMemo(() => {
        const totalAdvances = advances.reduce((sum, a) => sum + (a.amount || 0), 0);
        const repaidAdvances = advances.reduce((sum, a) => sum + (a.repaidAmount || 0), 0);
        const pendingAdvances = totalAdvances - repaidAdvances;

        const totalBonuses = bonuses.filter(b => b.status === 'Validée' || b.status === 'Payée' || b.status === 'Partiellement payée')
            .reduce((sum, b) => sum + (b.amount || 0), 0);
        const paidBonuses = bonuses.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
        const remainingBonuses = Math.max(0, totalBonuses - paidBonuses);

        return {
            totalAdvances,
            repaidAdvances,
            pendingAdvances,
            totalBonuses,
            paidBonuses,
            remainingBonuses,
            advancesCount: advances.length,
            bonusesCount: bonuses.length
        };
    }, [advances, bonuses]);

    const chartData = useMemo(() => {
        const data = [
            { name: "Avances", value: stats.totalAdvances || 1, fill: "#B8F34A" },
            { name: "Primes", value: stats.totalBonuses || 1, fill: "#263449" }
        ];
        return data;
    }, [stats]);

    if (loading && refreshKey === 0) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Sécurisation des flux...</p>
        </div>
    );

    if (error === "INDEX_REQUIRED") return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 text-center bg-card rounded-[40px] border-2 border-red-500/20 p-12 max-w-4xl mx-auto shadow-2xl animate-in fade-in duration-500">
            <div className="h-24 w-24 rounded-full bg-red-500/10 flex items-center justify-center">
                <Database className="h-12 w-12 text-red-500 animate-pulse" />
            </div>
            <div className="space-y-4">
                <h2 className="text-3xl font-black uppercase italic tracking-tighter text-foreground">Indexation Firestore Requise</h2>
                <p className="text-slate-500 font-bold max-w-md mx-auto leading-relaxed">
                    Le système prépare les index nécessaires pour trier vos données financières. Cette opération est automatique mais peut prendre quelques minutes.
                </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
                <Button onClick={() => setRefreshKey(prev => prev + 1)} className="bg-primary text-primary-foreground font-black uppercase tracking-widest gap-3 h-14 px-10 rounded-2xl shadow-xl hover:scale-105 transition-transform">
                    <RefreshCcw className="h-5 w-5" /> Réessayer maintenant
                </Button>
                <Button variant="outline" asChild className="h-14 px-10 rounded-2xl font-black uppercase text-[10px] tracking-widest border-border">
                    <Link href="/dashboard">Retour au menu</Link>
                </Button>
            </div>
        </div>
    );

    return (
        <div className="space-y-8 md:space-y-12 animate-in fade-in duration-700 pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2">
                    <h1 className="text-3xl md:text-6xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Avances & Primes</h1>
                    <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                        PILOTAGE DES DÉBOURS ET GRATIFICATIONS (MAD/DH).
                    </div>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <Button asChild className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-xl md:rounded-2xl h-11 md:h-14 px-4 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl transition-all active:scale-95">
                        <Link href="/dashboard/financials/advances">GÉRER AVANCES</Link>
                    </Button>
                    <Button asChild variant="outline" className="flex-1 md:flex-none border-border rounded-xl md:rounded-2xl h-11 md:h-14 px-4 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-foreground hover:bg-muted">
                        <Link href="/dashboard/financials/bonuses">GÉRER PRIMES</Link>
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-8">
                <KpiCard title="TOTAL AVANCES" value={`${stats.totalAdvances} DH`} icon={HandCoins} description={`${stats.advancesCount} dossiers`} />
                <KpiCard title="SOLDE À RÉCUPÉRER" value={`${stats.pendingAdvances} DH`} icon={TrendingDown} description="Avances non remboursées" />
                <KpiCard title="TOTAL PRIMES" value={`${stats.totalBonuses} DH`} icon={Gift} description={`${stats.bonusesCount} primes validées`} />
                <KpiCard title="RESTE À PAYER" value={`${stats.remainingBonuses} DH`} icon={TrendingUp} description="Engagements financiers" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
                <div className="lg:col-span-8 space-y-8">
                    <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden">
                        <CardHeader className="p-8 border-b border-border flex flex-row items-center justify-between">
                            <CardTitle className="text-lg md:text-xl font-black uppercase italic tracking-tighter">Répartition Budgétaire</CardTitle>
                            <TrendingUp className="h-6 w-6 text-primary" />
                        </CardHeader>
                        <CardContent className="p-8 h-[350px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#26344920" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12, fontWeight: 'bold'}} />
                                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 10}} />
                                    <Tooltip 
                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)', padding: '12px' }}
                                        cursor={{ fill: '#B8F34A10' }}
                                    />
                                    <Bar dataKey="value" radius={[10, 10, 0, 0]} barSize={60} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden">
                        <CardHeader className="p-8 border-b border-border flex flex-row items-center justify-between">
                            <CardTitle className="text-lg md:text-xl font-black uppercase italic tracking-tighter">Mouvements Récents</CardTitle>
                            <History className="h-6 w-6 text-primary" />
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-muted/30 h-14">
                                        <tr className="text-muted-foreground font-black uppercase text-[10px] tracking-widest">
                                            <th className="pl-8">Date</th>
                                            <th>Bénéficiaire</th>
                                            <th>Nature</th>
                                            <th className="text-right pr-8">Montant</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {movements.map((m) => (
                                            <tr key={m.id} className="h-16 hover:bg-muted/30 transition-colors">
                                                <td className="pl-8 text-xs font-bold">{formatAppDate(m.date)}</td>
                                                <td className="text-xs font-black uppercase italic truncate max-w-[150px] pr-4">{m.beneficiaryName || "---"}</td>
                                                <td>
                                                    <Badge className={cn(
                                                        "text-[8px] font-black uppercase px-3 h-5 border-none",
                                                        m.type === 'payment' ? "bg-primary/20 text-primary" : "bg-accent/20 text-accent"
                                                    )}>
                                                        {m.type === 'payment' ? "VERSEMENT" : "REMBOURSEMENT"}
                                                    </Badge>
                                                </td>
                                                <td className="text-right pr-8 font-black italic text-foreground">{m.amount} DH</td>
                                            </tr>
                                        ))}
                                        {movements.length === 0 && (
                                            <tr className="h-32">
                                                <td colSpan={4} className="text-center italic text-muted-foreground text-xs opacity-50">Aucun mouvement récent</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-4 space-y-8">
                    <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[40px] p-8 space-y-8">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black uppercase tracking-widest text-primary italic">Structure des Dettes</h3>
                            <PieChart width={120} height={120}>
                                <Pie 
                                    data={[
                                        { name: 'Remboursé', value: stats.repaidAdvances },
                                        { name: 'Restant', value: stats.pendingAdvances || 1 }
                                    ]} 
                                    innerRadius={30} 
                                    outerRadius={50} 
                                    paddingAngle={5} 
                                    dataKey="value"
                                >
                                    <Cell fill="#B8F34A" stroke="none" />
                                    <Cell fill="#263449" stroke="none" />
                                </Pie>
                            </PieChart>
                        </div>
                        <div className="space-y-6">
                            <div className="flex justify-between items-end border-b border-border pb-3">
                                <span className="text-[9px] font-bold text-muted-foreground uppercase">Recouvrement</span>
                                <span className="text-2xl font-black italic text-primary">
                                    {Math.round((stats.repaidAdvances / (stats.totalAdvances || 1)) * 100)}%
                                </span>
                            </div>
                            <div className="space-y-4">
                                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Dernière action</p>
                                <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-2xl border border-border">
                                    <Calendar className="h-4 w-4 text-primary" />
                                    <span className="text-xs font-bold text-foreground">
                                        {movements[0] ? formatAppDate(movements[0].date) : "Aucune transaction"}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </Card>

                    <div className="bg-[#0B1220] p-10 rounded-3xl md:rounded-[48px] shadow-2xl space-y-6 text-white border border-primary/20 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none group-hover:scale-110 transition-transform duration-700">
                            <ShieldCheck className="h-40 w-40 text-primary" />
                        </div>
                        <h3 className="text-xs font-black uppercase tracking-widest italic text-primary">Rapport Automatique</h3>
                        <p className="text-sm font-bold leading-relaxed text-slate-400">
                            Générez un bilan consolidé des avances et primes pour la clôture de la période technique.
                        </p>
                        <Button className="w-full bg-primary text-black hover:bg-[#A7E635] rounded-2xl h-14 font-black uppercase text-[10px] tracking-widest shadow-xl border-none">
                            TÉLÉCHARGER LE BILAN (PDF)
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}