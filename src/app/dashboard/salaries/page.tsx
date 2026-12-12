"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Download, Loader2, MoreHorizontal, Trash2, FileText, Search, ChevronDown, ChevronRight, BellRing } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { collection, query, doc, where, deleteDoc, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast"; 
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
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuthState } from "react-firebase-hooks/auth";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Coach {
    id: string;
    name: string;
    photoUrl?: string;
}

interface Salary {
  id: string;
  coachId: string;
  totalAmount: number;
  status: 'Payé' | 'Partiel' | 'En attente' | 'En retard';
  createdAt: any;
  description: string;
  transactions: { amount: number; date: any; method: string; }[];
  amountPaid: number;
  amountRemaining: number;
}

interface CoachSalaries {
    coachId: string;
    coachName: string;
    coachPhotoUrl?: string;
    salaries: Salary[];
    hasPending: boolean;
    missingCurrentMonth: boolean;
}

const getBadgeClass = (status?: Salary['status']) => {
     switch (status) {
        case 'Payé': return 'bg-green-500/10 text-green-500 border-green-500/20';
        case 'Partiel': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
        case 'En attente': return 'bg-muted text-muted-foreground border-border';
        case 'En retard': return 'bg-red-500/10 text-red-500 border-red-500/20';
        default: return '';
    }
};

