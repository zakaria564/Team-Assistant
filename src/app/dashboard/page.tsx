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
    TrendingUp,
    AlertTriangle,
    RefreshCcw
} from "lucide-react";
import Link from 'next/link';
import { useEffect, useState, useMemo } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { startOfDay } from "date-fns";
import { useAuthState } from "react-firebase-hooks/auth";
import { PlayersByCategoryChart } from "@/components/dashboard/players-by-category-chart";
import { useRouter } from "next/navigation";

interface Player {
    id: string;
    category: string;
    gender: "Masculin" | "Féminin";
}

interface Payment {
    totalAmount: number;
    transactions: { amount: number }[];
    type?: 'registration' | 'monthly';
    playerId: string;
}

const formatAmount = (val: number) => {
    return new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 0 }).format(val);
};

export default function Dashboard() {
  const [user, loadingUser] = useAuthState(auth);
  const router = useRouter();
  
  const [players, setPlayers] = useState<Player[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [coachesCount, setCoachesCount] = useState(0);
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);
  
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && !loadingUser && !user) {
      router.push("/login");
    }
  }, [mounted, loadingUser, user, router]);

  useEffect(() => {
    if (!user || !mounted) return;

    setError(null);
    let playersLoaded = false;

    const unsubPlayers = onSnapshot(
        query(collection(db, "players"), where("userId", "==", user.uid)), 
        (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            setPlayers(data);
            playersLoaded = true;
            setLoadingData(false);
        },
        (err) => {
            console.error("Players error:", err);
            if (err.code === 'failed-precondition') setError("INDEX_REQUIRED");
            setLoadingData(false);
        }
    );

    const unsubPayments = onSnapshot(
        query(collection(db, "payments"), where("userId", "==", user.uid)),
        (snap) => {
            const data = snap.docs.map(d => d.data() as Payment);
            setPayments(data);
        },
        (err) => console.error("Payments error:", err)
    );

    const unsubCoaches = onSnapshot(
        query(collection(db, "coaches"), where("userId", "==", user.uid)),
        (snap) => setCoachesCount(snap.size),
        (err) => console.error("Coaches error:", err)
    );

    const unsubEvents = onSnapshot(
        query(collection(db, "events"), where("userId", "==", user.uid)),
        (snap) => {
            const now = new Date();
            const count = snap.docs.filter(d => {
                const ev = d.data();
                const date = ev.date?.toDate ? ev.date.toDate() : new Date(ev.date);
                return date >= startOfDay(now);
            }).length;
            setUpcomingEventsCount(count);
        },
        (err) => console.error("Events error:", err)
    );

    const timeout = setTimeout(() => {
      if (!playersLoaded) setLoadingData(false);
    }, 5000);

    return () => {
        unsubPlayers();
        unsubPayments();
        unsubCoaches();
        unsubEvents();
        clearTimeout(timeout);
    };
  }, [user, mounted]);

  const stats = useMemo(() => {
    const activePlayerIds = new Set(players.map(p => p.id));
    
    let regFeesCollected = 0;
    let regTotalForActive = 0;
    let monthlyFeesCollected = 0;
    let monthlyTotalForActive = 0;

    payments.forEach(pay => {
        if (activePlayerIds.has(pay.playerId)) {
            const paid = pay.transactions?.reduce((sum, t) => sum + (Number(t.amount) || 0), 0) || 0;
            const total = Number(pay.totalAmount) || 0;

            if (pay.type === 'registration') {
                regFeesCollected += paid;
                regTotalForActive += total;
            } else {
                monthlyFeesCollected += paid;
                monthlyTotalForActive += total;
            }
        }
    });

    const regFeesPending = Math.max(0, regTotalForActive - regFeesCollected);
    const monthlyFeesPending = Math.max(0, monthlyTotalForActive - monthlyFeesCollected);

    return {
        playerCount: players.length,
        maleCount: players.filter(p => p.gender === "Masculin").length,
        femaleCount: players.filter(p => p.gender === "Féminin").length,
        regFeesCollected,
        regFeesPending,
        monthlyFeesCollected,
        monthlyFeesPending,
        totalRevenue: regFeesCollected + monthlyFeesCollected,
        totalPending: regFeesPending + monthlyFeesPending
    };
  }, [players, payments]);

  const chartData = useMemo(() => {
    const catMap = players.reduce((acc, p) => {
        const cat = p.category || "Inconnue";
        acc[cat] = (acc[cat] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);
    
    const colors = ['#B8F34A', '#17263A', '#64748B', '#101B2B', '#EF4444', '#F59E0B'];
    return Object.entries(catMap).map(([name, value], i) => ({
        name, value, fill: colors[i % colors.length]
    }));
  }, [players]);

  if (!mounted || loadingUser || (loadingData && user)) return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[#B8F34A]" />
        <p className="mt-4 text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Sécurisation du flux...</p>
    </div>
  );

  return (
    <div className="space-y-6 md:space-y-12 animate-in fade-in duration-1000 px-1 md:px-0">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 md:gap-8">
          <div className="space-y-1 md:space-y-3">
            <h1 className="text-2xl md:text-5xl lg:text-6xl font-black text-white uppercase tracking-tighter leading-none italic">
                TABLEAU DE BORD
            </h1>
            <p className="text-[#64748B] font-bold text-[9px] md:text-sm flex items-center gap-2 md:gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B8F34A]" /> 
                PILOTAGE TECHNIQUE EN TEMPS RÉEL.
            </p>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
              <Button asChild variant="outline" className="flex-1 sm:flex-none bg-[#111C2E] border-white/5 rounded-xl h-10 md:h-14 px-4 md:px-8 font-black text-white text-[8px] md:text-[10px] tracking-widest uppercase">
                  <Link href="/dashboard/payments"><TrendingUp className="mr-2 h-3.5 w-3.5 text-emerald-400" /> COMPTA</Link>
              </Button>
              <Button asChild className="flex-1 sm:flex-none bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-xl h-10 md:h-14 px-4 md:px-10 font-black text-[8px] md:text-[10px] tracking-widest uppercase">
                  <Link href="/dashboard/players/add"><Plus className="mr-2 h-3.5 w-3.5" /> INSCRIPTION</Link>
              </Button>
          </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-8">
          <KpiCard 
            title="ADHÉSIONS" 
            value={`${formatAmount(stats.regFeesCollected)} DH`} 
            icon={CreditCard} 
            description={
                <span className={stats.regFeesPending > 0 ? "text-red-500" : "text-slate-500"}>
                    RESTE: {formatAmount(stats.regFeesPending)}
                </span>
            }
          />
          <KpiCard 
            title="COTISATIONS" 
            value={`${formatAmount(stats.monthlyFeesCollected)} DH`} 
            icon={Wallet} 
            description={
                <span className={stats.monthlyFeesPending > 0 ? "text-red-500" : "text-slate-500"}>
                    IMPAYÉS: {formatAmount(stats.monthlyFeesPending)}
                </span>
            }
          />
          <KpiCard 
            title="RECETTES" 
            value={`${formatAmount(stats.totalRevenue)} DH`} 
            icon={TrendingUp} 
            description={<span className="text-[#B8F34A] flex items-center gap-1"><ArrowUpRight className="h-2 w-2" /> TOTAL GLOBAL</span>}
          />
          <KpiCard 
            title="EFFECTIF" 
            value={stats.playerCount.toString()} 
            icon={Users} 
            description={`${stats.maleCount} M · ${stats.femaleCount} F`}
          />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-10">
          <div className="bg-[#111C2E] p-4 md:p-10 rounded-2xl md:rounded-[40px] shadow-2xl border border-white/5 space-y-4 md:space-y-8 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <h3 className="text-[8px] md:text-sm font-black uppercase tracking-[0.2em] text-white italic">RÉPARTITION CATÉGORIES</h3>
                <Target className="h-4 w-4 md:h-6 text-[#B8F34A]" />
              </div>
              {chartData.length > 0 ? (
                  <div className="h-[220px] md:h-[300px]">
                    <PlayersByCategoryChart data={chartData} />
                  </div>
              ) : (
                  <div className="h-[180px] md:h-[300px] flex items-center justify-center border-2 border-white/5 rounded-2xl border-dashed">
                      <p className="text-[8px] md:text-[10px] font-black uppercase text-slate-500 italic">Aucune donnée</p>
                  </div>
              )}
          </div>

          <div className="bg-[#111C2E] p-4 md:p-10 rounded-2xl md:rounded-[40px] shadow-2xl border border-white/5 space-y-4 md:space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="text-[8px] md:text-sm font-black uppercase tracking-[0.2em] text-white italic">CALENDRIER TECHNIQUE</h3>
                <div className="h-2 w-2 rounded-full bg-[#B8F34A] shadow-[0_0_10px_#B8F34A]" />
              </div>
              <div className="h-[180px] md:h-[250px] flex items-center justify-center border-2 border-white/5 rounded-2xl border-dashed">
                <div className="text-center space-y-1">
                    <Calendar className="h-6 md:h-10 w-6 md:w-10 text-[#64748B] mx-auto mb-2 md:mb-4" />
                    <p className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-[#64748B] italic">{upcomingEventsCount} ÉVÉNEMENTS</p>
                    <Button asChild variant="link" className="text-primary text-[8px] md:text-[10px] font-black uppercase p-0 h-auto">
                        <Link href="/dashboard/events">VOIR PLANNING <ChevronRight className="h-2.5 w-2.5 ml-1" /></Link>
                    </Button>
                </div>
              </div>
          </div>
      </div>
    </div>
  )
}
