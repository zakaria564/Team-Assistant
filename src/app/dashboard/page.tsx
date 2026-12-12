"use client";

import { KpiCard } from "@/components/kpi-card";
import { Button } from "@/components/ui/button";
import { 
    Users, 
    Trophy, 
    Loader2, 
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
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);
  
  const [loadingData, setLoadingData] = useState(true);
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

    const unsubPlayers = onSnapshot(
        query(collection(db, "players"), where("userId", "==", user.uid)), 
        (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            setPlayers(data);
            setLoadingData(false);
        },
        () => setLoadingData(false)
    );

    const unsubPayments = onSnapshot(
        query(collection(db, "payments"), where("userId", "==", user.uid)),
        (snap) => {
            const data = snap.docs.map(d => d.data() as Payment);
            setPayments(data);
        }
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
        }
    );

    return () => {
        unsubPlayers();
        unsubPayments();
        unsubEvents();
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

    return {
        playerCount: players.length,
        maleCount: players.filter(p => p.gender === "Masculin").length,
        femaleCount: players.filter(p => p.gender === "Féminin").length,
        regFeesCollected,
        regFeesPending: Math.max(0, regTotalForActive - regFeesCollected),
        monthlyFeesCollected,
        monthlyFeesPending: Math.max(0, monthlyTotalForActive - monthlyFeesCollected),
        totalRevenue: regFeesCollected + monthlyFeesCollected,
    };
  }, [players, payments]);

  const chartData = useMemo(() => {
    const catMap = players.reduce((acc, p) => {
        const cat = p.category || "Inconnue";
        acc[cat] = (acc[cat] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);
    const colors = ['#B8F34A', '#263449', '#64748B', '#080D19', '#EF4444', '#F59E0B'];
    return Object.entries(catMap).map(([name, value], i) => ({
        name, value, fill: colors[i % colors.length]
    }));
  }, [players]);

  if (!mounted || loadingUser || (loadingData && user)) return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-[9px] font-black uppercase tracking-widest text-muted-foreground">Sécurisation du flux...</p>
    </div>
  );

  return (
    <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 md:gap-8">
          <div className="space-y-1 md:space-y-3 min-w-0">
            <h1 className="text-2xl md:text-5xl lg:text-6xl font-black text-foreground uppercase tracking-tight leading-none italic truncate pr-2">
                TABLEAU DE BORD
            </h1>
            <p className="text-muted-foreground font-bold text-[9px] md:text-sm flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" /> 
                PILOTAGE TECHNIQUE EN TEMPS RÉEL.
            </p>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
              <Button asChild variant="outline" className="flex-1 sm:flex-none bg-card border-border rounded-xl h-10 md:h-14 px-4 md:px-8 font-black text-foreground text-[8px] md:text-[10px] tracking-widest uppercase shadow-sm">
                  <Link href="/dashboard/payments"><TrendingUp className="mr-2 h-3.5 w-3.5 text-emerald-400" /> COMPTA</Link>
              </Button>
              <Button asChild className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl h-10 md:h-14 px-4 md:px-10 font-black text-[8px] md:text-[10px] tracking-widest uppercase shadow-xl">
                  <Link href="/dashboard/players/add"><Plus className="mr-2 h-3.5 w-3.5" /> INSCRIPTION</Link>
              </Button>
          </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-8">
          <KpiCard title="ADHÉSIONS" value={`${formatAmount(stats.regFeesCollected)} DH`} icon={CreditCard} description={<span className={stats.regFeesPending > 0 ? "text-red-500" : "text-muted-foreground"}>RESTE: {formatAmount(stats.regFeesPending)}</span>} />
          <KpiCard title="COTISATIONS" value={`${formatAmount(stats.monthlyFeesCollected)} DH`} icon={Wallet} description={<span className={stats.monthlyFeesPending > 0 ? "text-red-500" : "text-muted-foreground"}>IMPAYÉS: {formatAmount(stats.monthlyFeesPending)}</span>} />
          <KpiCard title="RECETTES" value={`${formatAmount(stats.totalRevenue)} DH`} icon={TrendingUp} description={<span className="text-primary flex items-center gap-1"><ArrowUpRight className="h-2 w-2" /> TOTAL GLOBAL</span>} />
          <KpiCard title="EFFECTIF" value={stats.playerCount.toString()} icon={Users} description={`${stats.maleCount} M · ${stats.femaleCount} F`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-10">
          <div className="bg-card p-4 md:p-10 rounded-[32px] md:rounded-[48px] shadow-2xl border border-border space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[9px] md:text-sm font-black uppercase tracking-widest text-foreground italic pr-1">RÉPARTITION CATÉGORIES</h3>
                <Target className="h-4 w-4 md:h-6 text-primary" />
              </div>
              {chartData.length > 0 ? (
                  <div className="h-[250px] md:h-[350px] w-full min-w-0">
                    <PlayersByCategoryChart data={chartData} />
                  </div>
              ) : (
                  <div className="h-[200px] flex items-center justify-center border-2 border-border rounded-3xl border-dashed">
                      <p className="text-[10px] font-black uppercase text-muted-foreground italic">Aucune donnée</p>
                  </div>
              )}
          </div>

          <div className="bg-card p-4 md:p-10 rounded-[32px] md:rounded-[48px] shadow-2xl border border-border space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[9px] md:text-sm font-black uppercase tracking-widest text-foreground italic pr-1">CALENDRIER TECHNIQUE</h3>
                <div className="h-2 w-2 rounded-full bg-primary shadow-[0_0_10px_rgba(184,243,75,0.5)]" />
              </div>
              <div className="h-[250px] flex items-center justify-center border-2 border-border rounded-3xl border-dashed">
                <div className="text-center space-y-4">
                    <Calendar className="h-10 w-10 text-muted-foreground mx-auto opacity-30" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground italic">{upcomingEventsCount} ÉVÉNEMENTS PRÉVUS</p>
                    <Button asChild variant="link" className="text-primary text-[10px] font-black uppercase p-0 h-auto">
                        <Link href="/dashboard/events">VOIR PLANNING <ChevronRight className="h-3 w-3 ml-1" /></Link>
                    </Button>
                </div>
              </div>
          </div>
      </div>
    </div>
  );
}