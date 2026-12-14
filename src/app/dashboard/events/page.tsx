"use client";

import React from "react";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { PlusCircle, Clock, MapPin, Users, Loader2, ArrowLeft, Pencil, MoreHorizontal, Trash2, FileText, CheckCircle2, Trophy, History, TrendingUp, CalendarDays } from "lucide-react";
import Link from "next/link";
import { format, isSameDay, isToday, compareAsc, addHours, isPast } from "date-fns";
import { fr } from "date-fns/locale";
import { collection, query, onSnapshot, doc, updateDoc, where, orderBy, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuthState } from "react-firebase-hooks/auth";
import { AddScoreForm } from "@/components/events/add-score-form";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/kpi-card";

interface Event {
    id: string;
    type: string;
    category: string;
    status: string;
    date: Date;
    location?: string;
    teamHome?: string;
    teamAway?: string;
    scoreHome?: number;
    scoreAway?: number;
    isDeleted?: boolean;
}

export default function EventsPage() {
  const [user, loadingUser] = useAuthState(auth);
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const router = useRouter();
  const [eventToDelete, setEventToDelete] = useState<Event | null>(null);
  const [eventForScore, setEventForScore] = useState<Event | null>(null);

  useEffect(() => {
    if (!user) return;
    
    // Requête simplifiée : on ne filtre que par userId pour éviter les erreurs d'index
    const q = query(
      collection(db, "events"), 
      where("userId", "==", user.uid)
    );
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const eventsData = snap.docs
        .map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                ...data,
                date: data.date?.toDate() || new Date()
            } as Event;
        })
        // On filtre les archivés et les supprimés côté client pour éviter le besoin d'un index composite
        .filter(event => event.status !== "Archivé" && !event.isDeleted);

      // Tri chronologique côté client
      eventsData.sort((a, b) => compareAsc(a.date, b.date));
      
      setAllEvents(eventsData);
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const selectedEvents = useMemo(() => {
    if (!date) return [];
    return allEvents.filter((event) => isSameDay(event.date, date));
  }, [date, allEvents]);
  
  const stats = useMemo(() => {
    const active = allEvents.filter(e => e.status === 'À venir' || e.status === 'Prévu').length;
    const completed = allEvents.filter(e => e.status === 'Terminé').length;
    return { active, completed, total: allEvents.length };
  }, [allEvents]);

  const getEventTitle = (event: Event) => {
    const isMatch = event.type.includes("Match") || event.type.includes("Tournoi");
    if (isMatch) return `${event.teamHome} vs ${event.teamAway}`;
    return `${event.type} - ${event.category}`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
        case 'Terminé': return <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1"><CheckCircle2 className="h-3.3" /> Terminé</Badge>;
        case 'En cours': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 animate-pulse">En cours</Badge>;
        case 'Annulé': return <Badge variant="destructive" className="bg-red-500/10 text-red-500 border-red-500/20">Annulé</Badge>;
        default: return <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">À venir</Badge>;
    }
  };

  const handleDeleteEvent = async () => {
    if (!eventToDelete || !user) return;
    try {
      await updateDoc(doc(db, "events", eventToDelete.id), {
          isDeleted: true,
          deletedAt: serverTimestamp(),
          deletedBy: user.uid
      });
      toast({ title: "Événement déplacé dans la corbeille" });
    } catch (error) {
      console.error(error);
      toast({ variant: "destructive", title: "Erreur lors de la suppression" });
    } finally {
        setEventToDelete(null);
    }
  };

  if (loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground animate-pulse">Chargement du planning...</p>
    </div>
  );

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Calendrier</h1>
          <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>Pilotage des activités sportives et événements.</span>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <Button asChild variant="outline" className="flex-1 md:flex-none border-border rounded-xl h-12 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[9px] md:text-[10px]">
                <Link href="/dashboard/events/history">
                    <History className="mr-2 h-4 w-4 text-primary" /> HISTORIQUE
                </Link>
            </Button>
            <Button asChild variant="outline" className="flex-1 md:flex-none border-border rounded-xl h-12 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[9px] md:text-[10px]">
                <Link href="/dashboard/events/trash">
                    <Trash2 className="mr-2 h-4 w-4 text-slate-500" /> CORBEILLE
                </Link>
            </Button>
            <Button asChild className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-12 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[9px] md:text-[10px] shadow-2xl">
                <Link href="/dashboard/events/add">
                    <PlusCircle className="mr-2 h-4 w-4" /> NOUVEL ÉVÉNEMENT
                </Link>
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          <KpiCard title="SÉANCES PRÉVUES" value={stats.active.toString()} icon={CalendarDays} description="Activités à venir" />
          <KpiCard title="RÉALISÉES" value={stats.completed.toString()} icon={TrendingUp} description="Saison en cours" />
          <KpiCard title="VOLUME TOTAL" value={stats.total.toString()} icon={Trophy} description="Événements actifs" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10">
        <div className="lg:col-span-5 xl:col-span-4">
            <Card className="bg-card border-border shadow-2xl rounded-[32px] md:rounded-[40px] overflow-hidden">
                <CardContent className="p-3 md:p-6">
                    <Calendar 
                        mode="single" 
                        selected={date} 
                        onSelect={setDate} 
                        className="w-full" 
                        locale={fr} 
                        initialFocus 
                        modifiers={{ hasEvent: allEvents.map(e => e.date) }} 
                        modifiersClassNames={{ hasEvent: 'has-event-dot font-black text-primary underline decoration-2' }} 
                    />
                </CardContent>
            </Card>
        </div>
        
        <div className="lg:col-span-7 xl:col-span-8">
            <Card className="bg-card border-border shadow-2xl rounded-[32px] md:rounded-[40px] overflow-hidden h-full flex flex-col">
                <CardHeader className="p-6 md:p-10 pb-4 md:pb-6 border-b border-border">
                    <CardTitle className="text-xl md:text-3xl font-black italic tracking-tighter uppercase text-foreground">
                        {date ? (isToday(date) ? "Aujourd'hui" : format(date, "d MMMM yyyy", { locale: fr })) : "Planning journalier"}
                    </CardTitle>
                    <CardDescription className="text-[9px] md:text-xs font-bold uppercase tracking-widest text-slate-500">
                        {selectedEvents.length} séance(s) programmée(s)
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-4 md:p-10 space-y-4 flex-1 overflow-y-auto max-h-[600px] scrollbar-premium">
                    {selectedEvents.length > 0 ? (
                        selectedEvents.map(event => {
                            const isMatch = event.type.includes('Match') || event.type.includes('Tournoi');
                            const isFinished = event.status === 'Terminé' || event.scoreHome !== undefined;
                            const matchDuration = 2;
                            const finishExpectedTime = addHours(event.date, matchDuration);
                            const canEnterScore = isMatch && !isFinished && isPast(finishExpectedTime);

                            return (
                              <div key={event.id} className="bg-muted/30 group p-4 md:p-6 rounded-2xl md:rounded-3xl border border-border border-l-8 border-l-primary transition-all hover:bg-muted/50 relative overflow-hidden">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                      <div className="space-y-3 min-w-0">
                                          <div className="flex flex-wrap items-center gap-2">
                                              <Badge className="bg-primary text-[#0B1220] border-none font-black text-[7px] md:text-[8px] px-2 h-5 uppercase tracking-tighter italic">{event.type}</Badge>
                                              {getStatusBadge(event.status)}
                                          </div>
                                          <h4 className="text-sm md:text-lg font-black text-foreground uppercase italic tracking-tighter truncate pr-2">{getEventTitle(event)}</h4>
                                          <div className="flex flex-wrap items-center gap-4 text-[8px] md:text-[10px] font-bold uppercase text-slate-500">
                                              <div className="flex items-center gap-1.5"><Clock className="h-3 w-3 text-primary" /><span>{format(event.date, "HH:mm")}</span></div>
                                              {event.location && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-primary" /><span>{event.location}</span></div>}
                                              <div className="flex items-center gap-1.5"><Users className="h-3 w-3 text-primary" /><span>{event.category}</span></div>
                                          </div>
                                      </div>
                                      
                                      <div className="flex items-center gap-2 justify-end sm:justify-start">
                                          {isFinished && isMatch && (
                                              <div className="bg-foreground text-background px-4 py-2 rounded-xl text-lg md:text-2xl font-black italic tracking-tighter shadow-xl">
                                                  {event.scoreHome} - {event.scoreAway}
                                              </div>
                                          )}
                                          <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-card">
                                                    <MoreHorizontal className="h-5 w-5 text-slate-500" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card">
                                                <DropdownMenuLabel className="text-[9px] font-black uppercase text-slate-500 px-3 py-2">Pilotage Séance</DropdownMenuLabel>
                                                <Link href={`/dashboard/events/${event.id}`} passHref>
                                                    <DropdownMenuItem className="cursor-pointer rounded-xl h-11 gap-3 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground">
                                                        <FileText className="h-4 w-4" /> Détails complets
                                                    </DropdownMenuItem>
                                                </Link>
                                                {!isFinished && (
                                                    <Link href={`/dashboard/events/${event.id}/edit`} passHref>
                                                        <DropdownMenuItem className="cursor-pointer rounded-xl h-11 gap-3 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground">
                                                            <Pencil className="h-4 w-4" /> Modifier
                                                        </DropdownMenuItem>
                                                    </Link>
                                                )}
                                                {canEnterScore && (
                                                    <DropdownMenuItem onSelect={() => setEventForScore(event)} className="cursor-pointer rounded-xl h-11 gap-3 font-black text-xs text-primary focus:bg-primary focus:text-primary-foreground">
                                                        <Trophy className="h-4 w-4" /> Saisir le score
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuSeparator className="bg-border" />
                                                <DropdownMenuItem className="text-red-500 cursor-pointer rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10" onSelect={() => setEventToDelete(event)}>
                                                    <Trash2 className="h-4 w-4" /> Supprimer
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                          </DropdownMenu>
                                      </div>
                                  </div>
                              </div>
                            )
                        })
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 text-center opacity-20">
                            <PlusCircle className="h-12 w-12 mb-4" />
                            <p className="text-sm md:text-xl font-black uppercase tracking-tighter italic">Aucun événement ce jour</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>

      <AlertDialog open={!!eventToDelete} onOpenChange={(o) => !o && setEventToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-6 md:p-10 bg-card">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-xl md:text-3xl font-black uppercase tracking-tight italic text-red-600 leading-none pr-2">Suppression Temporaire</AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground font-bold text-xs md:text-base mt-4">
                  L'événement sera déplacé vers la corbeille. Vous pourrez le restaurer ultérieurement si nécessaire.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 md:mt-10 gap-2 md:gap-4">
                <AlertDialogCancel className="h-11 md:h-14 rounded-xl md:rounded-2xl px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] bg-secondary text-foreground border-none">Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteEvent} className="bg-red-600 hover:bg-red-700 text-white h-11 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] border-none shadow-xl shadow-red-500/20">Supprimer</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!eventForScore} onOpenChange={(o) => !o && setEventForScore(null)}>
        <DialogContent className="w-[95vw] sm:max-w-2xl p-0 overflow-hidden sm:rounded-[32px] border-none shadow-2xl bg-card">
            <DialogHeader className="p-6 md:p-10 pb-0 text-left">
                <DialogTitle className="text-foreground text-lg md:text-xl">Résultat & Stats</DialogTitle>
                <DialogDescription className="text-slate-500 text-xs">Saisie sécurisée des données de match.</DialogDescription>
            </DialogHeader>
            <div className="p-6 md:p-10 pt-4">
                {eventForScore && <AddScoreForm event={eventForScore} onFinished={() => setEventForScore(null)} />}
            </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
