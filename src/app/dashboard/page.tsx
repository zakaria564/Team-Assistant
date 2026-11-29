
"use client";

import { KpiCard } from "@/components/kpi-card";
import { Button } from "@/components/ui/button";
import { 
    Users, 
    Trophy, 
    Loader2, 
    ClipboardList, 
    Calendar,
    Wallet,
    Plus,
    Target,
    ChevronRight,
    ArrowUpRight,
    CreditCard,
    TrendingUp
} from "lucide-react";
import Link from 'next/link';
import { useEffect, useState, useCallback } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { startOfDay } from "date-fns";
import { useAuthState } from "react-firebase-hooks/auth";
import { PlayersByCategoryChart } from "@/components/dashboard/players-by-category-chart";

interface Player {
    id: string;
    category: string;
    gender: "Masculin" | "Féminin";
}

interface Payment {
    totalAmount: number;
    transactions: { amount: number }[];
    type?: 'registration' | 'monthly';
}

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const [stats, setStats] = useState({ 
    players: 0, 
    male: 0, 
    female: 0, 
    coaches: 0, 
    upcomingEvents: 0, 
    totalRevenue: 0,
    regFeesCollected: 0,
    regFeesPending: 0,
    monthlyFeesCollected: 0,
    monthlyFeesPending: 0
  });
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const initializeDashboard = useCallback(() => {
    if (!user || !mounted) return;

    setLoading(true);
    
    let hasPlayers = false;

    // Listen to Players
    const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
        if (snap.empty) {
            hasPlayers = false;
            setStats(prev => ({ 
                ...prev, 
                players: 0, 
                male: 0, 
                female: 0,
                totalRevenue: 0,
                regFeesCollected: 0,
                regFeesPending: 0,
                monthlyFeesCollected: 0,
                monthlyFeesPending: 0
            }));
            setChartData([]);
            setLoading(false);
            return;
        }

        hasPlayers = true;
        const playersData = snap.docs.map(d => d.data() as Player);
        const male = playersData.filter(p => p.gender !== "Féminin").length;
        const female = playersData.filter(p => p.gender === "Féminin").length;
        
        const catMap = playersData.reduce((acc, p) => {
            const cat = p.category || "Inconnue";
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);
        
        const colors = ['#B8F34A', '#17263A', '#64748B', '#101B2B', '#EF4444', '#F59E0B'];
        setChartData(Object.entries(catMap).map(([name, value], i) => ({
            name, value, fill: colors[i % colors.length]
        })));
        
        setStats(prev => ({ ...prev, players: snap.size, male, female }));
    });

    // Listen to Payments
    const unsubPayments = onSnapshot(query(collection(db, "payments"), where("userId", "==", user.uid)), (snap) => {
        // Force 0 if no players or no payments
        if (snap.empty || !hasPlayers) {
            setStats(prev => ({ 
                ...prev, 
                regFeesCollected: 0,
                regFeesPending: 0,
                monthlyFeesCollected: 0,
                monthlyFeesPending: 0,
                totalRevenue: 0
            }));
            setLoading(false);
            return;
        }

        let regCollected = 0;
        let regTotal = 0;
        let monCollected = 0;
        let monTotal = 0;

        snap.docs.forEach(doc => {
            const data = doc.data() as Payment;
            const paid = data.transactions?.reduce((sum, t) => sum + (parseFloat(t.amount?.toString() || "0")), 0) || 0;
            const total = parseFloat(data.totalAmount?.toString() || "0");

            if (data.type === 'registration') {
                regCollected += paid;
                regTotal += total;
            } else {
                monCollected += paid;
                monTotal += total;
            }
        });

        setStats(prev => ({ 
            ...prev, 
            regFeesCollected: regCollected,
            regFeesPending: Math.max(0, regTotal - regCollected),
            monthlyFeesCollected: monCollected,
            monthlyFeesPending: Math.max(0, monTotal - monCollected),
            totalRevenue: regCollected + monCollected
        }));
        setLoading(false);
    });

    // Listen to Coaches
    const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
        setStats(prev => ({ ...prev, coaches: snap.size }));
    });

    // Listen to Events
    const unsubEvents = onSnapshot(query(collection(db, "events"), where("userId", "==", user.uid)), (snap) => {
        const now = new Date();
        const eventsCount = snap.docs.filter(d => {
            const ev = d.data();
            const date = ev.date?.toDate ? ev.date.toDate() : new Date(ev.date);
            return date >= startOfDay(now);
        }).length;
        setStats(prev => ({ ...prev, upcomingEvents: eventsCount }));
    });

    return () => { unsubPlayers(); unsubPayments(); unsubCoaches(); unsubEvents(); };
  }, [user, mounted]);

  useEffect(() => {
    const unsub = initializeDashboard();
    return () => { if (unsub) unsub(); };
  }, [initializeDashboard]);

  if (!mounted || loading) return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-12 w-12 animate-spin text-[#B8F34A]" />
    </div>
  );

  return (
    <div className="space-y-12 animate-in fade-in duration-1000">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3">
            <h1 className="text-6xl font-black text-white uppercase tracking-tighter leading-none italic">
                TABLEAU DE BORD
            </h1>
            <p className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-[#B8F34A]" /> 
                PILOTAGE FINANCIER ET TECHNIQUE EN TEMPS RÉEL.
            </p>
          </div>
          <div className="flex items-center gap-4">
              <Button asChild variant="outline" className="bg-[#111C2E] border-white/5 rounded-2xl h-14 px-8 font-black text-white text-[10px] tracking-widest uppercase hover:bg-[#17263A]">
                  <Link href="/dashboard/payments"><TrendingUp className="mr-3 h-5 w-5 text-emerald-400" /> COMPTABILITÉ</Link>
              </Button>
              <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black text-[10px] tracking-widest shadow-2xl shadow-[#B8F34A]/20 uppercase">
                  <Link href="/dashboard/players/add"><Plus className="mr-3 h-5 w-5" /> NOUVELLE INSCRIPTION</Link>
              </Button>
          </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <KpiCard 
            title="ADHÉSIONS ENCAISSÉES" 
            value={`${stats.regFeesCollected} DH`} 
            icon={CreditCard} 
            description={
                <div className="text-[10px] font-black uppercase mt-2">
                    <span className={stats.regFeesPending > 0 ? "text-red-500" : "text-slate-500"}>
                        RESTE À PERCEVOIR : {stats.regFeesPending} DH
                    </span>
                </div>
            }
            extra={<div className="bg-[#B8F34A]/10 text-[#B8F34A] px-3 py-1 rounded-full text-[10px] font-black">SAISON SPORTIVE</div>}
          />
          <KpiCard 
            title="COTISATIONS MENSUELLES" 
            value={`${stats.monthlyFeesCollected} DH`} 
            icon={Wallet} 
            description={
                <div className="text-[10px] font-black uppercase mt-2">
                    <span className={stats.monthlyFeesPending > 0 ? "text-red-500" : "text-slate-500"}>
                        IMPAYÉS : {stats.monthlyFeesPending} DH
                    </span>
                </div>
            }
            extra={<div className="text-[#64748B] text-[10px] font-black uppercase">FLUX RÉCURRENTS</div>}
          />
          <KpiCard 
            title="RECETTES TOTALES" 
            value={`${stats.totalRevenue} DH`} 
            icon={TrendingUp} 
            description={`CRÉANCES GLOBALES : ${stats.regFeesPending + stats.monthlyFeesPending} DH`}
            extra={<div className="text-[#B8F34A] flex items-center gap-1 font-black text-[10px]"><ArrowUpRight className="h-3 w-3" /> PERFORMANCE</div>}
          />
          <KpiCard 
            title="EFFECTIF TOTAL" 
            value={stats.players.toString()} 
            icon={Users} 
            description={`${stats.male} MASC. · ${stats.female} FÉM.`}
            extra={<ChevronRight className="h-4 w-4 text-[#64748B]" />}
          />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="bg-[#111C2E] p-10 rounded-[40px] shadow-2xl border border-white/5 space-y-8 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#B8F34A]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-[#B8F34A]/10 transition-all" />
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-[0.3em] text-white italic">RÉPARTITION PAR CATÉGORIE</h3>
                <Target className="h-6 w-6 text-[#B8F34A]" />
              </div>
              {chartData.length > 0 ? (
                  <PlayersByCategoryChart data={chartData} />
              ) : (
                  <div className="h-[300px] flex items-center justify-center border-2 border-white/5 rounded-3xl border-dashed">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 italic">Aucune donnée d'effectif</p>
                  </div>
              )}
          </div>

          <div className="bg-[#111C2E] p-10 rounded-[40px] shadow-2xl border border-white/5 space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-[0.3em] text-white italic">CALENDRIER TECHNIQUE</h3>
                <div className="h-3 w-3 rounded-full bg-[#B8F34A] shadow-[0_0_15px_#B8F34A]" />
              </div>
              <div className="h-[250px] flex items-center justify-center border-2 border-white/5 rounded-3xl border-dashed">
                <div className="text-center space-y-2">
                    <Calendar className="h-10 w-10 text-[#64748B] mx-auto mb-4" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B] italic">{stats.upcomingEvents} ÉVÉNEMENTS CETTE SEMAINE</p>
                    <Button asChild variant="link" className="text-primary text-[10px] font-black uppercase p-0 h-auto">
                        <Link href="/dashboard/events">Consulter le planning <ChevronRight className="h-3 w-3 ml-1" /></Link>
                    </Button>
                </div>
              </div>
          </div>
      </div>
    </div>
  )
}
