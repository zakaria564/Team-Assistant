
"use client";

import { KpiCard } from "@/components/kpi-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
    Users, 
    Trophy, 
    ArrowUpRight, 
    Loader2, 
    ClipboardList, 
    Calendar,
    Target,
    Banknote,
    PieChart as PieChartIcon,
    ShieldAlert,
    RefreshCcw
} from "lucide-react";
import Link from 'next/link';
import { useEffect, useState, useCallback } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { format, startOfDay, compareAsc } from "date-fns";
import { fr } from "date-fns/locale";
import { PlayersByCategoryChart } from "@/components/dashboard/players-by-category-chart";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { 
    BarChart, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip as ReTooltip, 
    ResponsiveContainer,
    Cell
} from "recharts";

interface Player {
    id: string;
    category: string;
    gender: "Masculin" | "Féminin";
}

interface Event {
    id: string;
    type: string;
    teamHome: string;
    teamAway: string;
    category: string;
    date: any;
    status?: string;
}

export default function Dashboard() {
  const [user, loadingUser] = useAuthState(auth);
  const router = useRouter();
  const [stats, setStats] = useState({ players: 0, coaches: 0, upcomingEvents: 0, unpaidTotal: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [genderData, setGenderData] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<Event[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const initializeDashboard = useCallback(() => {
    if (!user || loadingUser || !mounted) return;

    setLoading(true);
    setError(null);
    
    // Players listener
    const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
        const playersData = snap.docs.map(d => d.data() as Player);
        const male = playersData.filter(p => p.gender !== "Féminin").length;
        const female = playersData.filter(p => p.gender === "Féminin").length;
        setGenderData([
            { name: 'Masculin', value: male, fill: '#17263A' },
            { name: 'Féminin', value: female, fill: '#B8F34A' }
        ]);
        const catMap = playersData.reduce((acc, p) => {
            const cat = p.category || "Inconnue";
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);
        const colors = ['#B8F34A', '#17263A', '#64748B', '#101B2B', '#EF4444', '#F59E0B'];
        setChartData(Object.entries(catMap).map(([name, value], i) => ({
            name, value, fill: colors[i % colors.length]
        })));
        setStats(prev => ({ ...prev, players: snap.size }));
        setLoading(false);
    }, (err) => { 
        console.error(err); 
        if (err.code === 'failed-precondition') setError("Index Firestore manquant.");
        setLoading(false);
    });

    // Coaches listener
    const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
        setStats(prev => ({ ...prev, coaches: snap.size }));
    });

    // Events listener
    const unsubEvents = onSnapshot(query(collection(db, "events"), where("userId", "==", user.uid)), (snap) => {
        const now = new Date();
        const events = snap.docs.map(d => ({ id: d.id, ...d.data() } as Event))
            .filter(ev => {
                const date = ev.date?.toDate ? ev.date.toDate() : new Date(ev.date);
                return date >= startOfDay(now);
            })
            .sort((a, b) => {
                const dA = a.date?.toDate ? a.date.toDate() : new Date(a.date);
                const dB = b.date?.toDate ? b.date.toDate() : new Date(b.date);
                return compareAsc(dA, dB);
            });
        setUpcomingEvents(events.slice(0, 5));
        setStats(prev => ({ ...prev, upcomingEvents: events.length }));
    });

    return () => { unsubPlayers(); unsubCoaches(); unsubEvents(); };
  }, [user, loadingUser, mounted]);

  useEffect(() => {
    const unsub = initializeDashboard();
    return () => { if (unsub) unsub(); };
  }, [initializeDashboard]);

  if (!mounted || loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-xs font-black uppercase tracking-widest text-muted-foreground">Chargement de l'intelligence club...</p>
    </div>
  );

  if (error) return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
          <ShieldAlert className="h-12 w-12 text-orange-400" />
          <p className="text-sm font-black uppercase italic">{error}</p>
          <Button onClick={() => initializeDashboard()} variant="outline" size="sm" className="gap-2 font-black uppercase text-[10px]">
              <RefreshCcw className="h-3 w-3" /> Relancer
          </Button>
      </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-4xl font-black uppercase tracking-tighter italic leading-none">Command Center</h1>
            <div className="text-muted-foreground font-medium text-sm flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" /> <span>Analyse temps réel des actifs du club.</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
              <Button asChild variant="outline" className="rounded-full font-black uppercase tracking-widest text-[10px] h-11 border-2 border-slate-300 bg-white">
                  <Link href="/dashboard/rankings"><Trophy className="mr-2 h-4 w-4 text-primary" /> Live Rankings</Link>
              </Button>
              <Button asChild className="rounded-full font-black uppercase tracking-widest text-[10px] h-11 px-8 shadow-xl shadow-primary/20">
                  <Link href="/dashboard/events/add"><Calendar className="mr-2 h-4 w-4" /> Programmer</Link>
              </Button>
          </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard title="Total Joueurs" value={stats.players.toString()} icon={Users} description="Effectif sportif global" trend="+2% vs mois dernier" />
          <KpiCard title="Encadrement" value={stats.coaches.toString()} icon={ClipboardList} description="Staff technique actif" />
          <KpiCard title="Prochains Matchs" value={stats.upcomingEvents.toString()} icon={Calendar} description="Rencontres programmées" />
          <KpiCard title="Flux Trésorerie" value="N/A" icon={Banknote} description="Cotisations en attente" variant="highlight" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2 shadow-xl border-2 border-slate-400 glass-card">
              <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-black uppercase tracking-tight">Analyse des Catégories</CardTitle>
                    <CardDescription>Répartition visuelle par groupes d'âge</CardDescription>
                  </div>
                  <PieChartIcon className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent className="pt-4">
                  {chartData.length > 0 ? (
                      <PlayersByCategoryChart data={chartData} />
                  ) : (
                      <div className="flex items-center justify-center h-[300px] border-2 border-dashed border-slate-300 rounded-2xl italic text-muted-foreground text-xs uppercase font-black">Données insuffisantes</div>
                  )}
              </CardContent>
          </Card>

          <Card className="shadow-xl border-2 border-slate-400 glass-card">
              <CardHeader>
                  <CardTitle className="text-lg font-black uppercase tracking-tight">Equilibre des Genres</CardTitle>
                  <CardDescription>Section Masculine / Féminine</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={genderData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.1} />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold', fill: 'currentColor'}} />
                          <YAxis hide />
                          <ReTooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: 'var(--card)' }} />
                          <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={40}>
                              {genderData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.fill} />
                              ))}
                          </Bar>
                      </BarChart>
                  </ResponsiveContainer>
              </CardContent>
          </Card>
      </div>

      <Card className="shadow-xl border-2 border-slate-400 overflow-hidden glass-card">
          <CardHeader className="bg-slate-50 px-8 py-6 border-b-2 border-slate-200">
              <div className="flex items-center justify-between">
                  <div className="space-y-1">
                      <CardTitle className="text-xl font-black uppercase tracking-tighter">Calendrier Proche</CardTitle>
                      <CardDescription>Les 5 prochaines échéances de vos équipes</CardDescription>
                  </div>
                  <Button asChild variant="outline" className="rounded-full hover:bg-primary border-2 border-slate-300 font-black uppercase tracking-widest text-[9px]">
                      <Link href="/dashboard/events">Full Calendar <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
              </div>
          </CardHeader>
          <CardContent className="p-0">
              {upcomingEvents.length > 0 ? (
                  <Table className="border-none">
                      <TableHeader className="bg-[#111C2E] text-white">
                          <TableRow className="hover:bg-transparent border-none">
                              <TableHead className="px-8 font-black uppercase text-[10px] tracking-widest text-slate-300">Rencontre / Nature</TableHead>
                              <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-300">Planification</TableHead>
                              <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-300">Groupe Cible</TableHead>
                              <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-slate-300">Action</TableHead>
                          </TableRow>
                      </TableHeader>
                      <TableBody>
                          {upcomingEvents.map(event => (
                              <TableRow key={event.id} className="group hover:bg-slate-50 transition-colors h-16 border-b-2 border-slate-100 last:border-0">
                                  <TableCell className="px-8 font-bold">
                                      <div className="flex flex-col">
                                          <span className="uppercase text-sm tracking-tighter">{event.type}</span>
                                          <span className="text-[10px] text-slate-400 font-black uppercase">{event.teamHome} vs {event.teamAway}</span>
                                      </div>
                                  </TableCell>
                                  <TableCell>
                                      <div className="flex items-center gap-3">
                                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-[10px] uppercase">
                                              {format(event.date?.toDate ? event.date.toDate() : new Date(event.date), "dd")}
                                          </div>
                                          <div className="flex flex-col">
                                              <span className="text-xs font-bold">{format(event.date?.toDate ? event.date.toDate() : new Date(event.date), "MMMM yyyy", { locale: fr })}</span>
                                              <span className="text-[10px] font-black text-slate-400">{format(event.date?.toDate ? event.date.toDate() : new Date(event.date), "HH:mm")}</span>
                                          </div>
                                      </div>
                                  </TableCell>
                                  <TableCell>
                                      <Badge variant="outline" className="rounded-md border-primary/20 text-primary font-black uppercase text-[9px] tracking-widest bg-primary/5">
                                          {event.category}
                                      </Badge>
                                  </TableCell>
                                  <TableCell className="text-right px-8">
                                      <Button variant="ghost" size="icon" className="rounded-full hover:bg-primary hover:text-[#101B2B] transition-all" onClick={() => router.push(`/dashboard/events/${event.id}`)}>
                                          <ArrowUpRight className="h-4 w-4" />
                                      </Button>
                                  </TableCell>
                              </TableRow>
                          ))}
                      </TableBody>
                  </Table>
              ) : (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                      <Calendar className="h-12 w-12 text-slate-300 opacity-50" />
                      <p className="text-xs font-black uppercase tracking-widest text-slate-400 italic">Aucun événement dans les 24 prochaines heures</p>
                  </div>
              )}
          </CardContent>
      </Card>
    </div>
  )
}
