"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  History, 
  Search, 
  Filter, 
  Calendar, 
  ChevronRight, 
  FileText, 
  Loader2, 
  Archive, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ArrowLeft,
  Trophy,
  Users,
  MapPin,
  CalendarDays,
  MoreHorizontal,
  Pencil,
  Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, updateDoc, doc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, isPast, isFuture, getYear, getMonth, compareDesc } from "date-fns";
import { fr } from "date-fns/locale";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KpiCard } from "@/components/kpi-card";
import { cn, formatAppDate } from "@/lib/utils";
import { 
  DropdownMenu, 
  DropdownMenuTrigger, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
  "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
  "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin", 
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

export default function EventsHistoryPage() {
  const [user] = useAuthState(auth);
  const router = useRouter();
  const { toast } = useToast();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventToDelete, setEventToDelete] = useState<any>(null);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterYear, setFilterYear] = useState(getYear(new Date()).toString());
  const [filterMonth, setFilterMonth] = useState("all");

  useEffect(() => {
    if (!user) return;

    // Requête simplifiée : on récupère tout et on filtre client-side
    const q = query(
      collection(db, "events"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs
        .map(d => ({ 
          id: d.id, 
          ...d.data(), 
          date: d.data().date?.toDate() || new Date() 
        }))
        .filter(e => !e.isDeleted); // Exclure les supprimés de l'historique actif

      // Tri chronologique inverse côté client (plus récent en premier)
      data.sort((a, b) => compareDesc(a.date, b.date));

      setEvents(data);
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error (History):", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const years = useMemo(() => {
    const y = new Set<string>();
    y.add(getYear(new Date()).toString());
    events.forEach(e => y.add(getYear(e.date).toString()));
    return Array.from(y).sort((a, b) => b.localeCompare(a));
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchSearch = e.type.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (e.teamHome?.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (e.teamAway?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchCategory = filterCategory === "all" || e.category === filterCategory;
      const matchYear = getYear(e.date).toString() === filterYear;
      const matchMonth = filterMonth === "all" || getMonth(e.date).toString() === filterMonth;
      
      return matchSearch && matchCategory && matchYear && matchMonth;
    });
  }, [events, searchTerm, filterCategory, filterYear, filterMonth]);

  const stats = useMemo(() => {
    return {
      total: events.length,
      upcoming: events.filter(e => e.status === 'À venir' || e.status === 'Prévu').length,
      finished: events.filter(e => e.status === 'Terminé').length,
      cancelled: events.filter(e => e.status === 'Annulé').length,
      archived: events.filter(e => e.status === 'Archivé').length,
    };
  }, [events]);

  const handleSoftDelete = async () => {
      if (!eventToDelete || !user) return;
      try {
          await updateDoc(doc(db, "events", eventToDelete.id), {
              isDeleted: true,
              deletedAt: serverTimestamp(),
              deletedBy: user.uid
          });
          toast({ title: "Événement déplacé dans la corbeille" });
      } catch (e) {
          console.error(e);
          toast({ variant: "destructive", title: "Erreur lors de la suppression" });
      } finally {
          setEventToDelete(null);
      }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Accès aux archives...</p>
    </div>
  );

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 md:gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted text-foreground shrink-0 shadow-sm">
            <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Historique Événements</h1>
            <p className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1 md:mt-2 flex items-center gap-2">
                <History className="h-2.5 w-2.5" /> Registre permanent du club
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="rounded-xl h-10 px-6 font-black uppercase text-[10px]">
            <Link href="/dashboard/events/trash"><Trash2 className="mr-2 h-4 w-4" /> Corbeille</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <KpiCard title="TOTAL" value={stats.total.toString()} icon={History} description="Historique global" />
          <KpiCard title="TERMINÉS" value={stats.finished.toString()} icon={CheckCircle2} description="Séances réalisées" />
          <KpiCard title="ANNULÉS" value={stats.cancelled.toString()} icon={XCircle} description="Activités annulées" />
          <KpiCard title="ARCHIVÉS" value={stats.archived.toString()} icon={Archive} description="Dossiers scellés" />
      </div>

      <Card className="bg-card border-border shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest pl-1">Recherche</label>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input 
                            placeholder="Nom, équipe..." 
                            className="pl-9 bg-background border-border h-11 text-xs font-bold"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest pl-1">Catégorie</label>
                    <Select value={filterCategory} onValueChange={setFilterCategory}>
                        <SelectTrigger className="h-11 bg-background border-border font-bold text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Toutes les catégories</SelectItem>
                            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest pl-1">Année</label>
                    <Select value={filterYear} onValueChange={setFilterYear}>
                        <SelectTrigger className="h-11 bg-background border-border font-bold text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest pl-1">Mois</label>
                    <Select value={filterMonth} onValueChange={setFilterMonth}>
                        <SelectTrigger className="h-11 bg-background border-border font-bold text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tous les mois</SelectItem>
                            {MONTHS.map((m, i) => <SelectItem key={m} value={i.toString()}>{m}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <Tabs defaultValue="all" className="w-full">
                <TabsList className="bg-muted border border-border h-12 p-1 rounded-2xl mb-8 w-full sm:w-auto">
                    <TabsTrigger value="all" className="rounded-xl font-black uppercase text-[8px] md:text-[9px] px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">TOUS</TabsTrigger>
                    <TabsTrigger value="upcoming" className="rounded-xl font-black uppercase text-[8px] md:text-[9px] px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">À VENIR</TabsTrigger>
                    <TabsTrigger value="past" className="rounded-xl font-black uppercase text-[8px] md:text-[9px] px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">PASSÉS</TabsTrigger>
                    <TabsTrigger value="archived" className="rounded-xl font-black uppercase text-[8px] md:text-[9px] px-6 h-full data-[state=active]:bg-slate-700 data-[state=active]:text-white">ARCHIVÉS</TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="space-y-3">
                    <EventList events={filteredEvents} onDelete={setEventToDelete} />
                </TabsContent>
                <TabsContent value="upcoming" className="space-y-3">
                    <EventList events={filteredEvents.filter(e => e.status !== 'Archivé' && (e.status === 'À venir' || e.status === 'Prévu'))} onDelete={setEventToDelete} />
                </TabsContent>
                <TabsContent value="past" className="space-y-3">
                    <EventList events={filteredEvents.filter(e => e.status !== 'Archivé' && (e.status === 'Terminé' || e.status === 'Annulé' || isPast(e.date)))} onDelete={setEventToDelete} />
                </TabsContent>
                <TabsContent value="archived" className="space-y-3">
                    <EventList events={filteredEvents.filter(e => e.status === 'Archivé')} onDelete={setEventToDelete} />
                </TabsContent>
            </Tabs>
        </div>
      </Card>

      <AlertDialog open={!!eventToDelete} onOpenChange={(o) => !o && setEventToDelete(null)}>
        <AlertDialogContent className="rounded-3xl p-8 bg-card border-none shadow-2xl">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-2xl font-black uppercase italic text-red-600">Déplacer vers la corbeille ?</AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground font-bold">
                    L'événement sera déplacé dans la corbeille. Vous pourrez le restaurer ultérieurement.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 gap-3">
                <AlertDialogCancel className="bg-muted border-none rounded-xl font-bold h-12 uppercase text-[10px]">Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handleSoftDelete} className="bg-red-600 text-white hover:bg-red-700 rounded-xl font-black h-12 uppercase text-[10px]">
                    Confirmer
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EventList({ events, onDelete }: { events: any[], onDelete: (e: any) => void }) {
    if (events.length === 0) {
        return (
            <div className="py-20 text-center opacity-30">
                <History className="h-12 w-12 mx-auto mb-4" />
                <p className="text-xl font-black uppercase tracking-tight italic">Aucun enregistrement trouvé</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-3">
            {events.map((e) => (
                <div key={e.id} className={cn(
                    "p-4 md:p-6 bg-muted/20 border border-border rounded-2xl md:rounded-3xl hover:bg-muted/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                    e.status === 'Archivé' && "opacity-60 grayscale"
                )}>
                    <Link href={`/dashboard/events/${e.id}`} className="flex-1 min-w-0">
                        <div className="flex items-center gap-4 md:gap-6 min-w-0">
                            <div className="h-12 w-12 md:h-14 md:w-14 rounded-xl bg-card border border-border flex flex-col items-center justify-center shrink-0">
                                <span className="text-[10px] font-black uppercase text-primary leading-none">{format(e.date, "MMM", { locale: fr })}</span>
                                <span className="text-xl font-black italic text-foreground leading-none">{format(e.date, "dd")}</span>
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="outline" className="text-[7px] font-black uppercase tracking-widest h-4 px-1.5">{e.type}</Badge>
                                    <span className="text-[7px] font-black uppercase text-slate-500">{e.category}</span>
                                </div>
                                <h4 className="font-black text-foreground uppercase italic tracking-tight truncate pr-2">
                                    {e.type.includes('Match') ? `${e.teamHome} vs ${e.teamAway}` : e.type}
                                </h4>
                                <div className="flex items-center gap-3 mt-1 text-[8px] md:text-[9px] font-bold text-slate-400 uppercase">
                                    <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5 text-primary" /> {format(e.date, "HH:mm")}</span>
                                    <span className="flex items-center gap-1 truncate"><MapPin className="h-2.5 w-2.5 text-primary" /> {e.location || "Lieu non précisé"}</span>
                                </div>
                            </div>
                        </div>
                    </Link>
                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-none pt-3 sm:pt-0">
                        <div className="flex flex-col items-end gap-1">
                            {e.scoreHome !== undefined && (
                                <span className="text-lg font-black italic text-foreground leading-none">{e.scoreHome} - {e.scoreAway}</span>
                            )}
                            <div className="flex items-center gap-2">
                                {e.status === 'Terminé' && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                                {e.status === 'Archivé' && <Archive className="h-3 w-3 text-slate-400" />}
                                <span className="text-[8px] font-black uppercase tracking-widest text-slate-500">{e.status}</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-card">
                                        <MoreHorizontal className="h-5 w-5 text-slate-500" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52 p-2 rounded-2xl bg-card border-border shadow-2xl">
                                    <DropdownMenuItem asChild>
                                        <Link href={`/dashboard/events/${e.id}/edit`} className="cursor-pointer rounded-xl h-11 gap-3 font-bold text-xs">
                                            <Pencil className="h-4 w-4" /> Modifier
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => onDelete(e)} className="text-red-500 cursor-pointer rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10">
                                        <Trash2 className="h-4 w-4" /> Supprimer
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <Link href={`/dashboard/events/${e.id}`} className="h-8 w-8 md:h-10 md:w-10 rounded-xl bg-card border border-border flex items-center justify-center text-primary">
                                <ChevronRight className="h-5 w-5" />
                            </Link>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
