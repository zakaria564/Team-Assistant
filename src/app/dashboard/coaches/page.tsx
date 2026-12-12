"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Loader2, Search, MoreHorizontal, Trash2, Pencil, FileText, FileDown, Fingerprint, ClipboardList, AlertTriangle, RefreshCcw } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { collection, query, doc, updateDoc, where, deleteDoc, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { 
  DropdownMenu, 
  DropdownMenuTrigger, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter
} from "@/components/ui/alert-dialog";
import { useAuthState } from "react-firebase-hooks/auth";


const coachStatuses = ["Actif", "Inactif"] as const;
type CoachStatus = typeof coachStatuses[number];

interface Coach {
  id: string;
  name: string;
  category: string;
  status: CoachStatus;
  phone?: string;
  email: string;
  photoUrl?: string;
  specialty?: string;
  professionalId?: string;
}

const getStatusBadgeClass = (status?: CoachStatus) => {
    switch (status) {
        case 'Actif': return 'bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20';
        case 'Inactif': return 'bg-slate-500/10 text-slate-400 border-slate-500/20 hover:bg-slate-500/20';
        default: return '';
    }
}

const toTitleCase = (str: string) => {
  if (!str) return '';
  return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

export default function CoachesPage() {
  const [user, loadingUser] = useAuthState(auth);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [searchCategory, setSearchCategory] = useState("name");
  const [coachToDelete, setCoachToDelete] = useState<Coach | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchCoaches = useCallback(() => {
    if (!user || !mounted) return;
    setLoading(true);
    setError(null);
    
    const q = query(collection(db, "coaches"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      const coachesData = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Coach));
      setCoaches(coachesData);
      setLoading(false);
      setError(null);
    }, (err) => {
      console.error("Firestore Error (Coaches):", err);
      setLoading(false);
      if (err.code === 'failed-precondition') {
          setError("INDEX_REQUIRED");
      } else {
          setError("Erreur de synchronisation.");
      }
    });

    return unsubscribe;
  }, [user, mounted]);

  useEffect(() => {
    const unsub = fetchCoaches();
    return () => { if (unsub) unsub(); };
  }, [fetchCoaches]);

  const filteredCoaches = useMemo(() => {
    if (!searchTerm) return coaches;
    const lowercasedSearchTerm = searchTerm.toLowerCase();

    return coaches.filter(coach => {
        let valueToSearch: string | undefined;
        switch(searchCategory) {
            case 'name': valueToSearch = coach.name; break;
            case 'category': valueToSearch = coach.category; break;
            case 'status': valueToSearch = coach.status; break;
            case 'specialty': valueToSearch = coach.specialty; break;
            case 'professionalId': valueToSearch = coach.professionalId; break;
            default: valueToSearch = coach.name;
        }
        return (valueToSearch || '').toLowerCase().includes(lowercasedSearchTerm);
    });
  }, [coaches, searchTerm, searchCategory]);
  
  const handleUpdateStatus = async (coachId: string, newStatus: CoachStatus) => {
    try {
        await updateDoc(doc(db, "coaches", coachId), { status: newStatus });
        toast({ title: "Statut mis à jour" });
    } catch (error) {
        toast({ variant: "destructive", title: "Erreur" });
    }
  };

  const confirmDeleteCoach = async () => {
    if (!coachToDelete) return;
    try {
      await deleteDoc(doc(db, "coaches", coachToDelete.id));
      toast({ title: "Entraîneur supprimé" });
    } catch (error) {
       toast({ variant: "destructive", title: "Erreur" });
    } finally {
        setCoachToDelete(null);
    }
  };

  if (!mounted || loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center min-h-[500px]">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
        <p className="mt-6 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 animate-pulse">Chargement du staff...</p>
    </div>
  );

  if (error === "INDEX_REQUIRED") return (
      <div className="flex flex-col items-center justify-center min-h-[500px] gap-6 text-center bg-card rounded-[40px] border-2 border-red-500/20 p-8">
          <AlertTriangle className="h-16 w-16 text-orange-400" />
          <div className="space-y-2">
              <h2 className="text-2xl font-black uppercase italic tracking-tight text-foreground pr-2">Indexation Firestore Nécessaire</h2>
              <p className="text-slate-500 font-bold max-w-md">Firebase doit construire un index pour trier ces données. Cliquez sur le lien dans votre console.</p>
          </div>
          <Button onClick={() => fetchCoaches()} className="bg-primary text-primary-foreground font-black uppercase tracking-widest gap-3 h-14 px-10 rounded-2xl shadow-xl">
              <RefreshCcw className="h-5 w-5" /> Réessayer
          </Button>
      </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-2">
            <h1 className="text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Staff Technique</h1>
            <div className="text-muted-foreground font-bold text-sm flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-primary" />
                <span>Gestion administrative et technique des cadres du club.</span>
            </div>
          </div>
          <Button asChild className="rounded-2xl font-black uppercase tracking-widest text-[10px] h-14 px-10 shadow-2xl shadow-primary/20 hover:scale-[1.02] transition-all bg-primary text-primary-foreground">
            <Link href="/dashboard/coaches/add">
              <PlusCircle className="mr-3 h-5 w-5" /> Nouveau Membre
            </Link>
          </Button>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="relative flex-1 w-full">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                  <Input 
                      placeholder="Rechercher par nom, spécialité, ID..."
                      className="pl-12 h-14 bg-card border-border rounded-2xl focus-visible:ring-primary font-bold text-foreground shadow-xl"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                  />
              </div>
              <Select value={searchCategory} onValueChange={setSearchCategory}>
                  <SelectTrigger className="w-full md:w-[200px] h-14 rounded-2xl border-border bg-card font-bold text-foreground shadow-xl">
                      <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border text-foreground">
                      <SelectItem value="name">Nom</SelectItem>
                      <SelectItem value="professionalId">ID Unique</SelectItem>
                      <SelectItem value="specialty">Spécialité</SelectItem>
                      <SelectItem value="category">Catégorie</SelectItem>
                      <SelectItem value="status">Statut</SelectItem>
                  </SelectContent>
              </Select>
          </div>

        <div className="bg-card rounded-[40px] overflow-hidden shadow-2xl border border-border">
            <div className="overflow-x-auto">
                <Table className="border-none">
                  <TableHeader className="bg-muted/50 text-muted-foreground">
                    <TableRow className="hover:bg-muted/50 border-none h-16">
                      <TableHead className="font-black uppercase text-[10px] tracking-[0.3em] pl-10">Entraîneur</TableHead>
                      <TableHead className="hidden lg:table-cell font-black uppercase text-[10px] tracking-[0.3em]">ID Unique</TableHead>
                      <TableHead className="hidden md:table-cell font-black uppercase text-[10px] tracking-[0.3em]">Spécialité</TableHead>
                      <TableHead className="hidden sm:table-cell font-black uppercase text-[10px] tracking-[0.3em]">Statut</TableHead>
                      <TableHead className="text-right pr-10 font-black uppercase text-[10px] tracking-[0.3em]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-border">
                    {filteredCoaches.length > 0 ? (
                      filteredCoaches.map((coach) => (
                        <TableRow key={coach.id} className="group transition-colors hover:bg-muted/30 h-24 border-none">
                           <TableCell className="pl-10">
                                <div className="flex items-center gap-6">
                                    <Avatar className="h-16 w-16 border-4 border-background shadow-xl ring-2 ring-border">
                                      <AvatarImage src={coach.photoUrl} className="object-cover" />
                                      <AvatarFallback className="bg-primary/20 text-primary font-black text-xl italic">{coach.name?.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col min-w-0">
                                        <span className="font-black text-foreground truncate uppercase tracking-tight italic text-lg leading-none mb-1 pr-2">{toTitleCase(coach.name)}</span>
                                        <span className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] lg:hidden">{coach.professionalId || "N/A"}</span>
                                    </div>
                                </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell font-mono text-xs font-bold text-slate-400">
                              <div className="flex items-center gap-2">
                                  <Fingerprint className="h-3.5 w-3.5 text-primary" />
                                  {coach.professionalId || "N/A"}
                              </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                              <Badge variant="outline" className="font-black uppercase text-[10px] border-primary/20 text-primary bg-primary/5 px-4 py-1.5 rounded-full tracking-widest">
                                {coach.specialty}
                              </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                             <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                 <Button variant="outline" className={cn("text-[10px] font-black uppercase px-4 py-1.5 h-auto border-2 rounded-full shadow-sm", getStatusBadgeClass(coach.status))}>
                                    {coach.status || "N/A"}
                                 </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="rounded-2xl shadow-2xl border-border bg-card p-2 w-48">
                                  <DropdownMenuLabel className="text-[10px] uppercase font-black text-slate-500 px-3 py-2">Changer le statut</DropdownMenuLabel>
                                  <DropdownMenuRadioGroup 
                                      value={coach.status} 
                                      onValueChange={(newStatus) => handleUpdateStatus(coach.id, newStatus as CoachStatus)}
                                  >
                                      {coachStatuses.map(status => (
                                          <DropdownMenuRadioItem key={status} value={status} className="font-bold text-xs uppercase cursor-pointer rounded-xl h-10">
                                              {status}
                                          </DropdownMenuRadioItem>
                                      ))}
                                  </DropdownMenuRadioGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                          <TableCell className="text-right pr-10">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted transition-all">
                                    <MoreHorizontal className="h-6 w-6 text-slate-500" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56 p-3 rounded-3xl border-border shadow-2xl bg-card">
                                  <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 px-3">Options Membre</DropdownMenuLabel>
                                  <Link href={`/dashboard/coaches/${coach.id}`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-2xl h-12 gap-4 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground">
                                        <FileText className="h-5 w-5 text-primary group-focus:text-inherit" />
                                        Consulter Profil
                                    </DropdownMenuItem>
                                  </Link>
                                  <Link href={`/dashboard/coaches/${coach.id}/edit`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-2xl h-12 gap-4 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground">
                                        <Pencil className="h-5 w-5 text-primary group-focus:text-inherit" />
                                        Modifier
                                    </DropdownMenuItem>
                                  </Link>
                                   <Link href={`/dashboard/coaches/${coach.id}/details`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-2xl h-12 gap-4 font-bold text-xs text-foreground focus:bg-primary focus:text-primary-foreground">
                                        <FileDown className="h-5 w-5 text-primary group-focus:text-inherit" />
                                        Exporter Fiche
                                    </DropdownMenuItem>
                                  </Link>
                                  <DropdownMenuSeparator className="bg-border my-2" />
                                  <DropdownMenuItem
                                    className="text-red-500 focus:bg-red-500/10 focus:text-red-500 cursor-pointer rounded-2xl h-12 gap-4 font-black text-xs"
                                    onClick={() => setCoachToDelete(coach)}
                                  >
                                    <Trash2 className="h-5 w-5" />
                                    Désinscrire
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                          <TableCell colSpan={5} className="py-32 text-center text-slate-500 italic text-sm border-none">
                            <div className="flex flex-col items-center gap-6 opacity-20">
                                <ClipboardList className="h-20 w-20 text-foreground" />
                                <p className="text-xl font-black uppercase italic tracking-tight text-foreground pr-2">{searchTerm ? "Aucun membre correspondant." : "Aucun entraîneur trouvé."}</p>
                            </div>
                          </TableCell>
                        </TableRow>
                    )}
                  </TableBody>
                </Table>
            </div>
        </div>

       <AlertDialog open={!!coachToDelete} onOpenChange={(isOpen) => !isOpen && setCoachToDelete(null)}>
        <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10 bg-card">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-3xl font-black uppercase tracking-tight italic text-red-600 pr-2">Confirmation Critique</AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground font-bold text-base mt-4">
                  Cette action est irréversible. Toutes les données de <span className="text-foreground font-black">{toTitleCase(coachToDelete?.name || '')}</span> seront définitivement supprimées de la base.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-10 gap-4">
                <AlertDialogCancel onClick={() => setCoachToDelete(null)} className="h-14 rounded-2xl px-6 md:px-8 font-black uppercase tracking-widest text-[10px] bg-secondary text-foreground border-none hover:bg-muted">Annuler</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={confirmDeleteCoach}
                    className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-6 md:px-10 font-black uppercase tracking-widest text-[10px] border-none shadow-xl shadow-red-500/20"
                >
                    Désactiver l'accès
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}