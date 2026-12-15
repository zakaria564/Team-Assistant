"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc, collection, query, where, getDocs, updateDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Loader2, 
  ArrowLeft, 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  Trophy, 
  Users, 
  CheckCircle2, 
  CheckSquare, 
  Flag, 
  Edit, 
  Archive, 
  RefreshCcw, 
  FileText, 
  MessageSquare,
  AlertTriangle,
  Trash2
} from "lucide-react";
import { format, isPast, addHours } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddScoreForm } from "@/components/events/add-score-form";
import { useAuthState } from "react-firebase-hooks/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, formatAppDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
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

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const ATTENDANCE_STATUSES = [
    { code: 'P', label: 'Présent', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
    { code: 'A', label: 'Absent', color: 'bg-red-500/10 text-red-500 border-red-500/20' },
    { code: 'AJ', label: 'Justifié', color: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
    { code: 'R', label: 'Retard', color: 'bg-orange-500/10 text-orange-500 border-orange-500/20' },
    { code: 'NR', label: 'N/R', color: 'bg-slate-500/10 text-slate-500 border-slate-500/20' }
];

export default function EventDetailPage(props: PageProps) {
  const params = use(props.params);
  const searchParams = use(props.searchParams);
  const eventId = params.id;
  
  const router = useRouter();
  const [user] = useAuthState(auth);
  const { toast } = useToast();
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isScoreDialogOpen, setIsScoreDialogOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  
  const [attendance, setAttendance] = useState<any[]>([]);
  const [playersMap, setPlayersMap] = useState<Record<string, any>>({});
  const [teamLogos, setTeamLogos] = useState<{ [key: string]: string | null }>({});

  const fetchEventData = useCallback(async () => {
    if (!eventId || !user) return;
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, "events", eventId));
      if (!snap.exists() || snap.data().userId !== user.uid) { 
        router.push('/dashboard/events'); 
        return; 
      }
      const data = snap.data();
      if (data.isDeleted) {
          router.push('/dashboard/events/trash');
          return;
      }
      setEvent({ id: snap.id, ...data, date: data.date.toDate() });

      const qAtt = query(
        collection(db, "attendanceRecords"), 
        where("userId", "==", user.uid),
        where("eventId", "==", eventId)
      );
      const attSnap = await getDocs(qAtt);
      const attData = attSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setAttendance(attData);

      if (attData.length > 0) {
          const playerIds = attData.map(r => r.playerId);
          const pMap: Record<string, any> = {};
          const qPlayers = query(
            collection(db, "players"), 
            where("userId", "==", user.uid),
            where("__name__", "in", playerIds.slice(0, 30))
          );
          const pSnap = await getDocs(qPlayers);
          pSnap.docs.forEach(d => pMap[d.id] = d.data());
          setPlayersMap(pMap);
      }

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
    } catch (e) { 
        console.error("Event Fetch Error:", e); 
    }
    finally { setLoading(false); }
  }, [eventId, user, router]);

  useEffect(() => { fetchEventData(); }, [fetchEventData]);

  const handleArchive = async () => {
    if (!eventId || archiving) return;
    setArchiving(true);
    try {
        await updateDoc(doc(db, "events", eventId), {
            status: "Archivé",
            updatedAt: serverTimestamp()
        });
        toast({ title: "Événement archivé", description: "Le dossier est maintenant scellé dans l'historique." });
        fetchEventData();
    } catch (e) {
        console.error(e);
        toast({ variant: "destructive", title: "Erreur d'archivage" });
    } finally {
        setArchiving(false);
    }
  };

  const handleRestore = async () => {
    if (!eventId || archiving) return;
    setArchiving(true);
    try {
        await updateDoc(doc(db, "events", eventId), {
            status: isPast(event.date) ? "Terminé" : "À venir",
            updatedAt: serverTimestamp()
        });
        toast({ title: "Événement restauré", description: "Le dossier est de nouveau actif." });
        fetchEventData();
    } catch (e) {
        console.error(e);
        toast({ variant: "destructive", title: "Erreur de restauration" });
    } finally {
        setArchiving(false);
    }
  };

  const handleSoftDelete = async () => {
      if (!eventId || deleting || !user) return;
      setDeleting(true);
      try {
          await updateDoc(doc(db, "events", eventId), {
              isDeleted: true,
              deletedAt: serverTimestamp(),
              deletedBy: user.uid
          });
          toast({ title: "Événement déplacé dans la corbeille" });
          router.push('/dashboard/events');
      } catch (e) {
          console.error(e);
          toast({ variant: "destructive", title: "Erreur de suppression" });
          setDeleting(false);
      }
  };

  if (loading) return <div className="flex flex-col items-center justify-center py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  if (!event) return null;

  const isMatch = event.type.includes("Match") || event.type.includes("Tournoi");
  const isFinished = event.status === 'Terminé' || event.scoreHome !== undefined;
  const isArchived = event.status === 'Archivé';
  const finishExpectedTime = addHours(event.date, isMatch ? 2 : 1.5);
  const canEnterScore = isMatch && !isFinished && !isArchived && isPast(finishExpectedTime);

  const TeamLogo = ({ name, size = "large" }: { name: string, size?: "small" | "large" }) => {
    const trimmed = name?.trim();
    return (
        <div className={cn(
            "bg-card shadow-xl rounded-xl flex items-center justify-center border border-border overflow-hidden p-1.5 shrink-0",
            size === "large" ? "h-12 w-12 md:h-20 md:w-20" : "h-8 w-8"
        )}>
            {teamLogos[trimmed] ? (<img src={teamLogos[trimmed]!} alt={name} className="h-full w-full object-contain p-1" />) : (<Trophy className={cn("text-slate-700 dark:text-slate-500", size === "large" ? "h-6 w-6 md:h-8 md:w-8" : "h-3 w-3")} />)}
        </div>
    );
  };

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 max-w-6xl auto pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 md:gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted text-foreground shrink-0 shadow-sm">
            <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">
                {isMatch ? `${event.teamHome} vs ${event.teamAway}` : event.type}
            </h1>
            <div className="flex items-center gap-2 mt-1 text-[7px] md:text-[10px] font-black uppercase tracking-widest text-slate-500">
                <div className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span className="truncate">Saison {format(event.date, "yyyy")} • {format(event.date, "EEEE dd MMM", { locale: fr })}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            {!isArchived ? (
                <>
                    <Button variant="outline" className="flex-1 md:flex-none bg-card border-border rounded-xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-foreground" onClick={() => router.push(`/dashboard/events/${event.id}/edit`)}>
                        <Edit className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5 text-primary" /> MODIFIER
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" className="flex-1 md:flex-none bg-secondary/50 rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-slate-500">
                                <Archive className="mr-2 h-3.5 w-3.5" /> ARCHIVER
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="rounded-3xl p-8 bg-card border-none shadow-2xl">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-foreground">Archiver l'événement ?</AlertDialogTitle>
                                <AlertDialogDescription className="text-muted-foreground font-bold">
                                    L'archivage scelle définitivement le dossier dans l'historique. Toute modification ultérieure nécessitera une restauration.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="mt-8 gap-3">
                                <AlertDialogCancel className="bg-muted border-none rounded-xl font-bold h-12 uppercase text-[10px]">Annuler</AlertDialogCancel>
                                <AlertDialogAction onClick={handleArchive} disabled={archiving} className="bg-primary text-black hover:bg-[#A7E635] rounded-xl font-black h-12 uppercase text-[10px]">
                                    {archiving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmer l'Archivage"}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" className="flex-1 md:flex-none bg-red-500/10 rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-red-500">
                                <Trash2 className="mr-2 h-3.5 w-3.5" /> SUPPRIMER
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="rounded-3xl p-8 bg-card border-none shadow-2xl">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-red-600">Déplacer vers la corbeille ?</AlertDialogTitle>
                                <AlertDialogDescription className="text-muted-foreground font-bold">
                                    L'événement ne sera plus visible dans le calendrier ni dans l'historique actif. Vous pourrez le restaurer depuis la corbeille.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="mt-8 gap-3">
                                <AlertDialogCancel className="bg-muted border-none rounded-xl font-bold h-12 uppercase text-[10px]">Annuler</AlertDialogCancel>
                                <AlertDialogAction onClick={handleSoftDelete} disabled={deleting} className="bg-red-600 text-white hover:bg-red-700 rounded-xl font-black h-12 uppercase text-[10px]">
                                    {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Supprimer"}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </>
            ) : (
                <Button onClick={handleRestore} disabled={archiving} className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl md:rounded-2xl h-10 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px]">
                    {archiving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="mr-2 h-4 w-4" />} RESTAURER
                </Button>
            )}
            
            {canEnterScore && (
                <Button onClick={() => setIsScoreDialogOpen(true)} className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px]">
                    <Trophy className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5" /> SCORE
                </Button>
            )}
        </div>
      </div>

      {isArchived && (
          <div className="flex items-center gap-3 p-4 bg-slate-900 border-2 border-slate-700 rounded-2xl md:rounded-[32px] animate-pulse">
              <Archive className="h-6 w-6 text-slate-400 shrink-0" />
              <p className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest leading-none">
                  Ce dossier est actuellement ARCHIVÉ et ne peut être modifié.
              </p>
          </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10">
        <div className="lg:col-span-8 space-y-6 md:space-y-10">
            <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden">
                <CardHeader className="p-6 md:p-10 pb-4 md:pb-6 border-b border-border">
                    <div className="flex justify-between items-center mb-6 md:mb-10">
                        <Badge className="bg-primary text-[#0B1220] border-none font-black text-[7px] md:text-[10px] px-3 md:px-6 h-6 md:h-8 uppercase tracking-widest italic">{event.type}</Badge>
                        <Badge variant="outline" className={cn("font-black text-[7px] md:text-[10px] px-3 md:px-6 h-6 md:h-8 uppercase tracking-widest", isFinished ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-primary/5 text-primary border-primary/20")}>
                            {isFinished ? "TERMINÉ" : event.status}
                        </Badge>
                    </div>

                    {isMatch ? (
                        <div className="flex flex-col sm:flex-row items-center justify-around py-4 gap-6">
                            <div className="flex flex-row sm:flex-col items-center gap-4 text-center min-w-0 flex-1">
                                <TeamLogo name={event.teamHome} />
                                <span className="text-sm md:text-xl font-black text-foreground uppercase italic tracking-tighter truncate w-full">{event.teamHome}</span>
                            </div>
                            <div className="flex flex-col items-center gap-1 md:gap-2 shrink-0">
                                {isFinished ? (
                                    <div className="text-3xl md:text-6xl font-black italic tracking-tighter text-foreground bg-background px-6 md:px-8 py-2 md:py-4 rounded-xl md:rounded-[32px] shadow-2xl border border-border">
                                        {event.scoreHome} - {event.scoreAway}
                                    </div>
                                ) : (
                                    <span className="text-2xl md:text-5xl font-black italic text-slate-800 dark:text-slate-600">VS</span>
                                )}
                            </div>
                            <div className="flex flex-row-reverse sm:flex-col items-center gap-4 text-center min-w-0 flex-1">
                                <TeamLogo name={event.teamAway} />
                                <span className="text-sm md:text-xl font-black text-foreground uppercase italic tracking-tighter truncate w-full">{event.teamAway}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-6">
                            <h2 className="text-2xl md:text-4xl font-black text-foreground uppercase italic tracking-tighter">{event.type}</h2>
                            <p className="text-slate-500 font-bold uppercase tracking-widest text-[9px] md:text-[10px] mt-2">{event.category}</p>
                        </div>
                    )}
                </CardHeader>
                <CardContent className="p-6 md:p-10 grid grid-cols-1 sm:grid-cols-3 gap-6 md:gap-8">
                    <div className="flex items-center gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-muted/30 flex items-center justify-center text-primary shrink-0"><CalendarIcon className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div><p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase">Date</p><p className="text-foreground font-bold text-xs md:text-sm">{format(event.date, "dd MMM yyyy", { locale: fr })}</p></div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-muted/30 flex items-center justify-center text-primary shrink-0"><Clock className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div><p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase">Coup d'envoi</p><p className="text-foreground font-bold text-xs md:text-sm">{format(event.date, "HH:mm")}</p></div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-muted/30 flex items-center justify-center text-primary shrink-0"><MapPin className="h-5 w-5 md:h-6 md:w-6" /></div>
                        <div className="min-w-0"><p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase">Lieu</p><p className="text-foreground font-bold text-xs md:text-sm truncate">{event.location || "Non spécifié"}</p></div>
                    </div>
                </CardContent>
            </Card>

            {(event.description || event.notes) && (
                <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden">
                    <CardHeader className="p-6 md:p-10 border-b border-border">
                        <CardTitle className="text-lg md:text-xl font-black uppercase italic tracking-tighter text-foreground flex items-center gap-3">
                            <MessageSquare className="h-6 w-6 text-primary" /> Compte rendu & Notes
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6 md:p-10">
                        <div className="prose dark:prose-invert max-w-none text-muted-foreground font-bold text-sm md:text-base whitespace-pre-line leading-relaxed">
                            {event.description || event.notes || "Aucun compte rendu saisi."}
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="bg-card rounded-3xl md:rounded-[48px] border border-border shadow-2xl overflow-hidden">
                <div className="p-6 md:p-10 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <CheckSquare className="h-6 w-6 md:h-8 md:w-8 text-primary shrink-0" />
                        <div><h3 className="text-lg md:text-2xl font-black text-foreground uppercase italic tracking-tighter">Présences</h3><p className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Registre certifié</p></div>
                    </div>
                    <Badge className="bg-primary/10 text-primary border-none font-black text-[8px] md:text-[10px] px-4 md:px-6 h-6 md:h-8 w-fit">{attendance.length} Inscrits</Badge>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[450px]">
                        <thead><tr className="bg-muted/50 text-slate-500 h-12 md:h-14"><th className="pl-6 md:pl-10 font-black uppercase text-[8px] md:text-[10px] tracking-widest">Joueur</th><th className="font-black uppercase text-[8px] md:text-[10px] tracking-widest text-center">Licence</th><th className="pr-6 md:pr-10 font-black uppercase text-[8px] md:text-[10px] tracking-widest text-right">Statut</th></tr></thead>
                        <tbody className="divide-y divide-border">
                            {attendance.length > 0 ? attendance.map((record) => {
                                const player = playersMap[record.playerId];
                                const status = ATTENDANCE_STATUSES.find(s => s.code === record.status);
                                return (
                                    <tr key={record.id} className="h-16 md:h-20 hover:bg-muted/30 transition-colors">
                                        <td className="pl-6 md:pl-10">
                                            <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                                <Avatar className="h-8 w-8 md:h-10 md:w-10 border-2 border-border shrink-0"><AvatarImage src={player?.photoUrl} className="object-cover" /><AvatarFallback className="bg-primary/20 text-primary font-black italic text-[8px] md:text-xs">{player?.name?.charAt(0) || "?"}</AvatarFallback></Avatar>
                                                <span className="text-[10px] md:text-xs font-black text-foreground uppercase italic truncate max-w-[150px]">{player?.firstName} {player?.name}</span>
                                            </div>
                                        </td>
                                        <td className="text-center font-bold text-slate-500 text-[8px] md:text-[10px] uppercase">{player?.licenseNumber || "---"}</td>
                                        <td className="pr-6 md:pr-10 text-right"><Badge className={cn("text-[7px] md:text-[9px] font-black uppercase px-2 md:px-4 h-5 md:h-6 border", status?.color)}>{status?.label || record.status}</Badge></td>
                                    </tr>
                                );
                            }) : (<tr><td colSpan={3} className="h-32 text-center text-slate-500 font-bold italic text-xs">Aucune donnée.</td></tr>)}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
            <div className="bg-card p-6 md:p-10 rounded-3xl md:rounded-[40px] border border-border space-y-6 md:space-y-8 shadow-2xl">
                <h3 className="text-[10px] md:sm font-black text-primary uppercase tracking-widest italic flex items-center gap-3"><Flag className="h-4 w-4 md:h-5 md:w-5" /> Bilan Technique</h3>
                <div className="space-y-4 md:space-y-6">
                    <div className="flex justify-between items-end border-b border-border pb-3 md:pb-4"><span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Présents</span><span className="text-lg md:text-2xl font-black text-emerald-500 italic">{attendance.filter(r => r.status === 'P' || r.status === 'R').length}</span></div>
                    <div className="flex justify-between items-end border-b border-border pb-3 md:pb-4"><span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Absents</span><span className="text-lg md:text-2xl font-black text-red-500 italic">{attendance.filter(r => r.status === 'A' || r.status === 'AJ').length}</span></div>
                    <div className="flex justify-between items-end"><span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase">Assiduité</span><span className="text-2xl md:text-3xl font-black text-foreground italic">{attendance.length > 0 ? Math.round((attendance.filter(r => r.status === 'P' || r.status === 'R').length / attendance.length) * 100) : 0}%</span></div>
                </div>
            </div>
            <div className="bg-card p-6 md:p-10 rounded-3xl md:rounded-[40px] border border-border shadow-2xl">
                <h3 className="text-[10px] md:sm font-black text-foreground uppercase tracking-widest italic flex items-center gap-3 mb-4 md:mb-6"><Users className="h-4 w-4 md:h-5 md:w-5 text-primary" /> Groupe</h3>
                <div className="p-4 md:p-6 bg-background rounded-2xl md:rounded-[24px] border border-border text-center"><span className="text-xl md:text-3xl font-black italic text-primary tracking-tight uppercase">{event.category}</span></div>
            </div>
            
            <div className="bg-card p-6 md:p-10 rounded-3xl md:rounded-[40px] border border-border shadow-2xl space-y-4">
                <h3 className="text-[10px] md:sm font-black text-slate-500 uppercase tracking-widest italic flex items-center gap-3"><FileText className="h-4 w-4" /> Métadonnées</h3>
                <div className="space-y-3">
                    <div className="flex justify-between items-center text-[8px] md:text-[10px] font-bold">
                        <span className="text-slate-400 uppercase">Créé le</span>
                        <span className="text-foreground">{event.createdAt ? formatAppDate(event.createdAt) : "---"}</span>
                    </div>
                    <div className="flex justify-between items-center text-[8px] md:text-[10px] font-bold">
                        <span className="text-slate-400 uppercase">Modifié le</span>
                        <span className="text-foreground">{event.updatedAt ? formatAppDate(event.updatedAt) : "---"}</span>
                    </div>
                </div>
            </div>
        </div>
      </div>

      <Dialog open={isScoreDialogOpen} onOpenChange={setIsScoreDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl p-0 overflow-hidden sm:rounded-[32px] border-none shadow-2xl bg-card">
            <DialogHeader className="p-6 md:p-10 pb-0 text-left"><DialogTitle className="text-foreground text-lg md:text-xl">Résultat & Stats</DialogTitle><DialogDescription className="text-slate-500 text-xs">Saisie sécurisée des données de match.</DialogDescription></DialogHeader>
            <div className="p-6 md:p-10 pt-4">{event && <AddScoreForm event={event} onFinished={() => { setIsScoreDialogOpen(false); fetchEventData(); }} />}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}