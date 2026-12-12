"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
    PlusCircle, 
    Download, 
    Loader2, 
    MoreHorizontal, 
    Trash2, 
    FileText, 
    Search, 
    ChevronDown, 
    ChevronRight, 
    BellRing, 
    CreditCard, 
    Wallet, 
    Landmark,
    TrendingUp,
    AlertTriangle,
    CheckCircle2,
    DollarSign
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { collection, query, doc, where, deleteDoc, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast"; 
import { format } from "date-fns";
import { fr } from "date-fns/locale";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/components/kpi-card";

interface Player {
    id: string;
    name: string;
    firstName: string;
    photoUrl?: string;
    category: string;
}

interface Payment {
  id: string;
  playerId: string;
  totalAmount: number;
  status: 'Payé' | 'Partiel' | 'En attente' | 'En retard' | 'Non payé';
  createdAt: any;
  description: string;
  type: 'registration' | 'monthly';
  transactions: { amount: number; date: any; method: string; }[];
  amountPaid: number;
  amountRemaining: number;
}

interface PlayerPayments {
    playerId: string;
    playerName: string;
    playerPhotoUrl?: string;
    playerCategory: string;
    payments: Payment[];
    hasPending: boolean;
}

const normalize = (str: string) => 
    (str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const getBadgeClass = (status?: string) => {
     switch (status) {
        case 'Payé': return 'bg-green-500/10 text-green-500 border-green-500/20';
        case 'Partiel': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
        case 'En attente': 
        case 'Non payé': return 'bg-muted text-muted-foreground border-border';
        case 'En retard': return 'bg-red-500/10 text-red-500 border-red-500/20';
        default: return '';
    }
};

const toTitleCase = (str: string) => {
  if (!str) return '';
  return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

export default function PaymentsPage() {
  const [user, loadingUser] = useAuthState(auth);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [openCollapsibles, setOpenCollapsibles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user) {
        if (!loadingUser) setLoading(false);
        return;
    }
    setLoading(true);
    
    const playersQuery = query(collection(db, "players"), where("userId", "==", user.uid));
    const unsubscribePlayers = onSnapshot(playersQuery, (playersSnapshot) => {
        const playersData = playersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Player));
        setPlayers(playersData);

        const paymentsQuery = query(collection(db, "payments"), where("userId", "==", user.uid));
        const unsubscribePayments = onSnapshot(paymentsQuery, (paymentsSnapshot) => {
            const paymentsData = paymentsSnapshot.docs.map(doc => {
                const data = doc.data() as any;
                const transactions = data.transactions || [];
                const amountPaid = transactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0);
                const totalAmount = parseFloat(data.totalAmount?.toString() || "0");
                const amountRemaining = Math.max(0, totalAmount - amountPaid);
                
                return { 
                    id: doc.id, 
                    ...data,
                    amountPaid,
                    amountRemaining,
                    transactions,
                } as Payment;
            });
            
            setPayments(paymentsData);
            setLoading(false);
        });

        return () => unsubscribePayments();
    });

    return () => unsubscribePlayers();
  }, [user, loadingUser]);

  const stats = useMemo(() => {
      const pendingReg = payments.filter(p => p.type === 'registration' && p.status !== 'Payé');
      const pendingMon = payments.filter(p => p.type === 'monthly' && p.status !== 'Payé');
      const totalDebtReg = pendingReg.reduce((sum, p) => sum + p.amountRemaining, 0);
      const totalDebtMon = pendingMon.reduce((sum, p) => sum + p.amountRemaining, 0);

      return {
          countPendingPlayers: new Set(payments.filter(p => p.status !== 'Payé').map(p => p.playerId)).size,
          debtRegistration: totalDebtReg,
          debtMonthly: totalDebtMon,
          totalDebt: totalDebtReg + totalDebtMon,
          latePayments: payments.filter(p => p.status === 'En retard').length
      };
  }, [payments]);

  const groupedPayments: PlayerPayments[] = useMemo(() => {
    const term = normalize(searchTerm);
    const searchWords = term.split(/\s+/).filter(w => w.length > 0);

    const grouped: Record<string, PlayerPayments> = {};

    players.forEach(player => {
        grouped[player.id] = {
            playerId: player.id,
            playerName: `${player.firstName || ''} ${player.name || ''}`.trim(),
            playerPhotoUrl: player.photoUrl,
            playerCategory: player.category,
            payments: [],
            hasPending: false
        };
    });

    payments.forEach(payment => {
        if (grouped[payment.playerId]) {
            grouped[payment.playerId].payments.push(payment);
        }
    });

    return Object.values(grouped).map(group => ({
        ...group,
        payments: group.payments.sort((a, b) => (a.type === 'registration' ? -1 : 1)),
        hasPending: group.payments.some(p => p.status !== 'Payé')
    }))
    .filter(group => {
        if (!term) return true;
        const name = normalize(group.playerName);
        const cat = normalize(group.playerCategory);
        
        return searchWords.every(word => name.includes(word) || cat.includes(word));
    })
    .sort((a, b) => a.playerName.localeCompare(b.playerName));

  }, [payments, players, searchTerm]);

  const confirmDeletePayment = async () => {
    if(!paymentToDelete) return;
    try {
      await deleteDoc(doc(db, "payments", paymentToDelete.id));
      toast({ title: "Dossier financier archivé" });
    } catch (error) { toast({ variant: "destructive", title: "Erreur technique" }); }
    finally { setPaymentToDelete(null); }
  };

  if (loading || loadingUser) return (
      <div className="flex flex-col items-center justify-center py-40">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Chargement de la comptabilité...</p>
      </div>
  );

  return (
    <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
          <div className="space-y-2">
              <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Gestion Financière</h1>
              <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
                  <div className="h-1.5 w-1.5 md:h-2 md:w-2 rounded-full bg-primary" />
                  <span>Pilotage des créances et suivi des encaissements.</span>
              </div>
          </div>
          <Button asChild className="bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-11 md:h-14 px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl">
            <Link href="/dashboard/payments/add">
              <PlusCircle className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5" /> NOUVEL ENCAISSEMENT
            </Link>
          </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <KpiCard 
            title="CRÉANCES INSCRIPTIONS" 
            value={`${stats.debtRegistration} DH`} 
            icon={CreditCard} 
            description={<span className="text-red-500">{stats.latePayments} en retard critique</span>}
          />
          <KpiCard 
            title="CRÉANCES COTISATIONS" 
            value={`${stats.debtMonthly} DH`} 
            icon={Wallet} 
            description="Flux mensuels à régulariser"
          />
          <KpiCard 
            title="TOTAL IMPAYÉS" 
            value={`${stats.totalDebt} DH`} 
            icon={TrendingUp} 
            description={`${stats.countPendingPlayers} joueurs concernés`}
            extra={<div className="bg-red-500/10 text-red-500 px-2 py-1 rounded text-[8px] font-black">ACTION REQUISE</div>}
          />
          <KpiCard 
            title="RECOUVREMENT" 
            value={Math.round((payments.filter(p => p.status === 'Payé').length / (payments.length || 1)) * 100) + "%"} 
            icon={CheckCircle2} 
            description="Taux de dossiers à jour"
          />
      </div>

      <Tabs defaultValue="all" className="w-full">
          <TabsList className="bg-card border border-border h-12 md:h-16 p-1 rounded-xl md:rounded-[32px] mb-6 md:mb-10 w-full md:w-auto shadow-sm">
              <TabsTrigger value="all" className="flex-1 md:flex-none rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-4 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">TOUS LES DOSSIERS</TabsTrigger>
              <TabsTrigger value="alerts" className="flex-1 md:flex-none rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-4 md:px-10 h-full data-[state=active]:bg-red-600 data-[state=active]:text-white">
                  <BellRing className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1.5 md:mr-2" /> ALERTES IMPAYÉS
              </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-4 md:gap-6 mb-6 md:mb-10">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Rechercher athlète..."
                        className="pl-10 h-11 md:h-14 bg-card border-border rounded-xl md:rounded-2xl text-[10px] md:text-sm font-bold text-foreground shadow-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
          </div>

          <TabsContent value="all" className="space-y-3 md:space-y-4 outline-none">
            {groupedPayments.map((group) => (
                <PlayerPaymentCollapsible 
                    key={group.playerId} 
                    group={group} 
                    setPaymentToDelete={setPaymentToDelete}
                    isOpen={openCollapsibles[group.playerId]}
                    onToggle={(open) => setOpenCollapsibles(prev => ({...prev, [group.playerId]: open}))}
                />
            ))}
          </TabsContent>

          <TabsContent value="alerts" className="space-y-3 md:space-y-4 outline-none">
            {groupedPayments.filter(g => g.hasPending).length === 0 ? (
                <div className="py-20 text-center opacity-30">
                    <CheckCircle2 className="h-12 w-12 md:h-16 md:w-16 mx-auto mb-4 text-emerald-500" />
                    <p className="text-base md:text-xl font-black uppercase italic tracking-tight text-foreground pr-2">Tous les comptes sont à jour</p>
                </div>
            ) : (
                groupedPayments.filter(g => g.hasPending).map((group) => (
                    <PlayerPaymentCollapsible 
                        key={group.playerId} 
                        group={{...group, payments: group.payments.filter(p => p.status !== 'Payé')}} 
                        setPaymentToDelete={setPaymentToDelete}
                        isOpen={true}
                        onToggle={() => {}}
                    />
                ))
            )}
          </TabsContent>
      </Tabs>

      <AlertDialog open={!!paymentToDelete} onOpenChange={(o) => !o && setPaymentToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-6 md:p-10 bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl md:text-3xl font-black uppercase tracking-tight italic text-red-600 leading-none pr-2">Annulation Critique</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground font-bold text-xs md:text-base mt-3 md:mt-4 leading-relaxed">
                Cette action va archiver définitivement ce dossier financier. L'historique des règlements sera conservé pour audit mais ne sera plus actif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 md:mt-10 gap-2 md:gap-4">
            <AlertDialogCancel className="h-11 md:h-14 rounded-xl md:rounded-2xl px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] bg-secondary text-foreground border-none hover:bg-muted">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeletePayment} className="bg-red-600 hover:bg-red-700 text-white h-11 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] border-none shadow-xl">
              Confirmer l'Archivage
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PlayerPaymentCollapsible({ group, setPaymentToDelete, isOpen, onToggle }: { group: PlayerPayments, setPaymentToDelete: any, isOpen: boolean, onToggle: (o: boolean) => void }) {
    return (
        <Collapsible 
            open={isOpen}
            onOpenChange={onToggle}
            className={cn(
                "rounded-2xl md:rounded-[32px] overflow-hidden transition-all duration-300 border-2",
                group.hasPending ? "border-red-500/20 bg-red-50/10 dark:bg-red-500/5" : "border-border bg-card shadow-lg"
            )}
          >
            <CollapsibleTrigger className="w-full p-4 md:p-6 flex items-center justify-between hover:bg-muted/30 transition-all">
              <div className="flex items-center gap-4 md:gap-6 min-w-0">
                <Avatar className="h-12 w-12 md:h-16 md:w-16 border-2 border-border shadow-md">
                  <AvatarImage src={group.playerPhotoUrl} className="object-cover" />
                  <AvatarFallback className="font-black text-sm md:text-xl italic bg-primary/10 text-primary">{group.playerName?.charAt(0) || '?'}</AvatarFallback>
                </Avatar>
                <div className="text-left min-w-0">
                  <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-0.5 md:mb-1">
                    <p className="text-sm md:text-lg font-black uppercase tracking-tight italic text-foreground leading-none pr-2 truncate">
                        {toTitleCase(group.playerName)}
                    </p>
                    <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 text-[7px] md:text-[8px] font-black uppercase px-2 h-4 md:h-5">{group.playerCategory}</Badge>
                  </div>
                  <div className="flex items-center gap-2 md:gap-3">
                    <span className="text-[7px] md:text-[10px] font-black uppercase tracking-widest text-slate-500">
                      {group.payments.length} Dossiers enregistrés
                    </span>
                    {group.hasPending && (
                        <Badge className="bg-red-600 text-white border-none text-[6px] md:text-[8px] font-black uppercase tracking-widest px-1.5 md:px-2 h-4 md:h-5 animate-pulse">
                            <AlertTriangle className="h-2.5 w-2.5 md:h-3 md:w-3 mr-1" /> Dossier à régulariser
                        </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl bg-secondary flex items-center justify-center text-muted-foreground shrink-0 ml-2">
                {isOpen ? <ChevronDown className="h-4 w-4 md:h-6 md:w-6" /> : <ChevronRight className="h-4 w-4 md:h-6 md:w-6" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="bg-muted/10 rounded-b-2xl md:rounded-b-[30px] border-t-2 md:border-t-4 border-primary">
                <div className="p-3 md:p-6 space-y-3 md:space-y-4">
                    {group.payments.map((p) => (
                        <div key={p.id} className={cn(
                            "flex flex-col sm:flex-row items-center justify-between p-4 rounded-xl md:rounded-2xl border-2 transition-all group hover:border-primary/20",
                            p.status === 'Payé' ? "bg-card border-border" : "bg-red-50/50 dark:bg-red-950/20 border-red-100 dark:border-red-900/50"
                        )}>
                            <div className="flex items-center gap-4 flex-1 w-full sm:w-auto">
                                <div className={cn(
                                    "h-10 w-10 md:h-12 md:w-12 rounded-lg md:rounded-xl flex items-center justify-center shrink-0",
                                    p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                                )}>
                                    {p.type === 'registration' ? <CreditCard className="h-5 w-5 md:h-6 md:w-6" /> : <Wallet className="h-5 w-5 md:h-6 md:w-6" />}
                                </div>
                                <div className="space-y-0.5 md:space-y-1 min-w-0">
                                    <p className="text-[7px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">{p.type === 'registration' ? '01 – FRAIS D\'INSCRIPTION' : '02 – COTISATION MENSUELLE'}</p>
                                    <p className="text-[10px] md:text-xs font-black uppercase text-foreground truncate pr-2">{p.description}</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 md:gap-10 mt-4 sm:mt-0 w-full sm:w-auto pt-4 sm:pt-0 border-t sm:border-t-0 border-border/50">
                                <div className="text-left sm:text-right">
                                    <p className="text-[7px] md:text-[9px] font-bold text-slate-400 uppercase">Total</p>
                                    <p className="text-xs md:text-sm font-black text-foreground">{p.totalAmount.toFixed(2)} DH</p>
                                </div>
                                <div className="text-center sm:text-right min-w-[70px] md:min-w-[100px]">
                                    <p className="text-[7px] md:text-[9px] font-bold text-slate-400 uppercase">Reste</p>
                                    <p className={cn("text-sm md:text-base font-black italic", p.amountRemaining > 0 ? "text-red-500" : "text-emerald-500")}>
                                        {p.amountRemaining.toFixed(2)} DH
                                    </p>
                                </div>
                                <Badge className={cn("text-[7px] md:text-[9px] font-black uppercase px-2 md:px-3 h-5 md:h-6 border", getBadgeClass(p.status))}>
                                    {p.status}
                                </Badge>
                                <div className="flex items-center gap-2">
                                    {p.status !== 'Payé' && (
                                        <Button asChild size="sm" className="bg-primary hover:bg-[#A7E635] text-primary-foreground font-black uppercase text-[7px] md:text-[9px] px-3 md:px-4 h-8 md:h-9 rounded-lg md:rounded-xl shadow-lg">
                                            <Link href={`/dashboard/payments/${p.id}/edit`}>RÉGLER</Link>
                                        </Button>
                                    )}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 md:h-9 md:w-9 rounded-lg md:rounded-xl hover:bg-muted border border-border">
                                                <MoreHorizontal className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-52 md:w-56 rounded-xl md:rounded-2xl p-2 bg-card border-border shadow-2xl">
                                            <DropdownMenuLabel className="text-[8px] md:text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1 px-3">Options Dossier</DropdownMenuLabel>
                                            <Link href={`/dashboard/payments/${p.id}`} passHref>
                                                <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs rounded-lg">
                                                    <FileText className="h-4 w-4 text-primary" /> Détails complets
                                                </DropdownMenuItem>
                                            </Link>
                                            <Link href={`/dashboard/payments/${p.id}/receipt`} passHref>
                                                <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs rounded-lg">
                                                    <Download className="h-4 w-4 text-primary" /> Reçu PDF
                                                </DropdownMenuItem>
                                            </Link>
                                            <DropdownMenuSeparator className="bg-border" />
                                            <DropdownMenuItem className="text-red-500 focus:bg-red-500/10 font-black h-10 gap-3 text-xs rounded-lg cursor-pointer" onSelect={() => setPaymentToDelete(p)}>
                                                <Trash2 className="h-4 w-4" /> Archiver dossier
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}