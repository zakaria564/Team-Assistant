
"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Loader2, Search, MoreHorizontal, Trash2, Pencil, FileText, FileDown, Fingerprint, ClipboardList, Filter } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { collection, getDocs, query, doc, updateDoc, where, deleteDoc, onSnapshot } from "firebase/firestore";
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
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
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
        case 'Actif': return 'bg-green-100 text-green-800 border-green-300 hover:bg-green-200';
        case 'Inactif': return 'bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200';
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
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [searchCategory, setSearchCategory] = useState("name");
  const [coachToDelete, setCoachToDelete] = useState<Coach | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!user || !mounted) {
      if (!loadingUser && mounted) setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, "coaches"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const coachesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Coach));
      setCoaches(coachesData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching coaches: ", error);
      toast({
        variant: "destructive",
        title: "Erreur de chargement",
        description: "Impossible de charger les entraîneurs.",
      });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, loadingUser, mounted, toast]);

  const filteredCoaches = useMemo(() => {
    if (!searchTerm) return coaches;
    const lowercasedSearchTerm = searchTerm.toLowerCase();

    return coaches.filter(coach => {
        let valueToSearch: string | undefined;
        switch(searchCategory) {
            case 'name':
                valueToSearch = coach.name;
                break;
            case 'category':
                valueToSearch = coach.category;
                break;
            case 'status':
                valueToSearch = coach.status;
                break;
            case 'specialty':
                valueToSearch = coach.specialty;
                break;
            case 'professionalId':
                valueToSearch = coach.professionalId;
                break;
            default:
                valueToSearch = coach.name;
        }
        return (valueToSearch || '').toLowerCase().includes(lowercasedSearchTerm);
    });
  }, [coaches, searchTerm, searchCategory]);
  
  const handleUpdateStatus = async (coachId: string, newStatus: CoachStatus) => {
    try {
        const coachDocRef = doc(db, "coaches", coachId);
        await updateDoc(coachDocRef, { status: newStatus });
        
        setCoaches(prevCoaches => 
            prevCoaches.map(c => c.id === coachId ? { ...c, status: newStatus } : c)
        );

        toast({
            title: "Statut mis à jour",
            description: `Le statut de l'entraîneur a été changé en "${newStatus}".`
        });
    } catch (error) {
        toast({
            variant: "destructive",
            title: "Erreur",
            description: "Impossible de mettre à jour le statut."
        });
        console.error("Error updating status: ", error);
    }
  };

  const confirmDeleteCoach = async () => {
    if (!coachToDelete) return;
    try {
      await deleteDoc(doc(db, "coaches", coachIdToDelete.id));
      setCoaches(coaches.filter(p => p.id !== coachToDelete.id));
      toast({
        title: "Entraîneur supprimé",
        description: `${toTitleCase(coachToDelete.name)} a été supprimé de la liste.`,
      });
    } catch (error) {
       toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible de supprimer l'entraîneur.",
      });
      console.error("Error deleting coach: ", error);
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

  return (
    <div className="space-y-10 animate-in fade-in duration-700 bg-slate-100 -m-4 p-4 md:-m-8 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2">
            <h1 className="text-4xl font-black uppercase tracking-tighter italic leading-none text-slate-900">Staff Technique</h1>
            <div className="text-slate-600 font-bold text-sm flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-primary" /> Gestion des entraîneurs et cadres techniques.
            </div>
          </div>
          <Button asChild className="rounded-2xl font-black uppercase tracking-widest text-[10px] h-12 px-10 shadow-2xl shadow-primary/30 hover:scale-[1.02] transition-all">
            <Link href="/dashboard/coaches/add">
              <PlusCircle className="mr-3 h-5 w-5" />
              Nouveau Membre
            </Link>
          </Button>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="relative flex-1 w-full">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <Input 
                      placeholder="Rechercher par nom, spécialité, ID..."
                      className="pl-12 h-14 bg-white shadow-xl border-2 border-slate-300 rounded-2xl focus-visible:ring-primary font-bold text-slate-900"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                  />
              </div>
              <Select value={searchCategory} onValueChange={setSearchCategory}>
                  <SelectTrigger className="w-full md:w-[200px] h-14 rounded-2xl border-2 border-slate-300 bg-white font-bold text-slate-900">
                      <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="name">Nom</SelectItem>
                      <SelectItem value="professionalId">ID Unique</SelectItem>
                      <SelectItem value="specialty">Spécialité</SelectItem>
                      <SelectItem value="category">Catégorie</SelectItem>
                      <SelectItem value="status">Statut</SelectItem>
                  </SelectContent>
              </Select>
          </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-[#111C2E] text-white">
                    <TableRow className="hover:bg-[#111C2E] border-none">
                      <TableHead className="font-black uppercase text-[10px] tracking-widest pl-6 text-slate-300">Entraîneur</TableHead>
                      <TableHead className="hidden lg:table-cell font-black uppercase text-[10px] tracking-widest text-slate-300">ID Unique</TableHead>
                      <TableHead className="hidden md:table-cell font-black uppercase text-[10px] tracking-widest text-slate-300">Spécialité</TableHead>
                      <TableHead className="hidden sm:table-cell font-black uppercase text-[10px] tracking-widest text-slate-300">Statut</TableHead>
                      <TableHead className="text-right pr-6 font-black uppercase text-[10px] tracking-widest text-slate-300">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCoaches.length > 0 ? (
                      filteredCoaches.map((coach) => (
                        <TableRow key={coach.id} className="group transition-colors hover:bg-slate-50 h-20 border-b-2 border-slate-100 last:border-0">
                           <TableCell className="pl-6">
                                <div className="flex items-center gap-4">
                                    <Avatar className="h-12 w-12 border-2 border-slate-200 shadow-md ring-2 ring-white">
                                      <AvatarImage src={coach.photoUrl} className="object-cover" />
                                      <AvatarFallback className="bg-primary/20 text-primary font-black text-sm">{coach.name?.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col">
                                        <span className="font-black text-sm text-slate-900 truncate uppercase tracking-tight">{toTitleCase(coach.name)}</span>
                                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest lg:hidden">{coach.professionalId || "N/A"}</span>
                                    </div>
                                </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell font-mono text-xs font-bold text-slate-600">
                              <div className="flex items-center gap-2">
                                  <Fingerprint className="h-3.5 w-3.5 text-slate-400" />
                                  {coach.professionalId || "N/A"}
                              </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                              <Badge variant="outline" className="font-black uppercase text-[10px] border-primary/30 text-primary bg-primary/5 shadow-sm">
                                {coach.specialty}
                              </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                             <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                 <Button variant="outline" className={cn("text-xs font-black uppercase px-3 py-1 h-auto border-2 rounded-full", getStatusBadgeClass(coach.status))}>
                                    {coach.status || "N/A"}
                                 </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="rounded-xl shadow-2xl border-none">
                                  <DropdownMenuLabel className="text-[10px] uppercase font-black text-slate-400">Changer le statut</DropdownMenuLabel>
                                  <DropdownMenuRadioGroup 
                                      value={coach.status} 
                                      onValueChange={(newStatus) => handleUpdateStatus(coach.id, newStatus as CoachStatus)}
                                  >
                                      {coachStatuses.map(status => (
                                          <DropdownMenuRadioItem key={status} value={status} className="font-bold text-xs uppercase cursor-pointer">
                                              {status}
                                          </DropdownMenuRadioItem>
                                      ))}
                                  </DropdownMenuRadioGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-lg border-2 border-transparent hover:border-slate-200 transition-all">
                                    <MoreHorizontal className="h-5 w-5 text-slate-400" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52 p-2 rounded-2xl shadow-2xl border-none glass-card">
                                  <DropdownMenuLabel className="text-[10px] uppercase font-black text-slate-400 px-4 py-2">Options Membre</DropdownMenuLabel>
                                  <Link href={`/dashboard/coaches/${coach.id}`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs">
                                        <FileText className="h-4 w-4 text-primary" />
                                        Consulter Profil
                                    </DropdownMenuItem>
                                  </Link>
                                  <Link href={`/dashboard/coaches/${coach.id}/edit`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs">
                                        <Pencil className="h-4 w-4 text-primary" />
                                        Modifier
                                    </DropdownMenuItem>
                                  </Link>
                                   <Link href={`/dashboard/coaches/${coach.id}/details`} passHref>
                                    <DropdownMenuItem className="cursor-pointer rounded-xl h-10 gap-3 font-bold text-xs">
                                        <FileDown className="h-4 w-4 text-primary" />
                                        Exporter Fiche
                                    </DropdownMenuItem>
                                  </Link>
                                  <DropdownMenuSeparator className="bg-slate-100" />
                                  <DropdownMenuItem
                                    className="text-red-600 focus:bg-red-50 cursor-pointer rounded-xl h-10 gap-3 font-black text-xs"
                                    onClick={() => setCoachToDelete(coach)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    Désinscrire
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                          <TableCell colSpan={5} className="py-20 text-center text-slate-400 italic text-sm">
                            <div className="flex flex-col items-center gap-4">
                                <ClipboardList className="h-12 w-12 opacity-10" />
                                <p>{searchTerm ? "Aucun membre ne correspond à votre recherche." : "Aucun entraîneur trouvé. Commencez par en ajouter un !"}</p>
                            </div>
                          </TableCell>
                        </TableRow>
                    )}
                  </TableBody>
                </Table>
            </div>
        </div>

       <AlertDialog open={!!coachToDelete} onOpenChange={(isOpen) => !isOpen && setCoachToDelete(null)}>
        <AlertDialogContent className="rounded-[32px] border-none shadow-2xl p-8">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-2xl font-black uppercase tracking-tighter italic text-red-600">Confirmation Critique</AlertDialogTitle>
                <AlertDialogDescription className="text-sm font-bold text-slate-600 mt-2">
                  Cette action est irréversible. Toutes les données associées à <span className="text-slate-900 font-black">{toTitleCase(coachToDelete?.name || '')}</span> seront définitivement supprimées.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 gap-4">
                <AlertDialogCancel onClick={() => setCoachToDelete(null)} className="rounded-2xl font-black uppercase text-[10px] tracking-widest border-2 border-slate-100 h-12 px-8">Annuler</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={confirmDeleteCoach}
                    className="bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest h-12 px-10 shadow-xl shadow-red-200"
                >
                    Confirmer la suppression
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