const toTitleCase = (str: string) => {
  if (!str) return '';
  return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

export default function SalariesPage() {
  const [user, loadingUser] = useAuthState(auth);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [salaryToDelete, setSalaryToDelete] = useState<Salary | null>(null);
  const [openCollapsibles, setOpenCollapsibles] = useState<Record<string, boolean>>({});
  const [currentMonthLabel, setCurrentMonthLabel] = useState("");

  useEffect(() => {
    setCurrentMonthLabel(format(new Date(), "MMMM", { locale: fr }));
  }, []);

  useEffect(() => {
    if (!user) {
        if (!loadingUser) setLoading(false);
        return;
    }
    setLoading(true);
    
    const coachesQuery = query(collection(db, "coaches"), where("userId", "==", user.uid));
    const unsubscribeCoaches = onSnapshot(coachesQuery, (coachesSnap) => {
        const coachesData = coachesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Coach));
        setCoaches(coachesData);

        const salariesQuery = query(collection(db, "salaries"), where("userId", "==", user.uid));
        const unsubscribeSalaries = onSnapshot(salariesQuery, (salariesSnap) => {
            const salariesData = salariesSnap.docs.map(doc => {
                const data = doc.data() as any;
                const transactions = data.transactions || [];
                const amountPaid = transactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0);
                const totalAmount = data.totalAmount || 0;
                const amountRemaining = Math.max(0, totalAmount - amountPaid);

                return {
                    id: doc.id,
                    ...data,
                    amountPaid,
                    amountRemaining,
                    transactions,
                } as Salary;
            });
            setSalaries(salariesData);
            setLoading(false);
        });
        return () => unsubscribeSalaries();
    });
    return () => unsubscribeCoaches();
  }, [user, loadingUser]);

  const groupedSalaries = useMemo(() => {
    const grouped: Record<string, CoachSalaries> = {};
    const monthName = currentMonthLabel || format(new Date(), "MMMM", { locale: fr });
    
    coaches.forEach(coach => {
        grouped[coach.id] = {
            coachId: coach.id,
            coachName: coach.name,
            coachPhotoUrl: coach.photoUrl,
            salaries: [],
            hasPending: false,
            missingCurrentMonth: true
        };
    });

    salaries.forEach(salary => {
        if (grouped[salary.coachId]) {
            grouped[salary.coachId].salaries.push(salary);
            if (salary.description.toLowerCase().includes(monthName.toLowerCase())) {
                grouped[salary.coachId].missingCurrentMonth = salary.status !== 'Payé';
            }
        }
    });

    return Object.values(grouped).map(group => ({
        ...group,
        hasPending: group.missingCurrentMonth || group.salaries.some(s => s.status !== 'Payé')
    }))
    .filter(group => group.coachName.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => a.coachName.localeCompare(b.coachName));
  }, [salaries, coaches, searchTerm, currentMonthLabel]);

  const confirmDeleteSalary = async () => {
    if (!salaryToDelete) return;
    try {
      await deleteDoc(doc(db, "salaries", salaryToDelete.id));
      toast({ title: "Fiche supprimée" });
    } catch (error) { toast({ variant: "destructive", title: "Erreur technique" }); }
    finally { setSalaryToDelete(null); }
  };

  if (loading || loadingUser) return (
      <div className="flex flex-col items-center justify-center py-40">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Chargement du staff...</p>
      </div>
  );

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter italic text-foreground leading-none pr-2">Rémunérations</h1>
          <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
              <div className="h-1.5 w-1.5 md:h-2 md:w-2 rounded-full bg-primary" />
              <span>Suivez les rémunérations techniques du staff.</span>
          </div>
        </div>
        <Button asChild className="bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-11 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl">
          <Link href="/dashboard/salaries/add">
            <PlusCircle className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5" /> NOUVELLE FICHE
          </Link>
        </Button>
      </div>

      <div className="relative w-full md:max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Rechercher coach..." 
          className="pl-10 h-11 md:h-12 bg-card border-border rounded-xl md:rounded-2xl text-[10px] md:text-xs font-bold text-foreground shadow-sm" 
          value={searchTerm} 
          onChange={(e) => setSearchTerm(e.target.value)} 
        />
      </div>

      <div className="space-y-3 md:space-y-4">
        {groupedSalaries.length === 0 ? (
            <div className="text-center py-20 bg-card rounded-[32px] border-2 border-dashed border-border opacity-30">
                <PlusCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-sm font-black uppercase tracking-widest italic">Aucun résultat</p>
            </div>
        ) : groupedSalaries.map((group) => (
          <Collapsible 
            key={group.coachId}
            open={openCollapsibles[group.coachId]}
            onOpenChange={(isOpen) => setOpenCollapsibles(prev => ({ ...prev, [group.coachId]: isOpen }))}
            className={cn(
                "border-2 rounded-2xl md:rounded-[32px] overflow-hidden shadow-sm transition-all", 
                group.hasPending ? "border-red-500/20 bg-red-50/10 dark:bg-red-500/5" : "border-border bg-card"
            )}
          >
            <CollapsibleTrigger className="w-full p-4 md:p-6 flex items-center justify-between hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-4 md:gap-6 min-w-0">
                <Avatar className="h-12 w-12 md:h-16 md:w-16 border-2 border-border shadow-md">
                  <AvatarImage src={group.coachPhotoUrl} className="object-cover" />
                  <AvatarFallback className="font-black text-sm md:text-xl italic bg-primary/10 text-primary">{group.coachName.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="text-left min-w-0">
                  <p className="text-sm md:text-lg font-black uppercase tracking-tight text-foreground leading-none pr-1 truncate mb-0.5 md:mb-1">
                    {toTitleCase(group.coachName)}
                  </p>
                  <div className="flex items-center gap-2 md:gap-3">
                    <span className="text-[7px] md:text-[10px] font-black uppercase tracking-widest text-slate-500">
                      {group.salaries.length} Fiche(s) ouverte(s)
                    </span>
                    {group.hasPending && currentMonthLabel && (
                        <Badge className="bg-red-600 text-white border-none text-[6px] md:text-[8px] font-black uppercase tracking-widest px-1.5 md:px-2 h-4 md:h-5 flex items-center gap-1 animate-pulse">
                            <BellRing className="h-2.5 w-2.5 md:h-3 md:w-3" /> Alerte {currentMonthLabel}
                        </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl bg-secondary flex items-center justify-center text-muted-foreground shrink-0 ml-2">
                {openCollapsibles[group.coachId] ? <ChevronDown className="h-4 w-4 md:h-6 md:w-6" /> : <ChevronRight className="h-4 w-4 md:h-6 md:w-6" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="bg-muted/10 rounded-b-2xl md:rounded-b-[30px] border-t-2 md:border-t-4 border-primary">
              <div className="overflow-x-auto w-full">
                <Table className="border-none shadow-none bg-transparent">
                    <TableHeader className="bg-muted/20">
                    <TableRow className="border-none h-12 md:h-14">
                        <TableHead className="min-w-[140px] font-black uppercase text-[8px] md:text-[10px] tracking-widest pl-4 md:pl-8">Période</TableHead>
                        <TableHead className="hidden sm:table-cell font-black uppercase text-[8px] md:text-[10px] tracking-widest">Fixé</TableHead>
                        <TableHead className="font-black uppercase text-[8px] md:text-[10px] tracking-widest">Versé</TableHead>
                        <TableHead className="font-black uppercase text-[8px] md:text-[10px] tracking-widest text-center">Statut</TableHead>
                        <TableHead className="text-right font-black uppercase text-[8px] md:text-[10px] tracking-widest pr-4 md:pr-8">Actions</TableHead>
                    </TableRow>
                    </TableHeader>
                    <TableBody>
                    {group.salaries.length > 0 ? group.salaries.map((salary) => (
                        <TableRow key={salary.id} className="h-16 md:h-20 hover:bg-card/50 transition-colors border-border/50">
                        <TableCell className="font-bold text-[11px] md:text-sm pl-4 md:pl-8 uppercase italic">{salary.description}</TableCell>
                        <TableCell className="hidden sm:table-cell text-xs font-bold text-slate-500">{salary.totalAmount.toFixed(2)} DH</TableCell>
                        <TableCell className="text-emerald-500 font-black text-xs md:text-sm italic">{salary.amountPaid.toFixed(2)} DH</TableCell>
                        <TableCell className="text-center">
                            <Badge className={cn("text-[7px] md:text-[9px] px-2 md:px-3 h-5 md:h-6 font-black uppercase tracking-widest border", getBadgeClass(salary.status))}>
                            {salary.status}
                            </Badge>
                        </TableCell>
                        <TableCell className="text-right pr-4 md:pr-8">
                            <div className="flex items-center justify-end gap-1.5 md:gap-2">
                                <Button variant="ghost" size="icon" asChild className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl hover:bg-muted border border-border">
                                    <Link href={`/dashboard/salaries/${salary.id}`}>
                                        <FileText className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                                    </Link>
                                </Button>
                                <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl hover:bg-muted border border-border">
                                        <MoreHorizontal className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52 md:w-56 p-2 rounded-xl md:rounded-2xl bg-card border-border shadow-2xl">
                                    <DropdownMenuLabel className="text-[8px] md:text-[9px] uppercase tracking-widest text-slate-500 font-black mb-1 px-3">Actions Staff</DropdownMenuLabel>
                                    {salary.status !== 'Payé' && (
                                        <Link href={`/dashboard/salaries/${salary.id}/edit`} passHref>
                                            <DropdownMenuItem className="cursor-pointer text-primary font-bold h-10 md:h-11 rounded-lg gap-3 text-xs">
                                                <PlusCircle className="h-4 w-4" /> Ajouter versement
                                            </DropdownMenuItem>
                                        </Link>
                                    )}
                                    <Link href={`/dashboard/salaries/${salary.id}/receipt`} passHref>
                                        <DropdownMenuItem className="cursor-pointer h-10 md:h-11 rounded-lg gap-3 text-xs">
                                            <Download className="h-4 w-4" /> Exporter fiche PDF
                                        </DropdownMenuItem>
                                    </Link>
                                    <DropdownMenuSeparator className="bg-border" />
                                    <DropdownMenuItem className="cursor-pointer text-red-500 font-black focus:bg-red-500/10 h-10 md:h-11 rounded-lg gap-3 text-xs" onClick={() => setSalaryToDelete(salary)}>
                                        <Trash2 className="h-4 w-4" /> Supprimer fiche
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </TableCell>
                        </TableRow>
                    )) : (
                        <TableRow className="border-none">
                            <TableCell colSpan={5} className="text-center py-12">
                                <div className="flex flex-col items-center gap-4 opacity-50">
                                    <p className="text-muted-foreground text-xs font-bold italic">Aucune fiche de rémunération pour cet entraîneur.</p>
                                    <Button asChild variant="outline" size="sm" className="h-9 md:h-10 text-[9px] md:text-[10px] font-black uppercase tracking-widest border-primary text-primary hover:bg-primary hover:text-primary-foreground rounded-xl transition-all">
                                        <Link href={`/dashboard/salaries/add?coachId=${group.coachId}`}>
                                            <PlusCircle className="mr-2 h-3.5 w-3.5" /> Ouvrir une nouvelle fiche
                                        </Link>
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    )}
                    </TableBody>
                </Table>
              </div>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>

      <AlertDialog open={!!salaryToDelete} onOpenChange={() => setSalaryToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-6 md:p-10 bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl md:text-3xl font-black uppercase tracking-tighter italic text-red-600 leading-none">Supprimer cette fiche ?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground font-bold text-xs md:text-base mt-3 md:mt-4 leading-relaxed">
                Cette action supprimera tout l'historique associé à cette période. Cette opération est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 md:mt-10 gap-2 md:gap-4">
            <AlertDialogCancel className="h-11 md:h-14 rounded-xl md:rounded-2xl px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] bg-secondary text-foreground border-none">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteSalary} className="bg-red-600 hover:bg-red-700 text-white h-11 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] border-none shadow-xl">
                Confirmer la suppression
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
