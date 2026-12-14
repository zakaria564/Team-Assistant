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
    ShieldCheck,
    Printer,
    FileDown,
    Filter,
    Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp, getDocs } from "firebase/firestore";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";

const PLAYER_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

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
    const [activeTab, setActiveTab] = useState("management");
    const [managementSubTab, setManagementSubTab] = useState("players");

    // Refs for PDF Generation
    const indReportRef = useRef<HTMLDivElement>(null);
    const collReportRef = useRef<HTMLDivElement>(null);

    // Reporting States
    const [reportTarget, setReportTarget] = useState<any>(null); // For Individual Report
    const [collReportFilters, setCollReportFilters] = useState({
        type: 'all', // all, player, coach
        category: 'all',
        season: format(new Date(), 'yyyy')
    });

    const fetchBonuses = useCallback(() => {
        if (!user) return;
        setLoading(true);
        setError(null);

        const unsubClub = onSnapshot(doc(db, "clubs", user.uid), (snap) => {
            if (snap.exists()) setClubInfo(snap.data());
        });

        const qBonuses = query(collection(db, "bonuses"), where("userId", "==", user.uid));
        const unsubBonuses = onSnapshot(qBonuses, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            setBonuses(data.sort((a: any, b: any) => (b.date?.seconds || 0) - (a.date?.seconds || 0)));
            setLoading(false);
        }, (err: any) => {
            console.error(err);
            setLoading(false);
            if (err.code === 'failed-precondition') setError("INDEX_REQUIRED");
        });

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
        const beneficiaryType = managementSubTab === "players" ? "player" : "coach";
        return bonuses.filter(b => {
            const matchesType = b.beneficiaryType === beneficiaryType;
            const matchesSearch = b.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                b.categoryName?.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesType && matchesSearch;
        });
    }, [bonuses, searchTerm, managementSubTab]);

    const stats = useMemo(() => {
        const pBonuses = bonuses.filter(b => b.beneficiaryType === 'player' && b.status !== 'Annulée');
        const cBonuses = bonuses.filter(b => b.beneficiaryType === 'coach' && b.status !== 'Annulée');

        const getSummary = (list: any[]) => {
            const total = list.reduce((sum, b) => sum + (b.amount || 0), 0);
            const paid = list.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
            const beneficiaries = new Set(list.flatMap(b => b.beneficiaryIds || [])).size;
            return { total, paid, remaining: total - paid, count: beneficiaries };
        };

        const playerStats = getSummary(pBonuses);
        const coachStats = getSummary(cBonuses);

        const catMap: Record<string, number> = {};
        bonuses.filter(b => b.status === 'Validée' || b.status === 'Payée' || b.status === 'Partiellement payée')
               .forEach(b => {
                    const cat = b.categoryName || "Autre";
                    catMap[cat] = (catMap[cat] || 0) + (b.amount || 0);
               });
        
        const chartData = Object.entries(catMap).map(([name, value]) => ({ name, value }));

        return { 
            playerStats, coachStats, 
            totalAmount: playerStats.total + coachStats.total,
            totalPaid: playerStats.paid + coachStats.paid,
            totalRemaining: (playerStats.total + coachStats.total) - (playerStats.paid + coachStats.paid),
            chartData
        };
    }, [bonuses]);

    // PDF GENERATION LOGIC
    const handleGeneratePdf = async (ref: React.RefObject<HTMLDivElement>, fileName: string) => {
        if (!ref.current) return;
        setGeneratingPdf(true);
        try {
            const canvas = await html2canvas(ref.current, {
                scale: 3,
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const pdf = new jspdf('p', 'pt', 'a4');
            const imgWidth = pdf.internal.pageSize.getWidth();
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
            pdf.save(`${fileName}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
            toast({ title: "Document généré", description: "Le fichier est prêt." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Erreur PDF" });
        } finally {
            setGeneratingPdf(false);
        }
    };

    // Collective Report Calculations
    const collectiveData = useMemo(() => {
        // Initial Filter on Bonus Status
        let results = bonuses.filter(b => b.status !== 'Annulée');
        
        // Filter by Type (Player/Coach)
        if (collReportFilters.type !== 'all') {
            results = results.filter(b => b.beneficiaryType === collReportFilters.type);
        }
        
        // Group by Beneficiary and apply Team Category Filter
        const membersMap: Record<string, any> = {};
        results.forEach(b => {
            (b.beneficiaryIds || []).forEach((bid: string) => {
                const member = b.beneficiaryType === 'player' 
                    ? players.find(p => p.id === bid) 
                    : coaches.find(c => c.id === bid);
                
                if (!member) return;

                // TEAM CATEGORY FILTER
                if (collReportFilters.category !== 'all' && member.category !== collReportFilters.category) {
                    return;
                }

                if (!membersMap[bid]) {
                    membersMap[bid] = {
                        id: bid,
                        name: member.firstName ? `${member.firstName} ${member.name}` : member.name,
                        type: b.beneficiaryType,
                        category: member.category || "---",
                        total: 0,
                        paid: 0,
                        count: 0
                    };
                }

                // If collective, split amount by total beneficiaries in the record
                const splitFactor = b.beneficiaryIds?.length || 1;
                membersMap[bid].total += (b.amount || 0) / splitFactor;
                membersMap[bid].paid += (b.paidAmount || 0) / splitFactor;
                membersMap[bid].count++;
            });
        });

        return Object.values(membersMap).sort((a: any, b: any) => b.total - a.total);
    }, [bonuses, collReportFilters, players, coaches]);

    const handleValidate = async (id: string) => {
        try {
            await updateDoc(doc(db, "bonuses", id), { status: "Validée", updatedAt: serverTimestamp() });
            toast({ title: "Prime validée" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    const handleCancel = async (id: string) => {
        try {
            await updateDoc(doc(db, "bonuses", id), { status: "Annulée", updatedAt: serverTimestamp() });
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
                <KpiCard title="TOTAL JOUEURS" value={`${stats.playerStats.total.toFixed(0)} DH`} icon={Users} description={`${stats.playerStats.count} athlètes récompensés`} />
                <KpiCard title="TOTAL STAFF" value={`${stats.coachStats.total.toFixed(0)} DH`} icon={ClipboardList} description={`${stats.coachStats.count} membres du staff`} />
                <KpiCard title="TOTAL GÉNÉRAL" value={`${stats.totalAmount.toFixed(0)} DH`} icon={TrendingUp} description="Engagement financier total" />
                <KpiCard title="RESTE À PAYER" value={`${stats.totalRemaining.toFixed(0)} DH`} icon={Clock} description="Primes en attente de versement" extra={<Badge className="bg-red-500/10 text-red-500 text-[8px] font-black">SOLDE</Badge>} />
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="bg-card border border-border h-14 md:h-16 p-1 rounded-xl md:rounded-[32px] mb-8 shadow-sm">
                    <TabsTrigger value="management" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">GESTION QUOTIDIENNE</TabsTrigger>
                    <TabsTrigger value="reports" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">CENTRE DE RAPPORTS</TabsTrigger>
                </TabsList>

                <TabsContent value="management" className="space-y-8 outline-none">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
                        <div className="lg:col-span-8 space-y-6">
                            <Tabs value={managementSubTab} onValueChange={setManagementSubTab} className="w-full">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                                    <TabsList className="bg-card border border-border h-12 md:h-14 p-1 rounded-xl md:rounded-2xl shadow-sm w-full md:w-fit">
                                        <TabsTrigger value="players" className="flex-1 md:flex-none rounded-lg md:rounded-xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-8 h-full">JOUEURS</TabsTrigger>
                                        <TabsTrigger value="coaches" className="flex-1 md:flex-none rounded-lg md:rounded-xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-8 h-full">ENTRAÎNEURS</TabsTrigger>
                                    </TabsList>
                                    <div className="relative flex-1 max-w-md">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                        <Input placeholder="Rechercher..." className="pl-12 h-12 bg-card border-border rounded-xl font-bold" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                                    </div>
                                </div>

                                <TabsContent value="players" className="space-y-4 outline-none">
                                    <BonusList bonuses={filteredBonuses} onValidate={handleValidate} onCancel={handleCancel} onPay={setSelectedBonus} type="player" />
                                </TabsContent>
                                <TabsContent value="coaches" className="space-y-4 outline-none">
                                    <BonusList bonuses={filteredBonuses} onValidate={handleValidate} onCancel={handleCancel} onPay={setSelectedBonus} type="coach" />
                                </TabsContent>
                            </Tabs>
                        </div>

                        <div className="lg:col-span-4 space-y-8">
                            <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                                <CardHeader className="p-8 border-b border-border"><CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3"><PieChartIcon className="h-5 w-5 text-primary" /> Répartition</CardTitle></CardHeader>
                                <CardContent className="p-8 h-[350px]">
                                    {stats.chartData.length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie data={stats.chartData} innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                                                    {stats.chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={['#B8F34A', '#263449', '#64748B', '#F59E0B'][index % 4]} stroke="none" />)}
                                                </Pie>
                                                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)' }} formatter={(value: any) => `${value.toFixed(0)} DH`} />
                                                <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: '20px' }} />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex items-center justify-center opacity-20"><div className="text-center space-y-4"><BarChart3 className="h-12 w-12 mx-auto" /><p className="text-xs font-black uppercase tracking-widest">Données insuffisantes</p></div></div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="reports" className="space-y-10 outline-none">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                        {/* RAPPORT INDIVIDUEL */}
                        <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                            <CardHeader className="p-8 bg-muted/30">
                                <div className="h-12 w-12 rounded-2xl bg-primary flex items-center justify-center text-primary-foreground mb-4"><User className="h-6 w-6" /></div>
                                <CardTitle className="text-2xl font-black uppercase italic tracking-tighter">Bilan Individuel</CardTitle>
                                <CardDescription className="font-bold text-slate-500">Générez une fiche récapitulative pour un membre spécifique.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Sélectionner le bénéficiaire</label>
                                    <Select onValueChange={(val) => {
                                        const found = [...players, ...coaches].find(m => m.id === val);
                                        setReportTarget(found);
                                    }}>
                                        <SelectTrigger className="h-14 bg-background border-border rounded-2xl font-bold">
                                            <SelectValue placeholder="Rechercher athlète ou coach..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <ScrollArea className="h-80">
                                                <DropdownMenuLabel className="text-[8px] font-black uppercase text-primary">Effectif Sportif</DropdownMenuLabel>
                                                {players.map(p => <SelectItem key={p.id} value={p.id} className="cursor-pointer">{p.firstName} {p.name} ({p.category})</SelectItem>)}
                                                <DropdownMenuSeparator />
                                                <DropdownMenuLabel className="text-[8px] font-black uppercase text-primary">Staff Technique</DropdownMenuLabel>
                                                {coaches.map(c => <SelectItem key={c.id} value={c.id} className="cursor-pointer">{c.name} ({c.specialty})</SelectItem>)}
                                            </ScrollArea>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {reportTarget && (
                                    <div className="p-6 bg-secondary/50 rounded-[32px] border border-border flex items-center gap-6 animate-in slide-in-from-bottom-4">
                                        <div className="h-16 w-16 rounded-[24px] bg-white border border-border overflow-hidden shadow-sm flex items-center justify-center shrink-0">
                                            {reportTarget.photoUrl ? <img src={reportTarget.photoUrl} className="h-full w-full object-cover" alt="Portrait" /> : <User className="h-8 w-8 text-slate-300" />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-lg font-black uppercase italic truncate">{reportTarget.firstName ? `${reportTarget.firstName} ${reportTarget.name}` : reportTarget.name}</h4>
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase">{reportTarget.category || reportTarget.specialty}</p>
                                        </div>
                                        <Button 
                                            onClick={() => handleGeneratePdf(indReportRef, `bilan_indiv_${reportTarget.name}`)}
                                            disabled={generatingPdf}
                                            className="h-12 w-12 rounded-xl bg-primary text-black shadow-lg"
                                        >
                                            {generatingPdf ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileDown className="h-6 w-6" />}
                                        </Button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* RAPPORT COLLECTIF */}
                        <Card className="bg-card border-none shadow-2xl rounded-[40px] overflow-hidden">
                            <CardHeader className="p-8 bg-muted/30">
                                <div className="h-12 w-12 rounded-2xl bg-[#0B1220] flex items-center justify-center text-white mb-4"><Users className="h-6 w-6" /></div>
                                <CardTitle className="text-2xl font-black uppercase italic tracking-tighter">Bilan Collectif</CardTitle>
                                <CardDescription className="font-bold text-slate-500">Rapport consolidé pour le contrôle budgétaire du club.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Périmètre</label>
                                        <Select value={collReportFilters.type} onValueChange={(v) => setCollReportFilters({...collReportFilters, type: v})}>
                                            <SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">TOUT LE CLUB</SelectItem>
                                                <SelectItem value="player">ATHLÈTES UNIQUEMENT</SelectItem>
                                                <SelectItem value="coach">STAFF UNIQUEMENT</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Équipe / Catégorie</label>
                                        <Select value={collReportFilters.category} onValueChange={(v) => setCollReportFilters({...collReportFilters, category: v})}>
                                            <SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">TOUTES LES ÉQUIPES</SelectItem>
                                                {PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="p-6 bg-secondary/50 rounded-[32px] border border-border flex items-center justify-between">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black uppercase text-muted-foreground">Membres inclus</p>
                                        <h4 className="text-2xl font-black italic text-primary">{collectiveData.length} BÉNÉFICIAIRES</h4>
                                    </div>
                                    <Button 
                                        onClick={() => handleGeneratePdf(collReportRef, `bilan_collectif`)}
                                        disabled={generatingPdf || collectiveData.length === 0}
                                        className="h-14 px-8 rounded-2xl bg-[#0B1220] hover:bg-[#17263A] text-white font-black uppercase text-[10px] tracking-widest gap-3 shadow-xl"
                                    >
                                        {generatingPdf ? <Loader2 className="h-5 w-5 animate-spin" /> : <Printer className="h-5 w-5 text-primary" />}
                                        GÉNÉRER LE BILAN
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>

            {/* --- HIDDEN PDF TEMPLATES (Positioned off-screen) --- */}
            <div className="fixed -left-[9999px] top-0 pointer-events-none">
                {/* INDIVIDUAL TEMPLATE */}
                <div ref={indReportRef} className="p-20 bg-white text-black w-[800px] font-sans">
                    <div className="flex justify-between items-start border-b-4 border-black pb-10 mb-10">
                        <div className="flex items-center gap-8">
                            <div className="h-24 w-24 border-4 border-primary p-2 bg-white flex items-center justify-center overflow-hidden">
                                {clubInfo?.logoUrl ? <img src={clubInfo.logoUrl} className="h-full w-full object-contain" alt="Logo" /> : <div className="text-4xl font-black">C</div>}
                            </div>
                            <div>
                                <h1 className="text-3xl font-black uppercase italic tracking-tighter">{clubInfo?.clubName || "CLUB SPORTIF"}</h1>
                                <p className="text-sm font-bold uppercase tracking-widest text-slate-500">Bilan de Rémunération Individuel</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <Badge className="bg-black text-white text-lg font-black italic h-auto px-6 py-2">SAISON {clubInfo?.currentSeason || format(new Date(), 'yyyy')}</Badge>
                        </div>
                    </div>

                    {reportTarget && (
                        <div className="grid grid-cols-2 gap-10 mb-16 bg-slate-50 p-10 rounded-[40px]">
                            <div className="flex items-center gap-8">
                                <div className="h-28 w-28 rounded-[24px] border-4 border-white shadow-xl overflow-hidden bg-slate-200">
                                    {reportTarget.photoUrl ? <img src={reportTarget.photoUrl} className="h-full w-full object-cover" alt="Portrait" /> : <User className="h-16 w-16 text-slate-400" />}
                                </div>
                                <div>
                                    <h2 className="text-3xl font-black uppercase italic text-black leading-none">{reportTarget.firstName ? `${reportTarget.firstName} ${reportTarget.name}` : reportTarget.name}</h2>
                                    <p className="text-sm font-bold text-slate-500 uppercase mt-2 tracking-widest">{reportTarget.category || reportTarget.specialty}</p>
                                    <div className="mt-4 flex items-center gap-2 text-primary">
                                        <ShieldCheck className="h-4 w-4" />
                                        <span className="text-[10px] font-black uppercase tracking-widest">Membre Certifié</span>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white p-4 border border-slate-200 rounded-2xl">
                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Total Attribué</p>
                                    <p className="text-2xl font-black">{bonuses.filter(b => b.beneficiaryIds?.includes(reportTarget.id) && b.status !== 'Annulée').reduce((sum, b) => sum + (b.amount / b.beneficiaryIds.length), 0).toFixed(0)} DH</p>
                                </div>
                                <div className="bg-white p-4 border border-slate-200 rounded-2xl">
                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Reste à payer</p>
                                    <p className="text-2xl font-black text-red-500">{bonuses.filter(b => b.beneficiaryIds?.includes(reportTarget.id) && b.status !== 'Annulée').reduce((sum, b) => sum + ((b.amount - b.paidAmount) / b.beneficiaryIds.length), 0).toFixed(0)} DH</p>
                                </div>
                            </div>
                        </div>
                    )}

                    <table className="w-full text-left border-collapse border border-slate-200">
                        <thead>
                            <tr className="bg-slate-900 text-white">
                                <th className="p-4 text-[10px] font-black uppercase">Date</th>
                                <th className="p-4 text-[10px] font-black uppercase">Catégorie / Nature</th>
                                <th className="p-4 text-[10px] font-black uppercase">Montant</th>
                                <th className="p-4 text-[10px] font-black uppercase text-right">Statut</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportTarget && bonuses.filter(b => b.beneficiaryIds?.includes(reportTarget.id) && b.status !== 'Annulée').map((b, i) => {
                                const individualAmount = b.amount / b.beneficiaryIds.length;
                                return (
                                    <tr key={i} className="border-b border-slate-200">
                                        <td className="p-4 text-xs font-bold">{formatAppDate(b.date)}</td>
                                        <td className="p-4"><p className="text-xs font-black uppercase italic">{b.name}</p><p className="text-[9px] font-bold text-slate-400">{b.categoryName}</p></td>
                                        <td className="p-4 text-xs font-black">{individualAmount.toFixed(0)} DH</td>
                                        <td className="p-4 text-right"><span className="text-[9px] font-black uppercase italic">{b.status}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    <div className="mt-20 flex justify-between items-start">
                        <div className="text-left space-y-2">
                            <p className="text-[8px] font-black uppercase text-slate-400">Généré le {format(new Date(), 'dd MMMM yyyy HH:mm', { locale: fr })}</p>
                            <div className="flex items-center gap-2 text-primary opacity-50"><ShieldCheck className="h-4 w-4" /><span className="text-[8px] font-black">DOCUMENT OFFICIEL TEAM ASSISTANT PRO</span></div>
                        </div>
                        <div className="flex gap-20">
                            <div className="text-center w-48 space-y-12"><p className="text-[9px] font-black uppercase text-slate-400">Signature Bénéficiaire</p><div className="h-px bg-slate-200" /></div>
                            <div className="text-center w-48 space-y-12"><p className="text-[9px] font-black uppercase text-slate-400">Cachet Direction</p><div className="h-px bg-slate-200" /></div>
                        </div>
                    </div>
                </div>

                {/* COLLECTIVE TEMPLATE */}
                <div ref={collReportRef} className="p-20 bg-white text-black w-[800px] font-sans">
                    <div className="flex justify-between items-start border-b-4 border-black pb-10 mb-10">
                        <div>
                            <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-2">{clubInfo?.clubName || "CLUB SPORTIF"}</h1>
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Rapport Financier Consolidé - Primes & Gratifications</p>
                            <p className="text-xs font-bold text-slate-400 mt-1">Saison {clubInfo?.currentSeason || '---'}</p>
                        </div>
                        <div className="text-right"><p className="text-sm font-black uppercase tracking-widest text-primary">Certification Trésorerie</p><p className="text-[10px] font-bold text-slate-400">Team Assistant Pro Manager</p></div>
                    </div>

                    <div className="grid grid-cols-3 gap-10 mb-16">
                        <div className="p-8 bg-slate-900 text-white rounded-[40px] text-center shadow-xl">
                            <p className="text-[10px] font-black uppercase opacity-60 mb-2">Total Attribué</p>
                            <p className="text-3xl font-black italic">{collectiveData.reduce((sum, m) => sum + m.total, 0).toFixed(0)} DH</p>
                        </div>
                        <div className="p-8 bg-primary text-black rounded-[40px] text-center shadow-xl">
                            <p className="text-[10px] font-black uppercase opacity-60 mb-2">Total Versé</p>
                            <p className="text-3xl font-black italic">{collectiveData.reduce((sum, m) => sum + m.paid, 0).toFixed(0)} DH</p>
                        </div>
                        <div className="p-8 border-4 border-slate-100 rounded-[40px] text-center">
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-2">Solde Restant</p>
                            <p className="text-3xl font-black italic text-red-500">{collectiveData.reduce((sum, m) => sum + (m.total - m.paid), 0).toFixed(0)} DH</p>
                        </div>
                    </div>

                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-100 border-y-2 border-black">
                                <th className="p-4 text-[10px] font-black uppercase">Bénéficiaire</th>
                                <th className="p-4 text-[10px] font-black uppercase text-center">Primes</th>
                                <th className="p-4 text-[10px] font-black uppercase">Total Dû</th>
                                <th className="p-4 text-[10px] font-black uppercase">Versé</th>
                                <th className="p-4 text-[10px] font-black uppercase text-right">Reliquat</th>
                            </tr>
                        </thead>
                        <tbody>
                            {collectiveData.map((m, i) => (
                                <tr key={i} className="border-b border-slate-100 h-14">
                                    <td className="p-4"><p className="text-xs font-black uppercase italic">{m.name}</p><p className="text-[8px] font-bold text-slate-400">{m.category}</p></td>
                                    <td className="p-4 text-center font-bold text-xs">{m.count}</td>
                                    <td className="p-4 text-xs font-black">{m.total.toFixed(0)} DH</td>
                                    <td className="p-4 text-xs font-bold text-emerald-600">{m.paid.toFixed(0)} DH</td>
                                    <td className="p-4 text-right text-xs font-black text-red-500">{(m.total - m.paid).toFixed(0)} DH</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="mt-20 pt-10 border-t-2 border-slate-900 flex justify-between items-end">
                        <div className="text-left space-y-2">
                            <p className="text-[8px] font-black text-slate-400">Rapport certifié et sécurisé par la blockchain Team Assistant</p>
                            <p className="text-xs font-black italic">{format(new Date(), 'dd MMMM yyyy', { locale: fr })}</p>
                        </div>
                        <div className="text-center w-64 space-y-12">
                            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Visa Trésorerie & Cachet</p>
                            <div className="h-px bg-slate-200" />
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
                            </div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase mt-2 italic line-clamp-1">{bonus.description}</p>
                        </div>
                    </div>

                    <div className="flex flex-col md:items-end gap-3 shrink-0">
                        <div className="text-right">
                            <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant Prime</p>
                            <div className="flex items-center gap-3">
                                <span className="text-2xl font-black italic text-foreground">{bonus.amount} DH</span>
                                {bonus.paidAmount > 0 && <span className="text-sm font-black text-emerald-500 italic">(Versé: {bonus.paidAmount})</span>}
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
