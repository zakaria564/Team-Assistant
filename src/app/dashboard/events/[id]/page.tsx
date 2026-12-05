"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc, collection, query, where, getDocs, updateDoc, writeBatch } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft, Calendar as CalendarIcon, Clock, MapPin, Trophy, Users, CheckCircle2, CheckSquare, Flag, Edit } from "lucide-react";
import { format, isPast, addHours } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddScoreForm } from "@/components/events/add-score-form";
import { useAuthState } from "react-firebase-hooks/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ id: string }>;
};

const ATTENDANCE_STATUSES = [
    { code: 'P', label: 'Présent', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
    { code: 'A', label: 'Absent', color: 'bg-red-500/10 text-red-500 border-red-500/20' },
    { code: 'AJ', label: 'Justifié', color: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
    { code: 'R', label: 'Retard', color: 'bg-orange-500/10 text-orange-500 border-orange-500/20' },
    { code: 'NR', label: 'N/R', color: 'bg-slate-500/10 text-slate-500 border-slate-500/20' }
];

export default function EventDetailPage({ params }: PageProps) {
  const { id: eventId } = use(params);
  
  const router = useRouter();
  const [user] = useAuthState(auth);
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isScoreDialogOpen, setIsScoreDialogOpen] = useState(false);
  
  // Attendance details
  const [attendance, setAttendance] = useState<any[]>([]);
  const [playersMap, setPlayersMap] = useState<Record<string, any>>({});
  const [teamLogos, setTeamLogos] = useState<{ [key: string]: string | null }>({});

  const fetchEventData = useCallback(async () => {
    if (!eventId || !user) return;
    setLoading(true);
    try {
      // 1. Event metadata
      const snap = await getDoc(doc(db, "events", eventId));
      if (!snap.exists()) {
          router.push('/dashboard/events');
          return;
      }
      const data = snap.data();
      setEvent({ id: snap.id, ...data, date: data.date.toDate() });

      // 2. Attendance records
      const qAtt = query(collection(db, "attendanceRecords"), where("eventId", "==", eventId));
      const attSnap = await getDocs(qAtt);
      const attData = attSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setAttendance(attData);

      // 3. Players info
      if (attData.length > 0) {
          const playerIds = attData.map(r => r.playerId);
          const pMap: Record<string, any> = {};
          // Firestore 'in' limit is 30, for bigger rosters we'd need chunks
          const qPlayers = query(collection(db, "players"), where("__name__", "in", playerIds.slice(0, 30)));
          const pSnap = await getDocs(qPlayers);
          pSnap.docs.forEach(d => pMap[d.id] = d.data());
          setPlayersMap(pMap);
      }

      // 4. Team logos for matches
      if (data.type.includes('Match') || data.type.includes('Tournoi')) {
          const logos: { [key: string]: string | null } = {};
          const clubDoc = await getDoc(doc(db, "clubs", user.uid));
          if (clubDoc.exists()) logos[clubDoc.data().clubName?.trim()] = clubDoc.data().logoUrl || null;

          const teams = [data.teamHome, data.teamAway].filter(Boolean);
          for (const teamName of teams) {
              const trimmed = teamName.trim();
              if (logos[trimmed] === undefined) {
                  const qOpp = query(collection(db, "opponents"), where("userId", "==", user.uid), where("name", "==", trimmed));
                  const oppSnap = await getDocs(qOpp);
                  logos[trimmed] = !oppSnap.empty ? oppSnap.docs[0].data().logoUrl || null : null;
              }
          }
          setTeamLogos(logos);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [eventId, user, router]);

  useEffect(() => {
    fetchEventData();
  }, [fetchEventData]);

  if (loading) return (
      <div className="flex flex-col items-center justify-center py-40">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-[10px] font-black uppercase text-slate-500 tracking-widest">Chargement du dossier événement...</p>
      </div>
  );

  if (!event) return null;

  const isMatch = event.type.includes("Match") || event.type.includes("Tournoi");
  const isFinished = event.status === 'Terminé' || event.scoreHome !== undefined;
  
  const finishExpectedTime = addHours(event.date, isMatch ? 2 : 1.5);
  const canEnterScore = isMatch && !isFinished && isPast(finishExpectedTime);

  const TeamLogo = ({ name }: { name: string }) => {
    const trimmed = name?.trim();
    return (
        <div className="h-16 w-16 sm:h-20 sm:w-20 bg-[#111C2E] shadow-xl rounded-2xl flex items-center justify-center border border-white/10 overflow-hidden p-2">
            {teamLogos[trimmed] ? (
                <img src={teamLogos[trimmed]!} alt={name} className="h-full w-full object-contain" />
            ) : (
                <Trophy className="h-8 w-8 text-slate-700" />
            )}
        </div>
    );
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10">
            <ArrowLeft className="h-6 w-6 text-white" />
          </Button>
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">
                {isMatch ? `${event.teamHome} vs ${event.teamAway}` : event.type}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Session : {format(event.date, "EEEE dd MMMM", { locale: fr })} à {format(event.date, "HH:mm")}
            </div>
          </div>
        </div>
        <div className="flex gap-3">
            <Button variant="outline" className="bg-white/5 border-white/5 rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px] text-white" onClick={() => router.push(`/dashboard/events/${event.id}/edit`)}>
                <Edit className="mr-3 h-5 w-5" /> MODIFIER
            </Button>
            {canEnterScore && (
                <Button onClick={() => setIsScoreDialogOpen(true)} className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px]">
                    <Trophy className="mr-3 h-5 w-5" /> SAISIR SCORE
                </Button>
            )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* EVENT CARD */}
        <div className="lg:col-span-8 space-y-10">
            <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[48px] overflow-hidden">
                <CardHeader className="p-10 pb-6 border-b border-white/5">
                    <div className="flex justify-between items-center mb-10">
                        <Badge className="bg-primary text-[#0B1220] border-none font-black text-[10px] px-6 h-8 uppercase tracking-widest italic">
                            {event.type}
                        </Badge>
                        <Badge variant="outline" className={cn(
                            "font-black text-[10px] px-6 h-8 uppercase tracking-widest",
                            isFinished ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-primary/5 text-primary border-primary/20"
                        )}>
                            {isFinished ? "TERMINÉ" : event.status}
                        </Badge>
                    </div>

                    {isMatch ? (
                        <div className="flex items-center justify-around py-4">
                            <div className="flex flex-col items-center gap-4 text-center">
                                <TeamLogo name={event.teamHome} />
                                <span className="text-xl font-black text-white uppercase italic tracking-tighter">{event.teamHome}</span>
                            </div>
                            <div className="flex flex-col items-center gap-2">
                                {isFinished ? (
                                    <div className="text-6xl font-black italic tracking-tighter text-white bg-[#0B1220] px-8 py-4 rounded-[32px] shadow-2xl border border-white/5">
                                        {event.scoreHome} - {event.scoreAway}
                                    </div>
                                ) : (
                                    <span className="text-5xl font-black italic text-slate-800">VS</span>
                                )}
                            </div>
                            <div className="flex flex-col items-center gap-4 text-center">
                                <TeamLogo name={event.teamAway} />
                                <span className="text-xl font-black text-white uppercase italic tracking-tighter">{event.teamAway}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-6">
                            <h2 className="text-4xl font-black text-white uppercase italic tracking-tighter">{event.type}</h2>
                            <p className="text-slate-500 font-bold uppercase tracking-widest mt-2">{event.category}</p>
                        </div>
                    )}
                </CardHeader>
                <CardContent className="p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center text-primary"><CalendarIcon className="h-6 w-6" /></div>
                        <div>
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Date séance</p>
                            <p className="text-white font-bold">{format(event.date, "dd MMM yyyy", { locale: fr })}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center text-primary"><Clock className="h-6 w-6" /></div>
                        <div>
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Début</p>
                            <p className="text-white font-bold">{format(event.date, "HH:mm")}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center text-primary"><MapPin className="h-6 w-6" /></div>
                        <div>
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Localisation</p>
                            <p className="text-white font-bold truncate max-w-[150px]">{event.location || "Non spécifié"}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* ATTENDANCE SHEET */}
            <div className="bg-[#111C2E] rounded-[48px] border border-white/5 shadow-2xl overflow-hidden">
                <div className="p-10 border-b border-white/5 flex items-center justify-between">
                    <div>
                        <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter flex items-center gap-4">
                            <CheckSquare className="h-8 w-8 text-primary" /> Feuille de Présence
                        </h3>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-2">Registre d'assiduité technique</p>
                    </div>
                    <Badge className="bg-primary/10 text-primary border-none font-black text-[10px] px-6 h-8">
                        {attendance.length} Athlètes inscrits
                    </Badge>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-[#17263A] text-slate-500 h-14">
                                <th className="pl-10 font-black uppercase text-[10px] tracking-widest">Joueur</th>
                                <th className="font-black uppercase text-[10px] tracking-widest">Catégorie</th>
                                <th className="font-black uppercase text-[10px] tracking-widest text-center">Licence</th>
                                <th className="pr-10 font-black uppercase text-[10px] tracking-widest text-right">Statut</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {attendance.length > 0 ? attendance.map((record) => {
                                const player = playersMap[record.playerId];
                                const status = ATTENDANCE_STATUSES.find(s => s.code === record.status);
                                return (
                                    <tr key={record.id} className="h-20 hover:bg-white/5 transition-colors">
                                        <td className="pl-10">
                                            <div className="flex items-center gap-4">
                                                <Avatar className="h-10 w-10 border-2 border-white/5">
                                                    <AvatarImage src={player?.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/20 text-primary font-black italic">{player?.name?.charAt(0) || "?"}</AvatarFallback>
                                                </Avatar>
                                                <span className="text-xs font-black text-white uppercase italic">{player?.firstName} {player?.name}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <Badge className="bg-white/5 text-slate-400 border-none text-[9px] font-black">{event.category}</Badge>
                                        </td>
                                        <td className="text-center font-bold text-slate-500 text-[10px] uppercase">
                                            {player?.licenseNumber || "---"}
                                        </td>
                                        <td className="pr-10 text-right">
                                            <Badge className={cn("text-[9px] font-black uppercase px-4 h-6 border", status?.color)}>
                                                {status?.label || record.status}
                                            </Badge>
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={4} className="h-32 text-center text-slate-500 font-bold italic">Aucune donnée de présence pour cet événement.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        {/* SUMMARY SIDEBAR */}
        <div className="lg:col-span-4 space-y-6">
            <div className="bg-[#111C2E] p-10 rounded-[40px] border border-white/5 space-y-8 shadow-2xl">
                <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                    <Flag className="h-5 w-5" /> Bilan assiduité
                </h3>
                
                <div className="space-y-6">
                    <div className="flex justify-between items-end border-b border-white/5 pb-4">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Présences (P+R)</span>
                        <span className="text-2xl font-black text-emerald-500 italic">
                            {attendance.filter(r => r.status === 'P' || r.status === 'R').length}
                        </span>
                    </div>
                    <div className="flex justify-between items-end border-b border-white/5 pb-4">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Absences (A+AJ)</span>
                        <span className="text-2xl font-black text-red-500 italic">
                            {attendance.filter(r => r.status === 'A' || r.status === 'AJ').length}
                        </span>
                    </div>
                    <div className="flex justify-between items-end">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Taux de présence</span>
                        <span className="text-3xl font-black text-white italic">
                            {attendance.length > 0 ? Math.round((attendance.filter(r => r.status === 'P' || r.status === 'R').length / attendance.length) * 100) : 0}%
                        </span>
                    </div>
                </div>
            </div>

            <div className="bg-[#111C2E] p-10 rounded-[40px] border border-white/5 shadow-2xl">
                 <h3 className="text-sm font-black text-white uppercase tracking-[0.2em] italic flex items-center gap-3 mb-6">
                    <Users className="h-5 w-5 text-primary" /> Groupe concerné
                </h3>
                <div className="p-6 bg-[#0B1220] rounded-[24px] border border-white/5 text-center">
                    <span className="text-4xl font-black italic text-primary tracking-tighter uppercase">{event.category}</span>
                </div>
            </div>
        </div>
      </div>

      <Dialog open={isScoreDialogOpen} onOpenChange={setIsScoreDialogOpen}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden sm:rounded-[32px] border-none shadow-2xl bg-[#111C2E]">
            <DialogHeader className="p-10 pb-0">
                <DialogTitle className="text-white">Résultat & Statistiques</DialogTitle>
                <DialogDescription className="text-slate-500">Enregistrez le score et les buteurs du match.</DialogDescription>
            </DialogHeader>
            <div className="p-10 pt-4">
                {event && <AddScoreForm event={event} onFinished={() => {
                    setIsScoreDialogOpen(false);
                    fetchEventData();
                }} />}
            </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}