"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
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
    Trophy,
    User,
    ClipboardList,
    PieChart as PieChartIcon,
    Calendar,
    BarChart3,
    Download,
    ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { formatAppDate, cn } from "@/lib/utils";
import { AddBonusModal } from "@/components/financials/add-bonus-modal";
import { BonusPaymentModal } from "@/components/financials/bonus-payment-modal";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { KpiCard } from "@/components/kpi-card";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";
import jspdf from "jspdf";
import html2canvas from "html2canvas";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function BonusesPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    const [bonuses, setBonuses] = useState<any[]>([]);
    const [players, setPlayers] = useState<any[]>([]);
    const [coaches, setCoaches] = useState<any[]>([]);
    const [clubInfo, setClubInfo] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedBonus, setSelectedBonus] = useState<any>(null);
    const [activeTab, setActiveTab] = useState("players");
    
    const reportRef = useRef<HTMLDivElement>(null);

    const fetchBonuses = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        // Fetch Club Info
        const unsubClub = onSnapshot(doc(db, "clubs", user.uid), (snap) => {
            if (snap.exists()) setClubInfo(snap.data());
        });

        // Fetch Bonuses
        const qBonuses = query(
            collection(db, "bonuses"), 
            where("userId", "==", user.uid)
        );

        const unsubBonuses = onSnapshot(qBonuses, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            setBonuses(data.sort((a: any, b: any) => (b.date?.seconds || 0) - (a.date?.seconds || 0)));
            setLoading(false);
        }, (err: any) => {
            console.error(err);
            setLoading(false);
            if (err.code === 'failed-precondition') setError("INDEX_REQUIRED");
        });

        // Fetch Beneficiaries info
        const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
            setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
            setCoaches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        return () => {
            unsubClub();
            unsubBonuses();
            unsubPlayers();
            unsubCoaches();
        };
    }, [user]);

    useEffect(() => {
        const unsub = fetchBonuses();
        return () => { if (unsub) unsub(); };
    }, [fetchBonuses]);

    const filteredBonuses = useMemo(() => {
        const beneficiaryType = activeTab === "players" ? "player" : "coach";
        return bonuses.filter(b => {
            const matchesType = b.beneficiaryType === beneficiaryType;
            const matchesSearch = b.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                b.categoryName?.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesType && matchesSearch;
        });
    }, [bonuses, searchTerm, activeTab]);

    const stats = useMemo(() => {
        const playerBonuses = bonuses.filter(b => b.beneficiaryType === 'player');
        const coachBonuses = bonuses.filter(b => b.beneficiaryType === 'coach');

        const getSummary = (list: any[]) => {
            const validBonuses = list.filter(b => b.status !== 'Annulée' && b.status !== 'Brouillon');
            const total = validBonuses.reduce((sum, b) => sum + (b.amount || 0), 0);
            const paid = validBonuses.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
            const count = new Set(validBonuses.flatMap(b => b.beneficiaryIds || [])).size;
            return { total, paid, remaining: total - paid, count };
        };

        const playerStats = getSummary(playerBonuses);
        const coachStats = getSummary(coachBonuses);

        const catMap: Record<string, number> = {};
        bonuses.filter(b => b.status === 'Validée' || b.status === 'Payée' || b.status === 'Partiellement payée')
               .forEach(b => {
                    const cat = b.categoryName || "Autre";
                    catMap[cat] = (catMap[cat] || 0) + (b.amount || 0);
               });
        
        const chartData = Object.entries(catMap).map(([name, value]) => ({ name, value }));

        return { 
            playerStats, 
            coachStats, 
            totalAmount: playerStats.total + coachStats.total,
            totalPaid: playerStats.paid + coachStats.paid,
            totalRemaining: (playerStats.total + coachStats.total) - (playerStats.paid + coachStats.paid),
            chartData
        };
    }, [bonuses]);

    const handleDownloadReport = async () => {
        if (!reportRef.current) return;
        setGeneratingPdf(true);
        try {
            const canvas = await html2canvas(reportRef.current, {
                scale: 2,
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const pdf = new jspdf('p', 'pt', 'a4');
            const imgWidth = pdf.internal.pageSize.getWidth();
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
            pdf.save(`bilan_primes_${activeTab}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
            
            toast({ title: "Bilan généré", description: "Le rapport PDF a été téléchargé." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Erreur PDF", description: "Échec de la capture du document." });
        } finally {
            setGeneratingPdf(false);
        }
    };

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

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Sécurisation des flux financiers...</p>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-secondary border border-border h-12 w-12 hover:bg-muted text-foreground">
                        <ArrowLeft className="h-6 w-6" />
                    </Button>
                    <div>
                        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter italic text-foreground leading-none">Gestion des Primes</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Pilotage des gratifications sportives et techniques</p>
                    </div>
                </div>
                <Button onClick={() => setIsAddModalOpen(true)} className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[24px] h-12 md:h-16 px-6 md:px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl transition-all hover:scale-[1.02]">
                    <PlusCircle className="mr-3 h-5 w-5" /> NOUVELLE PRIME
                </Button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-8">
                <KpiCard title="TOTAL JOUEURS" value={`${stats.playerStats.total} DH`} icon={Users} description={`${stats.playerStats.count} athlètes récompensés`} />
                <KpiCard title="TOTAL STAFF" value={`${stats.coachStats.total} DH`} icon={ClipboardList} description={`${stats.coachStats.count} membres du staff`} />
                <KpiCard title="TOTAL GÉNÉRAL" value={`${stats.totalAmount} DH`} icon={TrendingUp} description="Engagement financier total" />
                <KpiCard title="RESTE À PAYER" value={`${stats.totalRemaining} DH`} icon={Clock} description="Primes en attente de versement" extra={<Badge className="bg-red-500/10 text-red-500 text-[8px] font-black">SOLDE</Badge>} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
                <div className="lg:col-span-8 space-y-6 md:space-y-10">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="bg-card border border-border h-14 md:h-20 p-1.5 rounded-[32px] md:rounded-[40px] mb-8 shadow-xl w-full md:w-fit">
                            <TabsTrigger value="players" className="flex-1 md:flex-none rounded-[28px] md:rounded-[36px] font-black uppercase text-[10px] md:text-xs tracking-widest px-8 md:px-12 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                <Users className="h-4 w-4 mr-2" /> JOUEURS
                            </TabsTrigger>
                            <TabsTrigger value="coaches" className="flex-1 md:flex-none rounded-[28px] md:rounded-[36px] font-black uppercase text-[10px] md:text-xs tracking-widest px-8 md:px-12 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                <ClipboardList className="h-4 w-4 mr-2" /> ENTRAÎNEURS
                            </TabsTrigger>
                        </TabsList>

                        <div className="flex flex-col md:flex-row items-center gap-4 mb-8">
                            <div className="relative flex-1 w-full">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                                <Input 
                                    placeholder={`Rechercher une prime ${activeTab === 'players' ? 'joueur' : 'coach'}...`}
                                    className="pl-12 h-14 bg-card border-border rounded-2xl focus-visible:ring-primary font-bold text-foreground shadow-xl"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>

                        <TabsContent value="players" className="space-y-4 outline-none">
                            <BonusList 
                                bonuses={filteredBonuses} 
                                onValidate={handleValidate} 
                                onCancel={handleCancel} 
                                onPay={setSelectedBonus} 
                                type="player"
                            />
                        </TabsContent>
                        <TabsContent value="coaches" className="space-y-4 outline-none">
                            <BonusList 
                                bonuses={filteredBonuses} 
                                onValidate={handleValidate} 
                                onCancel={handleCancel} 
                                onPay={setSelectedBonus} 
                                type="coach"
                            />
                        </TabsContent>
                    </Tabs>
                </div>

                <div className="lg:col-span-4 space-y-8">
                    <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardHeader className="p-8 border-b border-border">
                            <CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3">
                                <PieChartIcon className="h-5 w-5 text-primary" /> Répartition
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 h-[350px]">
                            {stats.chartData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={stats.chartData}
                                            innerRadius={60}
                                            outerRadius={100}
                                            paddingAngle={5}
                                            dataKey="value"
                                        >
                                            {stats.chartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={['#B8F34A', '#263449', '#64748B', '#F59E0B'][index % 4]} stroke="none" />
                                            ))}
                                        </Pie>
                                        <Tooltip 
                                            contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)' }}
                                            formatter={(value: any) => `${value} DH`}
                                        />
                                        <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: '20px' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center text-center p-10 opacity-20">
                                    <div className="space-y-4">
                                        <BarChart3 className="h-12 w-12 mx-auto" />
                                        <p className="text-xs font-black uppercase tracking-widest">Données insuffisantes</p>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <div className="bg-[#0B1220] p-10 rounded-3xl md:rounded-[48px] shadow-2xl space-y-6 text-white border border-primary/20 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none group-hover:scale-110 transition-transform duration-700">
                            <ShieldCheck className="h-40 w-40 text-primary" />
                        </div>
                        <h3 className="text-xs font-black uppercase tracking-widest italic text-primary">Bilan Consolidé</h3>
                        <p className="text-sm font-bold leading-relaxed text-slate-400">
                            Générez un rapport détaillé des primes {activeTab === 'players' ? 'joueurs' : 'entraîneurs'} au format PDF pour vos archives.
                        </p>
                        <Button 
                            onClick={handleDownloadReport}
                            disabled={generatingPdf || filteredBonuses.length === 0}
                            className="w-full bg-primary text-black hover:bg-[#A7E635] rounded-2xl h-14 font-black uppercase text-[10px] tracking-widest shadow-xl border-none"
                        >
                            {generatingPdf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                            TÉLÉCHARGER LE BILAN (PDF)
                        </Button>
                    </div>
                </div>
            </div>

            {/* Hidden component for PDF generation - positioned off-screen for html2canvas layout calculation */}
            <div className="fixed -left-[9999px] top-0 pointer-events-none">
                <div ref={reportRef} className="p-20 bg-white text-black w-[800px]">
                    <div className="flex justify-between items-start border-b-4 border-black pb-10 mb-10">
                        <div>
                            <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-2">{clubInfo?.clubName || "CLUB SPORTIF"}</h1>
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Bilan des Primes - Section {activeTab === 'players' ? 'Athlètes' : 'Technique'}</p>
                            <p className="text-xs font-bold text-slate-400 mt-1">Édité le {format(new Date(), 'dd MMMM yyyy', { locale: fr })}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-black uppercase tracking-widest text-primary">Team Assistant Pro</p>
                            <p className="text-[10px] font-bold text-slate-400">Rapport Financier Certifié</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-10 mb-16">
                        <div className="p-6 bg-slate-100 rounded-3xl">
                            <p className="text-[10px] font-black uppercase text-slate-500 mb-2">Total Attribué</p>
                            <p className="text-3xl font-black italic">{activeTab === 'players' ? stats.playerStats.total : stats.coachStats.total} DH</p>
                        </div>
                        <div className="p-6 bg-slate-100 rounded-3xl">
                            <p className="text-[10px] font-black uppercase text-slate-500 mb-2">Total Versé</p>
                            <p className="text-3xl font-black italic text-emerald-600">{activeTab === 'players' ? stats.playerStats.paid : stats.coachStats.paid} DH</p>
                        </div>
                        <div className="p-6 bg-slate-100 rounded-3xl border-2 border-primary/20">
                            <p className="text-[10px] font-black uppercase text-slate-500 mb-2">Solde à Régler</p>
                            <p className="text-3xl font-black italic text-red-500">{activeTab === 'players' ? stats.playerStats.remaining : stats.coachStats.remaining} DH</p>
                        </div>
                    </div>

                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-900 text-white">
                                <th className="p-4 text-[10px] font-black uppercase">Date</th>
                                <th className="p-4 text-[10px] font-black uppercase">Libellé / Nature</th>
                                <th className="p-4 text-[10px] font-black uppercase">Montant</th>
                                <th className="p-4 text-[10px] font-black uppercase">Statut</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredBonuses.map((b, i) => (
                                <tr key={i} className="border-b border-slate-200">
                                    <td className="p-4 text-xs font-bold">{formatAppDate(b.date)}</td>
                                    <td className="p-4">
                                        <p className="text-xs font-black uppercase italic">{b.name}</p>
                                        <p className="text-[9px] font-bold text-slate-500">{b.categoryName}</p>
                                    </td>
                                    <td className="p-4 text-xs font-black">{b.amount} DH</td>
                                    <td className="p-4 text-[10px] font-black uppercase">{b.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="mt-20 pt-10 border-t border-slate-200 flex justify-between">
                        <div className="text-center w-64 space-y-4">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Signature Trésorerie</p>
                            <div className="h-px bg-slate-200 w-full"></div>
                        </div>
                        <div className="text-center w-64 space-y-4">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cachet Direction</p>
                            <div className="h-px bg-slate-200 w-full"></div>
                        </div>
                    </div>
                </div>
            </div>

            <AddBonusModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
            {selectedBonus && <BonusPaymentModal bonus={selectedBonus} isOpen={!!selectedBonus} onClose={() => setSelectedBonus(null)} />}
        </div>
    );
}

function BonusList({ bonuses, onValidate, onCancel, onPay, type }: any) {
    if (bonuses.length === 0) {
        return (
            <div className="py-32 text-center bg-card rounded-[48px] border-4 border-dashed border-border opacity-20">
                <Gift className="h-20 w-20 mx-auto mb-6" />
                <p className="text-2xl font-black uppercase italic tracking-tighter">Aucune prime {type === 'player' ? 'athlète' : 'technique'}</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-4">
            {bonuses.map((bonus: any) => (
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
                                <Badge variant="outline" className="text-[8px] font-black uppercase border-primary/30 text-primary tracking-widest">{bonus.categoryName}</Badge>
                                <span className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                                    <Clock className="h-3 w-3" /> {formatAppDate(bonus.date)}
                                </span>
                                {bonus.beneficiaryIds?.length > 1 && (
                                    <Badge variant="secondary" className="text-[8px] font-black uppercase bg-secondary text-foreground">Collectif ({bonus.beneficiaryIds.length})</Badge>
                                )}
                            </div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase mt-2 italic line-clamp-1">{bonus.description || bonus.reason}</p>
                        </div>
                    </div>

                    <div className="flex flex-col md:items-end gap-3 shrink-0">
                        <div className="text-right">
                            <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant Prime</p>
                            <div className="flex items-center gap-3">
                                <span className="text-2xl font-black italic text-foreground">{bonus.amount} DH</span>
                                {bonus.paidAmount > 0 && (
                                    <span className="text-sm font-black text-emerald-500 italic">(Versé: {bonus.paidAmount})</span>
                                )}
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge className={cn(
                                "text-[9px] font-black uppercase px-4 h-6 border-none",
                                bonus.status === 'Payée' ? "bg-emerald-500/10 text-emerald-500" :
                                bonus.status === 'Validée' ? "bg-primary text-black" : 
                                bonus.status === 'Partiellement payée' ? "bg-emerald-500/20 text-emerald-600" :
                                bonus.status === 'Annulée' ? "bg-red-500/10 text-red-500" : 
                                bonus.status === 'Brouillon' ? "bg-slate-200 text-slate-500" : "bg-muted text-slate-500"
                            )}>
                                {bonus.status}
                            </Badge>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted"><MoreHorizontal className="h-5 w-5" /></Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card text-foreground">
                                    <DropdownMenuLabel className="text-[9px] font-black uppercase text-slate-500 px-3 py-2">Action de Dossier</DropdownMenuLabel>
                                    {(bonus.status === 'En attente de validation' || bonus.status === 'Brouillon') && (
                                        <DropdownMenuItem onClick={() => onValidate(bonus.id)} className="rounded-xl h-11 gap-3 font-bold text-xs text-primary cursor-pointer">
                                            <CheckCircle2 className="h-4 w-4" /> Valider la Prime
                                        </DropdownMenuItem>
                                    )}
                                    {(bonus.status === 'Validée' || bonus.status === 'Partiellement payée') && (
                                        <DropdownMenuItem onClick={() => onPay(bonus)} className="rounded-xl h-11 gap-3 font-bold text-xs text-foreground cursor-pointer">
                                            <TrendingUp className="h-4 w-4 text-primary" /> Enregistrer Règlement
                                        </DropdownMenuItem>
                                    )}
                                    <DropdownMenuSeparator className="bg-border" />
                                    {bonus.status !== 'Payée' && bonus.status !== 'Annulée' && (
                                        <DropdownMenuItem onClick={() => onCancel(bonus.id)} className="text-red-500 rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10 cursor-pointer">
                                            <XCircle className="h-4 w-4" /> Annuler l'Opération
                                        </DropdownMenuItem>
                                    )}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}