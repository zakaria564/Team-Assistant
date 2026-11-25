
"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Download, Loader2, MoreHorizontal, Trash2, FileText, Search, ChevronDown, ChevronRight, BellRing, CreditCard, Wallet, Landmark } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface Player {
    id: string;
    name: string;
    photoUrl?: string;
    gender: 'Masculin' | 'Féminin';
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
    playerGender: 'Masculin' | 'Féminin';
    payments: Payment[];
    hasPending: boolean;
}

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
  const [showOnlyPending, setShowShowOnlyPending] = useState(false);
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

  const groupedPayments: PlayerPayments[] = useMemo(() => {
    const grouped: Record<string, PlayerPayments> = {};

    players.forEach(player => {
        grouped[player.id] = {
            playerId: player.id,
            playerName: player.name,
            playerPhotoUrl: player.photoUrl,
            playerGender: player.gender || 'Masculin',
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
        hasPending: group.payments.some(p => p.status !== 'Payé')
    }))
    .filter(group => {
        const matchesSearch = group.playerName.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesPending = !showOnlyPending || group.hasPending;
        return matchesSearch && matchesPending;
    })
    .sort((a, b) => a.playerName.localeCompare(b.playerName));

  }, [payments, players, searchTerm, showOnlyPending]);

  const confirmDeletePayment = async () => {
    if(!paymentToDelete) return;
    try {
      await deleteDoc(doc(db, "payments", paymentToDelete.id));
      toast({ title: "Dossier financier archivé" });
    } catch (error) { toast({ variant: "destructive", title: "Erreur technique" }); }
    finally { setPaymentToDelete(null); }
  };

  const renderPaymentTable = (playerPayments: Payment[]) => {
      const regPayments = playerPayments.filter(p => p.type === 'registration');
      const monthlyPayments = playerPayments.filter(p => p.type !== 'registration');

      const TableSection = ({ title, icon: Icon, data, label }: { title: string, icon: any, data: Payment[], label: string }) => (
          <div className="space-y-4">
              <div className="flex items-center gap-3 px-4 py-2 bg-muted/20 border-y">
                  <Icon className="h-4 w-4 text-primary" />
                  <h4 className="text-[10px] font-black uppercase tracking-widest">{title}</h4>
              </div>
              <Table>
                  <TableBody>
                      {data.length > 0 ? data.map(p => (
                          <TableRow key={p.id} className="h-16 group hover:bg-slate-50">
                              <TableCell className="pl-6 w-1/3">
                                  <div className="flex flex-col">
                                      <span className="text-xs font-black uppercase text-slate-900">{p.description}</span>
                                      <span className="text-[9px] font-bold text-slate-500">{format(p.createdAt?.toDate ? p.createdAt.toDate() : new Date(), "dd/MM/yyyy")}</span>
                                  </div>
                              </TableCell>
                              <TableCell className="text-right">
                                  <div className="flex flex-col items-end">
                                      <span className="text-xs font-black text-slate-900">{p.totalAmount.toFixed(2)} DH</span>
                                      <span className="text-[9px] font-bold text-emerald-600">PAYÉ: {p.amountPaid.toFixed(2)} DH</span>
                                  </div>
                              </TableCell>
                              <TableCell className="text-center w-24">
                                  <Badge className={cn("text-[8px] font-black uppercase px-2", getBadgeClass(p.status))}>
                                      {p.status}
                                  </Badge>
                              </TableCell>
                              <TableCell className="pr-6 text-right w-20">
                                  <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-white hover:shadow-md">
                                              <MoreHorizontal className="h-4 w-4" />
                                          </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2">
                                          <DropdownMenuLabel className="text-[9px] font-black uppercase tracking-widest text-slate-400">Options {label}</DropdownMenuLabel>
                                          <Link href={`/dashboard/payments/${p.id}`} passHref>
                                              <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs">
                                                  <FileFile className="h-4 w-4 text-primary" /> Détails complets
                                              </DropdownMenuItem>
                                          </Link>
                                          {p.status !== 'Payé' && (
                                              <Link href={`/dashboard/payments/${p.id}/edit`} passHref>
                                                  <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-black text-xs text-primary bg-primary/5">
                                                      <PlusCircle className="h-4 w-4" /> Encaisser versement
                                                  </DropdownMenuItem>
                                              </Link>
                                          )}
                                          <Link href={`/dashboard/payments/${p.id}/receipt`} passHref>
                                              <DropdownMenuItem className="cursor-pointer h-10 gap-3 font-bold text-xs">
                                                  <Download className="h-4 w-4" /> Télécharger Reçu
                                              </DropdownMenuItem>
                                          </Link>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem className="text-red-600 focus:bg-red-50 font-black h-10 gap-3 text-xs" onSelect={() => setPaymentToDelete(p)}>
                                              <Trash2 className="h-4 w-4" /> Annuler dossier
                                          </DropdownMenuItem>
                                      </DropdownMenuContent>
                                  </DropdownMenu>
                              </TableCell>
                          </TableRow>
                      )) : (
                          <TableRow>
                              <TableCell colSpan={4} className="h-16 text-center text-[10px] italic text-slate-400">
                                  Aucun dossier enregistré.
                              </TableCell>
                          </TableRow>
                      )}
                  </TableBody>
              </Table>
          </div>
      );

      return (
          <div className="space-y-2 pb-4">
              <TableSection title="01 – FRAIS D'INSCRIPTION" icon={CreditCard} data={regPayments} label="Inscription" />
              <TableSection title="02 – COTISATIONS MENSUELLES" icon={Wallet} data={monthlyPayments} label="Cotisation" />
          </div>
      );
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row items-end justify-between gap-8">
          <div className="space-y-2">
              <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Comptabilité Joueurs</h1>
              <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                  <span>Gestion des flux d'inscriptions et des mensualités.</span>
              </div>
          </div>
          <Button asChild className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#101B2B] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-[#B8F34A]/20">
            <Link href="/dashboard/payments/add">
              <PlusCircle className="mr-3 h-5 w-5" /> NOUVEL ENCAISSEMENT
            </Link>
          </Button>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="relative flex-1 w-full max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
              <Input 
                  placeholder="Rechercher un joueur..."
                  className="pl-12 h-14 bg-[#111C2E] border-none rounded-2xl text-white font-bold"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
              />
          </div>
          <div className="flex items-center gap-3 px-6 h-14 bg-[#111C2E] rounded-2xl border border-white/5">
              <Checkbox 
                  id="pending-filter" 
                  checked={showOnlyPending} 
                  onCheckedChange={(checked) => setShowShowOnlyPending(checked === true)}
                  className="border-[#B8F34A] data-[state=checked]:bg-[#B8F34A] data-[state=checked]:text-[#111C2E]"
              />
              <Label htmlFor="pending-filter" className="text-[10px] font-black uppercase tracking-widest text-white cursor-pointer">
                  Impayés uniquement
              </Label>
          </div>
      </div>

      <div className="space-y-4">
        {loading || loadingUser ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="h-12 w-12 animate-spin text-[#B8F34A]" />
          </div>
        ) : groupedPayments.length === 0 ? (
            <Card className="bg-[#111C2E] border-white/5 border-dashed border-2 rounded-[32px]">
                <CardContent className="py-20 flex flex-col items-center gap-4 opacity-30">
                    <Landmark className="h-16 w-16 text-slate-400" />
                    <p className="text-xl font-black uppercase italic tracking-tighter text-white">Aucune donnée financière</p>
                </CardContent>
            </Card>
        ) : groupedPayments.map((group) => (
          <Collapsible 
            key={group.playerId}
            open={openCollapsibles[group.playerId]}
            onOpenChange={(isOpen) => setOpenCollapsibles(prev => ({ ...prev, [group.playerId]: isOpen }))}
            className={cn(
                "rounded-[32px] overflow-hidden transition-all duration-300 border-2",
                group.hasPending ? "border-red-500/20 bg-red-500/5" : "border-white/5 bg-[#111C2E]"
            )}
          >
            <CollapsibleTrigger className="w-full p-6 flex items-center justify-between hover:bg-white/5 transition-all">
              <div className="flex items-center gap-6">
                <Avatar className="h-14 w-14 border-4 border-white/5 shadow-xl">
                  <AvatarImage src={group.playerPhotoUrl} />
                  <AvatarFallback className="font-black text-xl italic bg-primary/10 text-primary">{group.playerName.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="text-left">
                  <p className="text-lg font-black uppercase tracking-tight text-white leading-none mb-2">
                    {toTitleCase(group.playerName)}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{group.payments.length} Dossiers Financiers</span>
                    {group.hasPending && (
                        <Badge className="bg-red-600 text-white border-none text-[8px] font-black uppercase tracking-widest px-2 animate-pulse">
                            <BellRing className="h-3 w-3 mr-1" /> Alertes Impayés
                        </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-400">
                {openCollapsibles[group.playerId] ? <ChevronDown className="h-6 w-6" /> : <ChevronRight className="h-6 w-6" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="bg-white rounded-b-[30px] border-t-4 border-[#B8F34A]">
                {renderPaymentTable(group.payments)}
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>

      <AlertDialog open={!!paymentToDelete} onOpenChange={() => setPaymentToDelete(null)}>
        <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-3xl font-black uppercase tracking-tighter italic text-red-600">Annulation Critique</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 font-bold text-base mt-4">
                Cette action va archiver définitivement ce dossier financier. L'historique des règlements sera conservé pour audit mais ne sera plus actif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-4">
            <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px]">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeletePayment} className="bg-red-600 hover:bg-red-700 text-white h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px]">
              Confirmer l'Archivage
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const FileFile = FileText;
