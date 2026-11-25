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
    Target
} from "lucide-react";
import Link from 'next/link';
import { useEffect, useState, useCallback } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { startOfDay, compareAsc } from "date-fns";
import { useAuthState } from "react-firebase-hooks/auth";
import { PlayersByCategoryChart } from "@/components/dashboard/players-by-category-chart";

interface Player {
    id: string;
    category: string;
    gender: "Masculin" | "Féminin";
}

export default function Dashboard() {
  const [user, loadingUser] = useAuthState(auth);
  const [stats, setStats] = useState({ 
    players: 0, 
    male: 0, 
    female: 0, 
    coaches: 0, 
    upcomingEvents: 0, 
    totalRevenue: 600 // Example from photo
  });
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const initializeDashboard = useCallback(() => {
    if (!user || loadingUser || !mounted) return;

    setLoading(true);
    
    // Players listener
    const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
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
        
        setStats(prev => ({ 
            ...prev, 
            players: snap.size,
            male,
            female
        }));
        setLoading(false);
    });

    // Coaches listener
    const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
        setStats(prev => ({ ...prev, coaches: snap.size }));
    });

    // Events listener
    const unsubEvents = onSnapshot(query(collection(db, "events"), where("userId", "==", user.uid)), (snap) => {
        const now = new Date();
        const eventsCount = snap.docs.filter(d => {
            const ev = d.data();
            const date = ev.date?.toDate ? ev.date.toDate() : new Date(ev.date);
            return date >= startOfDay(now);
        }).length;
        setStats(prev => ({ ...prev, upcomingEvents: eventsCount }));
    });

    return () => { unsubPlayers(); unsubCoaches(); unsubEvents(); };
  }, [user, loadingUser, mounted]);

  useEffect(() => {
    const unsub = initializeDashboard();
    return () => { if (unsub) unsub(); };
  }, [initializeDashboard]);

  if (!mounted || loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-10">
      {/* Page Title - Match photo */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-white uppercase tracking-tight leading-none">Tableau de bord</h1>
            <p className="text-slate-500 font-medium text-sm max-w-xl">
                Suivi en temps réel des effectifs masculins et féminins, de l'activité sportive et des finances.
            </p>
          </div>
          <div className="flex items-center gap-3">
              <Button asChild variant="outline" className="bg-[#111C2E] border-white/5 rounded-lg font-bold text-white text-xs h-10 px-4">
                  <Link href="/dashboard/rankings"><Trophy className="mr-2 h-4 w-4 text-orange-400" /> Classements</Link>
              </Button>
              <Button asChild className="bg-primary hover:bg-primary/90 text-black font-black text-xs h-10 px-4 rounded-lg">
                  <Link href="/dashboard/events/add"><Plus className="mr-2 h-4 w-4" /> Ajouter un match</Link>
              </Button>
          </div>
      </div>

      {/* KPI Section - Match photo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard 
            title="TOTAL JOUEURS" 
            value={stats.players.toString()} 
            icon={Users} 
            description={
                <div className="flex gap-3 text-[10px] font-black uppercase">
                    <span className="text-blue-400">{stats.male} Masculin</span>
                    <span className="text-pink-400">{stats.female} Féminin</span>
                </div>
            }
            extra={<span className="text-primary text-[10px] font-black">100% actifs</span>}
          />
          <KpiCard 
            title="ENTRAÎNEURS" 
            value={stats.coaches.toString()} 
            icon={ClipboardList} 
            description={`${stats.coaches} Hommes · 0 Femmes`}
            extra={<span className="text-slate-500 text-[10px] font-black">0 actifs</span>}
          />
          <KpiCard 
            title="COTISATIONS ENCAISSÉES" 
            value={`${stats.totalRevenue} DH`} 
            icon={Wallet} 
            description={`Reste dû : 0 DH · M 0 DH / F ${stats.totalRevenue} DH`}
            extra={<span className="text-primary text-[10px] font-black">100% perçus</span>}
          />
          <KpiCard 
            title="CALENDRIER À VENIR" 
            value={stats.upcomingEvents.toString()} 
            icon={Calendar} 
            description="0 entraînement(s) · 1 total saisis"
            extra={<span className="text-slate-500 text-[10px] font-black">0 match(s)</span>}
          />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-[#111C2E] p-8 rounded-[20px] space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-widest text-white">Évolution des effectifs</h3>
                <Target className="h-4 w-4 text-primary" />
              </div>
              <div className="h-[200px] flex items-center justify-center border border-white/5 rounded-xl italic text-slate-600 text-xs">
                Graphique d'évolution...
              </div>
          </div>

          <div className="bg-[#111C2E] p-8 rounded-[20px] space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-widest text-white">Répartition par Catégorie</h3>
                <div className="h-2 w-2 rounded-full bg-primary" />
              </div>
              <PlayersByCategoryChart data={chartData} />
          </div>
      </div>
    </div>
  )
}