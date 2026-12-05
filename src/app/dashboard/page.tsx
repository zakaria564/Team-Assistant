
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

  // Redirection si non connecté après chargement de l'auth
  useEffect(() => {
    if (mounted && !loadingUser && !user) {
      router.push("/login");
    }
  }, [mounted, loadingUser, user, router]);

  // Centralized Listeners
  useEffect(() => {
    if (!user || !mounted) return;

    setError(null);
    let playersLoaded = false;

    // 1. Players Listener
    const unsubPlayers = onSnapshot(
        query(collection(db, "players"), where("userId", "==", user.uid)), 
        (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            setPlayers(data);
            playersLoaded = true;
            setLoadingData(false); // On libère l'UI dès que les joueurs (base de l'app) sont chargés
        },
        (err) => {
            console.error("Players error:", err);
            if (err.code === 'failed-precondition') setError("INDEX_REQUIRED");
            setLoadingData(false);
        }
    );

    // 2. Payments Listener
    const unsubPayments = onSnapshot(
        query(collection(db, "payments"), where("userId", "==", user.uid)),
        (snap) => {
            const data = snap.docs.map(d => d.data() as Payment);
            setPayments(data);
        },
        (err) => console.error("Payments error:", err)
    );

    // 3. Coaches Listener
    const unsubCoaches = onSnapshot(
        query(collection(db, "coaches"), where("userId", "==", user.uid)),
        (snap) => setCoachesCount(snap.size),
        (err) => console.error("Coaches error:", err)
    );

    // 4. Events Listener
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

    // Sécurité : si après 5 secondes rien n'est chargé, on force l'affichage (peut-être base vide)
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

  // Derived Statistics Calculation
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

  // Chart Data Calculation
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
        <Loader2 className="h-12 w-12 animate-spin text-[#B8F34A]" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Accès aux données sécurisées...</p>
    </div>
  );

  if (error === "INDEX_REQUIRED") return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 text-center bg-[#111C2E] rounded-[40px] border-2 border-red-500/20 p-8">
        <AlertTriangle className="h-16 w-16 text-orange-400" />
        <div className="space-y-2">
            <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">Indexation Firestore Nécessaire</h2>
            <p className="text-slate-500 font-bold max-w-md">Firebase doit construire un index pour trier ces données. Cliquez sur le lien dans votre console.</p>
        </div>
        <Button onClick={() => window.location.reload()} className="bg-primary text-[#0B1220] font-black uppercase tracking-widest gap-3 h-14 px-10 rounded-2xl shadow-xl">
            <RefreshCcw className="h-5 w-5" /> Réessayer
        </Button>
    </div>
  );

  return (
    <div className="space-y-12 animate-in fade-in duration-1000">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3">
            <h1 className="text-5xl md:text-6xl font-black text-white uppercase tracking-tighter leading-none italic">
                TABLEAU DE BORD
            </h1>
            <p className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-[#B8F34A]" /> 
                PILOTAGE FINANCIER ET TECHNIQUE EN TEMPS RÉEL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
              <Button asChild variant="outline" className="bg-[#111C2E] border-white/5 rounded-2xl h-14 px-8 font-black text-white text-[10px] tracking-widest uppercase hover:bg-[#17263A]">
                  <Link href="/dashboard/payments"><TrendingUp className="mr-3 h-5 w-5 text-emerald-400" /> COMPTABILITÉ</Link>
              </Button>
              <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black text-[10px] tracking-widest shadow-2xl shadow-[#B8F34A]/20 uppercase">
                  <Link href="/dashboard/players/add"><Plus className="mr-3 h-5 w-5" /> NOUVELLE INSCRIPTION</Link>
              </Button>
          </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <KpiCard 
            title="ADHÉSIONS ENCAISSÉES" 
            value={`${formatAmount(stats.regFeesCollected)} DH`} 
            icon={CreditCard} 
            description={
                <div className="text-[10px] font-black uppercase mt-2 space-y-1">
                    <p className="text-slate-500">RESTE À PERCEVOIR</p>
                    <p className={stats.regFeesPending > 0 ? "text-red-500 text-xs" : "text-slate-400"}>
                        {formatAmount(stats.regFeesPending)} DH
                    </p>
                </div>
            }
            extra={<div className="bg-[#B8F34A]/10 text-[#B8F34A] px-3 py-1 rounded-full text-[10px] font-black">SAISON SPORTIVE</div>}
          />
          <KpiCard 
            title="COTISATIONS MENSUELLES" 
            value={`${formatAmount(stats.monthlyFeesCollected)} DH`} 
            icon={Wallet} 
            description={
                <div className="text-[10px] font-black uppercase mt-2 space-y-1">
                    <p className="text-slate-500">IMPAYÉS EN COURS</p>
                    <p className={stats.monthlyFeesPending > 0 ? "text-red-500 text-xs" : "text-slate-400"}>
                        {formatAmount(stats.monthlyFeesPending)} DH
                    </p>
                </div>
            }
            extra={<div className="text-[#64748B] text-[10px] font-black uppercase">FLUX RÉCURRENTS</div>}
          />
          <KpiCard 
            title="RECETTES TOTALES" 
            value={`${formatAmount(stats.totalRevenue)} DH`} 
            icon={TrendingUp} 
            description={
                <div className="text-[10px] font-black uppercase mt-2 space-y-1">
                    <p className="text-slate-500">CRÉANCES GLOBALES</p>
                    <p className={stats.totalPending > 0 ? "text-red-500 text-xs" : "text-slate-400"}>
                        {formatAmount(stats.totalPending)} DH
                    </p>
                </div>
            }
            extra={<div className="text-[#B8F34A] flex items-center gap-1 font-black text-[10px]"><ArrowUpRight className="h-3 w-3" /> PERFORMANCE</div>}
          />
          <KpiCard 
            title="EFFECTIF TOTAL" 
            value={stats.playerCount.toString()} 
            icon={Users} 
            description={`${stats.maleCount} MASCULINS · ${stats.femaleCount} FÉMININES`}
            extra={<ChevronRight className="h-4 w-4 text-[#64748B]" />}
          />
      </div>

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
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B] italic">{upcomingEventsCount} ÉVÉNEMENTS À VENIR</p>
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
