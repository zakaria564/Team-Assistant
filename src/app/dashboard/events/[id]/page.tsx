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

  const TeamLogo = ({ name, size = "large" }: { name: string, size?: "small" | "large" }) => {
    const trimmed = name?.trim();
    return (
        <div className={cn(
            "bg-[#111C2E] shadow-xl rounded-xl flex items-center justify-center border border-white/10 overflow-hidden p-1.5",
            size === "large" ? "h-14 w-14 sm:h-20 sm:w-20" : "h-10 w-10"
        )}>
            {teamLogos[trimmed] ? (
                <img src={teamLogos[trimmed]!} alt={name} className="h-full w-full object-contain" />
            ) : (
                <Trophy className={cn("text-slate-700", size === "large" ? "h-6 w-6 sm:h-8 sm:w-8" : "h-4 w-4")} />
            )}
        </div>
    );
  };

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto pb-10 md:pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
        <div className="flex items-center gap-3 md:gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-white/5 border border-white/5 h-10 w-10 md:h-12 md:w-12 hover:bg-white/10">
            <ArrowLeft className="h-5 w-5 md:h-6 md:w-6 text-white" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tighter italic text-white leading-tight truncate">
                {isMatch ? `${event.teamHome} vs ${event.teamAway}` : event.type}
            </h1>
            <div className="flex items-center gap-2 mt-1 text-[7px] md:text-[10px] font-black uppercase tracking-[0.15em] md:tracking-[0.2em] text-slate-500">
                <div className="h-1.5 w-1.5 md:h-2 md:w-2 rounded-full bg-primary shrink-0" />
                <span className="truncate">Session : {format(event.date, "EEEE dd MMMM", { locale: fr })} à {format(event.date, "HH:mm")}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <Button variant="outline" className="flex-1 md:flex-none bg-white/5 border-white/5 rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-white" onClick={() => router.push(`/dashboard/events/${event.id}/edit`)}>
                <Edit className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5" /> MODIFIER
            </Button>
            {canEnterScore && (
                <Button onClick={() => setIsScoreDialogOpen(true)} className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px]">
                    <Trophy className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5" /> SAISIR SCORE
                </Button>
            )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10">
        {/* EVENT CARD */}
        <div className="lg:col-span-8 space-y-6 md:space-y-10">
            <Card className="bg-[#111C2E] border-none shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden">
                <CardHeader className="p-6 md:p-10 pb-4 md:pb-6 border-b border-white/5">
                    <div className="flex justify-between items-center mb-6 md:mb-10">
                        <Badge className="bg-primary text-[#0B1220] border-none font-black text-[7px] md:text-[10px] px-3 md:px-6 h-6 md:h-8 uppercase tracking-widest italic">
                            {event.type}
                        </Badge>
                        <Badge variant="outline" className={cn(
                            "font-black text-[7px] md:text-[10px] px-3 md:px-6 h-6 md:h-8 uppercase tracking-widest",
                            isFinished ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-primary/5 text-primary border-primary/20"
                        )}>
                            {isFinished ? "TERMINÉ" : event.status}
                        </Badge>
                    </div>

                    {isMatch ? (
                        <div className="flex items-center justify-around py-2 md:py-4 gap-2">
                            <div className="flex flex-col items-center gap-2 md:gap-4 text-center min-w-0 flex-1">
                                <TeamLogo name={event.teamHome} />
                                <span className="text-[10px] md:text-xl font-black text-white uppercase italic tracking-tighter truncate w-full">{event.teamHome}</span>
                            </div>
                            <div className="flex flex-col items-center gap-1 md:gap-2 shrink-0">
                                {isFinished ? (
                                    <div className="text-2xl md:text-6xl font-black italic tracking-tighter text-white bg-[#0B1220] px-3 md:px-8 py-2 md:py-4 rounded-xl md:rounded-[32px] shadow-2xl border border-white/5">
                                        {event.scoreHome} - {event.scoreAway}
                                    </div>
                                ) : (
                                    <span className="text-xl md:text-5xl font-black italic text-slate-800">VS</span>
                                )}
                            </div>
                            <div className="flex flex-col items-center gap-2 md:gap-4 text-center min-w-0 flex-1">
                                <TeamLogo name={event.teamAway} />
                                <span className="text-[10px] md:text-xl font-black text-white uppercase italic tracking-tighter truncate w-full">{event.teamAway}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-4 md:py-6">
                            <h2 className="text-2xl md:text-4xl font-black text-white uppercase italic tracking-tighter">{event.type}</h2>
                            <p className="text-slate-500 font-bold uppercase tracking-widest text-[9px] md:text-[10px] mt-1 md:mt-2">{event.category}</p>
                        </div>
                    )}
                </CardHeader>
                <CardContent className="p-6 md:p-10 grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
                    <div className="flex items-center gap-3 md:gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-white/5 flex items-center justify-center text-primary"><CalendarIcon className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div>
                            <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">Date séance</p>
                            <p className="text-white font-bold text-xs md:text-sm">{format(event.date, "dd MMM yyyy", { locale: fr })}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 md:gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-white/5 flex items-center justify-center text-primary"><Clock className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div>
                            <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">Début</p>
                            <p className="text-white font-bold text-xs md:text-sm">{format(event.date, "HH:mm")}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 md:gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-white/5 flex items-center justify-center text-primary"><MapPin className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div className="min-w-0">
                            <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">Localisation</p>
                            <p className="text-white font-bold text-xs md:text-sm truncate max-w-[120px] md:max-w-[150px]">{event.location || "Non spécifié"}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* ATTENDANCE SHEET */}
            <div className="bg-[#111C2E] rounded-3xl md:rounded-[48px] border border-white/5 shadow-2xl overflow-hidden">
                <div className="p-6 md:p-10 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-xl md:text-2xl font-black text-white uppercase italic tracking-tighter flex items-center gap-3 md:gap-4">
                            <CheckSquare className="h-6 w-6 md:h-8 md:w-8 text-primary shrink-0" /> <span>Feuille de Présence</span>
                        </h3>
                        <p className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1 md:mt-2">Registre d'assiduité technique</p>
                    </div>
                    <Badge className="bg-primary/10 text-primary border-none font-black text-[8px] md:text-[10px] px-4 md:px-6 h-6 md:h-8 w-fit">
                        {attendance.length} Athlètes inscrits
                    </Badge>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[500px] lg:min-w-0">
                        <thead>
                            <tr className="bg-[#17263A] text-slate-500 h-12 md:h-14">
                                <th className="pl-6 md:pl-10 font-black uppercase text-[8px] md:text-[10px] tracking-widest">Joueur</th>
                                <th className="font-black uppercase text-[8px] md:text-[10px] tracking-widest">Catégorie</th>
                                <th className="font-black uppercase text-[8px] md:text-[10px] tracking-widest text-center">Licence</th>
                                <th className="pr-6 md:pr-10 font-black uppercase text-[8px] md:text-[10px] tracking-widest text-right">Statut</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {attendance.length > 0 ? attendance.map((record) => {
                                const player = playersMap[record.playerId];
                                const status = ATTENDANCE_STATUSES.find(s => s.code === record.status);
                                return (
                                    <tr key={record.id} className="h-16 md:h-20 hover:bg-white/5 transition-colors">
                                        <td className="pl-6 md:pl-10">
                                            <div className="flex items-center gap-3 md:gap-4">
                                                <Avatar className="h-8 w-8 md:h-10 md:w-10 border-2 border-white/5">
                                                    <AvatarImage src={player?.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/20 text-primary font-black italic text-[8px] md:text-xs">{player?.name?.charAt(0) || "?"}</AvatarFallback>
                                                </Avatar>
                                                <span className="text-[10px] md:text-xs font-black text-white uppercase italic truncate max-w-[100px] md:max-w-none">{player?.firstName} {player?.name}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <Badge className="bg-white/5 text-slate-400 border-none text-[8px] md:text-[9px] font-black">{event.category}</Badge>
                                        </td>
                                        <td className="text-center font-bold text-slate-500 text-[8px] md:text-[10px] uppercase">
                                            {player?.licenseNumber || "---"}
                                        </td>
                                        <td className="pr-6 md:pr-10 text-right">
                                            <Badge className={cn("text-[7px] md:text-[9px] font-black uppercase px-2 md:px-4 h-5 md:h-6 border", status?.color)}>
                                                {status?.label || record.status}
                                            </Badge>
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={4} className="h-32 text-center text-slate-500 font-bold italic text-xs">Aucune donnée de présence pour cet événement.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        {/* SUMMARY SIDEBAR */}
        <div className="lg:col-span-4 space-y-6">
            <div className="bg-[#111C2E] p-6 md:p-10 rounded-[32px] md:rounded-[40px] border border-white/5 space-y-6 md:space-y-8 shadow-2xl">
                <h3 className="text-[10px] md:text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                    <Flag className="h-4 w-4 md:h-5 md:w-5" /> Bilan assiduité
                </h3>
                
                <div className="space-y-4 md:space-y-6">
                    <div className="flex justify-between items-end border-b border-white/5 pb-3 md:pb-4">
                        <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Présences (P+R)</span>
                        <span className="text-xl md:text-2xl font-black text-emerald-500 italic">
                            {attendance.filter(r => r.status === 'P' || r.status === 'R').length}
                        </span>
                    </div>
                    <div className="flex justify-between items-end border-b border-white/5 pb-3 md:pb-4">
                        <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Absences (A+AJ)</span>
                        <span className="text-xl md:text-2xl font-black text-red-500 italic">
                            {attendance.filter(r => r.status === 'A' || r.status === 'AJ').length}
                        </span>
                    </div>
                    <div className="flex justify-between items-end">
                        <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Taux de présence</span>
                        <span className="text-2xl md:text-3xl font-black text-white italic">
                            {attendance.length > 0 ? Math.round((attendance.filter(r => r.status === 'P' || r.status === 'R').length / attendance.length) * 100) : 0}%
                        </span>
                    </div>
                </div>
            </div>

            <div className="bg-[#111C2E] p-6 md:p-10 rounded-[32px] md:rounded-[40px] border border-white/5 shadow-2xl">
                 <h3 className="text-[10px] md:text-sm font-black text-white uppercase tracking-[0.2em] italic flex items-center gap-3 mb-4 md:mb-6">
                    <Users className="h-4 w-4 md:h-5 md:w-5 text-primary" /> Groupe concerné
                </h3>
                <div className="p-4 md:p-6 bg-[#0B1220] rounded-[18px] md:rounded-[24px] border border-white/5 text-center">
                    <span className="text-2xl md:text-4xl font-black italic text-primary tracking-tighter uppercase">{event.category}</span>
                </div>
            </div>
        </div>
      </div>

      <Dialog open={isScoreDialogOpen} onOpenChange={setIsScoreDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl p-0 overflow-hidden sm:rounded-[32px] border-none shadow-2xl bg-[#111C2E]">
            <DialogHeader className="p-6 md:p-10 pb-0 text-left">
                <DialogTitle className="text-white text-lg md:text-xl">Résultat & Statistiques</DialogTitle>
                <DialogDescription className="text-slate-500 text-xs">Enregistrez le score et les buteurs du match.</DialogDescription>
            </DialogHeader>
            <div className="p-6 md:p-10 pt-4">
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
