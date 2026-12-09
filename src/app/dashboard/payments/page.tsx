
"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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

// Helper pour normaliser les chaînes (retrait accents, minuscules)
const normalize = (str: string) => 
    (str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const getBadgeClass = (status?: string) => {
     switch (status) {
        case 'Payé': return 'bg-green-50 text-green-700 border-green-100';
        case 'Partiel': return 'bg-orange-50 text-orange-700 border-orange-100';
        case 'En attente': 
        case 'Non payé': return 'bg-gray-100 text-gray-800 border-gray-300';
        case 'En retard': return 'bg-red-100 text-red-800 border-red-300';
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
            playerName: player.name,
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
        // Toujours mettre l'inscription en premier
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
    <div className="space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row items-end justify-between gap-8">
          <div className="space-y-2">
              <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Gestion Financière</h1>
              <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                  <span>Pilotage des créances et suivi des encaissements.</span>
              </div>
          </div>
          <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-[#B8F34A]/20">
            <Link href="/dashboard/payments/add">
              <PlusCircle className="mr-3 h-5 w-5" /> NOUVEL ENCAISSEMENT
            </Link>
          </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
          <TabsList className="bg-[#111C2E] border border-white/5 h-16 p-2 rounded-3xl mb-8">
              <TabsTrigger value="all" className="rounded-2xl font-black uppercase text-[10px] tracking-widest px-8 h-full data-[state=active]:bg-white data-[state=active]:text-[#111C2E]">TOUS LES DOSSIERS</TabsTrigger>
              <TabsTrigger value="alerts" className="rounded-2xl font-black uppercase text-[10px] tracking-widest px-8 h-full data-[state=active]:bg-red-600 data-[state=active]:text-white">
                  <BellRing className="h-4 w-4 mr-2" /> ALERTES IMPAYÉS
              </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-6 mb-8">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                    <Input 
                        placeholder="Rechercher un joueur ou une catégorie..."
                        className="pl-12 h-14 bg-[#111C2E] border-none rounded-2xl text-white font-bold"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
          </div>

          <TabsContent value="all" className="space-y-4 outline-none">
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

          <TabsContent value="alerts" className="space-y-4 outline-none">
            {groupedPayments.filter(g => g.hasPending).length === 0 ? (
                <div className="py-20 text-center opacity-30">
                    <CheckCircle2 className="h-16 w-16 mx-auto mb-4 text-emerald-500" />
                    <p className="text-xl font-black uppercase italic tracking-tighter text-white">Tous les comptes sont à jour</p>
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

      <AlertDialog open={!!paymentToDelete} onOpenChange={() => setPaymentToDelete(null)}>
        <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10 bg-[#111C2E]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-3xl font-black uppercase tracking-tighter italic text-red-600">Annulation Critique</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400 font-bold text-base mt-4">
                Cette action va archiver définitivement ce dossier financier. L'historique des règlements sera conservé pour audit mais ne sera plus actif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-4">
            <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-white/5 text-white border-none hover:bg-white/10">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeletePayment} className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] border-none">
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
                "rounded-[32px] overflow-hidden transition-all duration-300 border-2",
                group.hasPending ? "border-red-500/20 bg-red-50/5 dark:bg-red-500/5" : "border-white/5 bg-[#111C2E]"
            )}
          >
            <CollapsibleTrigger className="w-full p-6 flex items-center justify-between hover:bg-white/5 transition-all">
              <div className="flex items-center gap-6">
                <Avatar className="h-16 w-16 border-4 border-white/5 shadow-xl">
                  <AvatarImage src={group.playerPhotoUrl} />
                  <AvatarFallback className="font-black text-xl italic bg-primary/10 text-primary">{group.playerName?.charAt(0) || '?'}</AvatarFallback>
                </Avatar>
                <div className="text-left">
                  <div className="flex items-center gap-3 mb-1">
                    <p className="text-lg font-black uppercase tracking-tight text-white leading-none">
                        {toTitleCase(group.playerName)}
                    </p>
                    <Badge variant="outline" className="bg-[#B8F34A]/5 text-[#B8F34A] border-[#B8F34A]/20 text-[8px] font-black uppercase px-2">{group.playerCategory}</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{group.payments.length} Dossiers financiers enregistrés</span>
                    {group.hasPending && (
                        <Badge className="bg-red-600 text-white border-none text-[8px] font-black uppercase tracking-widest px-2 animate-pulse">
                            <AlertTriangle className="h-3 w-3 mr-1" /> Dossier à régulariser
                        </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-400">
                {isOpen ? <ChevronDown className="h-6 w-6" /> : <ChevronRight className="h-6 w-6" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="bg-white dark:bg-slate-900 rounded-b-[30px] border-t-4 border-[#B8F34A]">
                <div className="p-4 space-y-4">
                    {group.payments.map((p, idx) => (
                        <div key={p.id} className={cn(
                            "flex flex-col sm:flex-row items-center justify-between p-4 rounded-2xl border-2 transition-all group hover:border-primary/20",
                            p.status === 'Payé' ? "bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700" : "bg-red-50/50 dark:bg-red-950/20 border-red-100 dark:border-red-900/50"
                        )}>
                            <div className="flex items-center gap-4 flex-1">
                                <div className={cn(
                                    "h-12 w-12 rounded-xl flex items-center justify-center",
                                    p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                                )}>
                                    {p.type === 'registration' ? <CreditCard className="h-6 w-6" /> : <Wallet className="h-6 w-6" />}
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{p.type === 'registration' ? '01 – FRAIS D\'INSCRIPTION' : '02 – COTISATION MENSUELLE'}</p>
                                    <p className="text-xs font-black uppercase text-slate-900 dark:text-white">{p.description}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-10 mt-4 sm:mt-0">
                                <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Montant Fixé</p>
                                    <p className="text-sm font-black text-slate-900 dark:text-white">{p.totalAmount.toFixed(2)} DH</p>
                                </div>
                                <div className="text-right min-w-[100px]">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Reste à payer</p>
                                    <p className={cn("text-base font-black italic", p.amountRemaining > 0 ? "text-red-600" : "text-emerald-600")}>
                                        {p.amountRemaining.toFixed(2)} DH
                                    </p>
                                </div>
                                <Badge className={cn("text-[9px] font-black uppercase px-3 h-6", getBadgeClass(p.status))}>
                                    {p.status}
                                </Badge>
                                <div className="flex items-center gap-2">
                                    {p.status !== 'Payé' && (
                                        <Button asChild size="sm" className="bg-primary hover:bg-primary/90 text-white font-black uppercase text-[10px] px-4 h-9 rounded-xl shadow-lg">
                                            <Link href={`/dashboard/payments/${p.id}/edit`}>RÉGLER MAINTENANT</Link>
                                        </Button>
                                    )}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-white dark:hover:bg-slate-700 hover:shadow-md border-2 border-transparent">
                                                <MoreHorizontal className="h-5 w-5 text-slate-400" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2">
                                            <DropdownMenuLabel className="text-[9px] font-black uppercase tracking-widest text-slate-400">Options du dossier</DropdownMenuLabel>
                                            <Link href={`/dashboard/payments/${p.id}`} passHref>
                                                <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs">
                                                    <FileText className="h-4 w-4 text-primary" /> Détails complets
                                                </DropdownMenuItem>
                                            </Link>
                                            <Link href={`/dashboard/payments/${p.id}/receipt`} passHref>
                                                <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs">
                                                    <Download className="h-4 w-4 text-primary" /> Télécharger Reçu
                                                </DropdownMenuItem>
                                            </Link>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem className="text-red-600 focus:bg-red-50 font-black h-10 gap-3 text-xs" onSelect={() => setPaymentToDelete(p)}>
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
