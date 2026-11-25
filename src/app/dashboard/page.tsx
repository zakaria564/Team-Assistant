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
    ArrowUpRight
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

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const [stats, setStats] = useState({ 
    players: 0, 
    male: 0, 
    female: 0, 
    coaches: 0, 
    upcomingEvents: 0, 
    totalRevenue: 600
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
        
        setStats(prev => ({ ...prev, players: snap.size, male, female }));
        setLoading(false);
    });

    const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
        setStats(prev => ({ ...prev, coaches: snap.size }));
    });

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
                PILOTAGE EN TEMPS RÉEL DES EFFECTIFS ET DES FINANCES.
            </p>
          </div>
          <div className="flex items-center gap-4">
              <Button asChild variant="outline" className="bg-[#111C2E] border-white/5 rounded-2xl font-black text-white text-[10px] tracking-widest h-14 px-8 uppercase hover:bg-[#17263A]">
                  <Link href="/dashboard/rankings"><Trophy className="mr-3 h-5 w-5 text-orange-400" /> CLASSEMENTS</Link>
              </Button>
              <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] font-black text-[10px] tracking-widest h-14 px-10 rounded-2xl shadow-2xl shadow-[#B8F34A]/20 uppercase">
                  <Link href="/dashboard/events/add"><Plus className="mr-3 h-5 w-5" /> AJOUTER UN MATCH</Link>
              </Button>
          </div>
      </div>

      {/* KPI Section - Designed from Photo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <KpiCard 
            title="TOTAL JOUEURS" 
            value={stats.players.toString()} 
            icon={Users} 
            description={
                <div className="flex gap-4 text-[10px] font-black uppercase mt-2">
                    <span className="text-blue-400">{stats.male} MASCULIN</span>
                    <span className="text-pink-400">{stats.female} FÉMININ</span>
                </div>
            }
            extra={<div className="bg-[#B8F34A]/10 text-[#B8F34A] px-3 py-1 rounded-full text-[10px] font-black">100% ACTIFS</div>}
          />
          <KpiCard 
            title="ENTRAÎNEURS" 
            value={stats.coaches.toString()} 
            icon={ClipboardList} 
            description={`${stats.coaches} HOMMES · 0 FEMMES`}
            extra={<div className="text-[#64748B] text-[10px] font-black uppercase">STAFF TECHNIQUE</div>}
          />
          <KpiCard 
            title="COTISATIONS" 
            value={`${stats.totalRevenue} DH`} 
            icon={Wallet} 
            description={`RESTE DÛ : 0 DH · ENCAISSÉ : ${stats.totalRevenue} DH`}
            extra={<div className="text-[#B8F34A] flex items-center gap-1 font-black text-[10px]"><ArrowUpRight className="h-3 w-3" /> SAISON EN COURS</div>}
          />
          <KpiCard 
            title="CALENDRIER" 
            value={stats.upcomingEvents.toString()} 
            icon={Calendar} 
            description="ÉVÉNEMENTS À VENIR CETTE SEMAINE"
            extra={<ChevronRight className="h-4 w-4 text-[#64748B]" />}
          />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="bg-[#111C2E] p-10 rounded-[40px] shadow-2xl border border-white/5 space-y-8 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#B8F34A]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-[#B8F34A]/10 transition-all" />
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-[0.3em] text-white italic">ÉVOLUTION DES EFFECTIFS</h3>
                <Target className="h-6 w-6 text-[#B8F34A]" />
              </div>
              <div className="h-[250px] flex items-center justify-center border-2 border-white/5 rounded-3xl border-dashed">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#64748B] italic">Analyse des flux mensuels en cours...</span>
              </div>
          </div>

          <div className="bg-[#111C2E] p-10 rounded-[40px] shadow-2xl border border-white/5 space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-[0.3em] text-white italic">RÉPARTITION PAR CATÉGORIE</h3>
                <div className="h-3 w-3 rounded-full bg-[#B8F34A] shadow-[0_0_15px_#B8F34A]" />
              </div>
              <PlayersByCategoryChart data={chartData} />
          </div>
      </div>
    </div>
  )
}