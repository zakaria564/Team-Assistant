"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Trash2, 
  Search, 
  Loader2, 
  RefreshCcw, 
  Trash,
  ArrowLeft,
  Calendar,
  AlertTriangle,
  Clock,
  MapPin,
  ChevronRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, compareDesc } from "date-fns";
import { fr } from "date-fns/locale";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function EventsTrashPage() {
  const [user] = useAuthState(auth);
  const router = useRouter();
  const { toast } = useToast();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [eventToRestore, setEventToRestore] = useState<any>(null);
  const [eventToDeletePerm, setEventToDeletePerm] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "events"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs
        .map(d => ({ 
          id: d.id, 
          ...d.data(), 
          date: d.data().date?.toDate() || new Date(),
          deletedAt: d.data().deletedAt?.toDate() || null
        }))
        .filter(e => e.isDeleted === true);

      data.sort((a, b) => compareDesc(a.deletedAt || a.date, b.deletedAt || b.date));

      setEvents(data);
      setLoading(false);
    }, (error) => {
      console.error("Trash Fetch Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredEvents = useMemo(() => {
    return events.filter(e => 
      e.type.toLowerCase().includes(searchTerm.toLowerCase()) || 
      e.teamHome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.teamAway?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.category.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [events, searchTerm]);

  const handleRestore = async () => {
      if (!eventToRestore || !user) return;
      setActionLoading(true);
      try {
          await updateDoc(doc(db, "events", eventToRestore.id), {
              isDeleted: false,
              restoredAt: serverTimestamp(),
              updatedAt: serverTimestamp()
          });
          toast({ title: "Événement restauré avec succès" });
      } catch (e) {
          console.error(e);
          toast({ variant: "destructive", title: "Erreur lors de la restauration" });
      } finally {
          setActionLoading(false);
          setEventToRestore(null);
      }
  };

  const handlePermanentDelete = async () => {
      if (!eventToDeletePerm || !user) return;
      setActionLoading(true);
      try {
          await deleteDoc(doc(db, "events", eventToDeletePerm.id));
          toast({ title: "Événement supprimé définitivement" });
      } catch (e) {
          console.error(e);
          toast({ variant: "destructive", title: "Erreur lors de la suppression définitive" });
      } finally {
          setActionLoading(false);
          setEventToDeletePerm(null);
      }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Accès à la corbeille...</p>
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
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Corbeille Événements</h1>
            <p className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1 md:mt-2 flex items-center gap-2">
                <Trash2 className="h-2.5 w-2.5" /> Zone de récupération sécurisée
            </p>
          </div>
        </div>
      </div>

      <Card className="bg-card border-border shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative w-full md:max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input 
                        placeholder="Rechercher dans la corbeille..." 
                        className="pl-9 h-11 bg-background border-border text-xs font-bold"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Badge variant="outline" className="w-fit h-7 px-4 font-black uppercase text-[8px] tracking-widest border-red-500/20 text-red-500">
                    {events.length} ÉLÉMENTS SUPPRIMÉS
                </Badge>
            </div>

            <div className="space-y-3">
                {filteredEvents.length > 0 ? filteredEvents.map((e) => (
                    <div key={e.id} className="p-4 md:p-6 bg-muted/20 border border-border rounded-2xl md:rounded-3xl hover:bg-muted/30 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 md:gap-6 min-w-0">
                            <div className="h-12 w-12 md:h-14 md:w-14 rounded-xl bg-card border border-border flex flex-col items-center justify-center shrink-0 opacity-60">
                                <span className="text-[10px] font-black uppercase text-slate-500 leading-none">{format(e.date, "MMM", { locale: fr })}</span>
                                <span className="text-xl font-black italic text-slate-500 leading-none">{format(e.date, "dd")}</span>
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="outline" className="text-[7px] font-black uppercase tracking-widest h-4 px-1.5 opacity-50">{e.type}</Badge>
                                    <span className="text-[7px] font-black uppercase text-slate-400">{e.category}</span>
                                </div>
                                <h4 className="font-black text-slate-500 uppercase italic tracking-tight truncate pr-2">
                                    {e.type.includes('Match') ? `${e.teamHome} vs ${e.teamAway}` : e.type}
                                </h4>
                                <p className="text-[7px] font-black uppercase tracking-widest text-red-400 mt-1">
                                    Supprimé le {e.deletedAt ? format(e.deletedAt, "dd/MM/yyyy HH:mm") : '---'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 justify-end shrink-0 pt-3 lg:pt-0 border-t lg:border-none border-border/50">
                            <Button 
                                onClick={() => setEventToRestore(e)}
                                variant="outline" 
                                className="h-9 px-4 rounded-xl border-emerald-500/20 text-emerald-500 hover:bg-emerald-500/10 font-black uppercase text-[8px] tracking-widest gap-2"
                            >
                                <RefreshCcw className="h-3 w-3" /> Restaurer
                            </Button>
                            <Button 
                                onClick={() => setEventToDeletePerm(e)}
                                variant="ghost" 
                                className="h-9 px-4 rounded-xl bg-red-500/5 text-red-500 hover:bg-red-500/10 font-black uppercase text-[8px] tracking-widest gap-2"
                            >
                                <Trash className="h-3 w-3" /> Définitif
                            </Button>
                        </div>
                    </div>
                )) : (
                    <div className="py-20 text-center opacity-20">
                        <Trash2 className="h-12 w-12 mx-auto mb-4" />
                        <p className="text-xl font-black uppercase tracking-tight italic">La corbeille est vide</p>
                    </div>
                )}
            </div>
        </div>
      </Card>

      {/* RESTORE DIALOG */}
      <AlertDialog open={!!eventToRestore} onOpenChange={(o) => !o && setEventToRestore(null)}>
        <AlertDialogContent className="rounded-3xl p-8 bg-card border-none shadow-2xl">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-2xl font-black uppercase italic text-emerald-600">Restaurer l'événement ?</AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground font-bold">
                    L'événement sera de nouveau visible dans le calendrier et l'historique actif.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 gap-3">
                <AlertDialogCancel className="bg-muted border-none rounded-xl font-bold h-12 uppercase text-[10px]">Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handleRestore} disabled={actionLoading} className="bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl font-black h-12 uppercase text-[10px]">
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmer"}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* PERMANENT DELETE DIALOG */}
      <AlertDialog open={!!eventToDeletePerm} onOpenChange={(o) => !o && setEventToDeletePerm(null)}>
        <AlertDialogContent className="rounded-3xl p-8 bg-card border-none shadow-2xl">
            <AlertDialogHeader>
                <div className="flex items-center gap-3 text-red-600 mb-2">
                    <AlertTriangle className="h-8 w-8" />
                    <AlertDialogTitle className="text-2xl font-black uppercase italic">Suppression Définitive</AlertDialogTitle>
                </div>
                <AlertDialogDescription className="text-muted-foreground font-bold leading-relaxed">
                    Attention : cette action est **irréversible**. <br/><br/>
                    Toutes les données de l'événement et les records associés seront définitivement effacés de la base de données.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 gap-3">
                <AlertDialogCancel className="bg-muted border-none rounded-xl font-bold h-12 uppercase text-[10px]">Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handlePermanentDelete} disabled={actionLoading} className="bg-red-600 text-white hover:bg-red-700 rounded-xl font-black h-12 uppercase text-[10px]">
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tout effacer"}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
