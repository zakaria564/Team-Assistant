
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, Suspense, useMemo } from "react";
import { Loader2, DollarSign, ShieldCheck, History, CreditCard, Wallet, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, getDocs, query, doc, where, runTransaction, serverTimestamp, arrayUnion, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuthState } from "react-firebase-hooks/auth";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Separator } from "../ui/separator";
import { getNextSequence } from "@/lib/sequences";

interface Player {
  id: string;
  name: string;
  firstName?: string;
  photoUrl?: string;
  category?: string;
  lastRegistrationRef?: string;
}

interface PaymentRecord {
    playerId: string;
    type: string;
    status: string;
    description: string;
}

interface PaymentData {
    id: string;
    playerId: string;
    totalAmount: number;
    description: string;
    status: 'Payé' | 'Partiel' | 'En attente' | 'En retard';
    transactions: { id?: string; amount: number; date: any; method: string; }[];
    type: 'registration' | 'monthly';
    registrationRef?: string;
}

const paymentStatuses = ["Payé", "Partiel", "En attente", "En retard"];
const paymentMethods = ["Espèces", "Carte Bancaire", "Virement", "Chèque"];

function FormContent({ payment: initialPayment }: { payment?: PaymentData }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [players, setPlayers] = useState<Player[]>([]);
    const [allPayments, setAllPayments] = useState<PaymentRecord[]>([]);
    const [selectedPlayerInfo, setSelectedPlayerInfo] = useState<Player | null>(null);
    const [loadingPlayers, setLoadingPlayers] = useState(true);
    const router = useRouter();
    const searchParams = useSearchParams();
    const isEditMode = !!initialPayment;

    const amountAlreadyPaid = useMemo(() => 
      isEditMode ? (initialPayment?.transactions || []).reduce((acc, t) => acc + (parseFloat(t.amount?.toString() || "0")), 0) : 0
    , [initialPayment, isEditMode]);

    const formSchema = z.object({
        playerId: z.string().min(1, "Le joueur est requis."),
        type: z.enum(["registration", "monthly"]),
        totalAmount: z.preprocess((val) => (val === "" || val === 0 ? "" : val), z.coerce.number().min(0.01, "Montant requis.")),
        description: z.string().min(3, "La description est requise."),
        newTransactionAmount: z.coerce.string().optional().or(z.literal('')),
        newTransactionMethod: z.string().optional(),
        status: z.enum(["Payé", "Partiel", "En attente", "En retard"]),
        registrationRef: z.string().optional(),
    }).superRefine((data, ctx) => {
        const total = parseFloat(data.totalAmount?.toString() || "0");
        const newVal = parseFloat(data.newTransactionAmount || "0");
        
        if (isEditMode && total < (amountAlreadyPaid - 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["totalAmount"],
                message: `Le total ne peut être inférieur au déjà payé (${amountAlreadyPaid.toFixed(2)} DH).`,
            });
        }

        const remaining = Math.max(0, total - amountAlreadyPaid);
        if (newVal > (remaining + 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["newTransactionAmount"],
                message: `Dépassement du solde restant (${remaining.toFixed(2)} DH).`,
            });
        }
    });

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: isEditMode ? {
            playerId: initialPayment?.playerId,
            type: initialPayment?.type || "monthly",
            totalAmount: initialPayment?.totalAmount,
            description: initialPayment?.description,
            status: initialPayment?.status,
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
            registrationRef: initialPayment?.registrationRef || "",
        } : {
            description: "",
            type: "monthly",
            playerId: searchParams.get('playerId') || "",
            totalAmount: "" as any,
            status: "En attente",
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
            registrationRef: "",
        }
    });

    const watchType = form.watch("type");
    const watchTotal = form.watch("totalAmount");
    const watchNewAmount = form.watch("newTransactionAmount");
    const watchPlayerId = form.watch("playerId");

    useEffect(() => {
        if (!isEditMode && form.getValues('description') === "") {
            const dateStr = format(new Date(), "MMMM yyyy", { locale: fr });
            form.setValue('description', watchType === 'registration' ? `Adhésion Saison ${new Date().getFullYear()}` : `Cotisation ${dateStr}`);
        }
    }, [isEditMode, form, watchType]);

    useEffect(() => {
        if (watchPlayerId && players.length > 0) {
            const p = players.find(p => p.id === watchPlayerId);
            setSelectedPlayerInfo(p || null);
            if (p?.lastRegistrationRef && !form.getValues('registrationRef')) {
                form.setValue('registrationRef', p.lastRegistrationRef);
            }
        }
    }, [watchPlayerId, players, form]);

    useEffect(() => {
        const total = parseFloat(watchTotal?.toString() || "0");
        const newVal = parseFloat(watchNewAmount || "0");
        if (!watchTotal || watchTotal === "") return;
        const totalSettled = amountAlreadyPaid + newVal;
        const remaining = total - totalSettled;
        if (total > 0 && remaining < 0.01) form.setValue("status", "Payé");
        else if (totalSettled > 0) form.setValue("status", "Partiel");
        else form.setValue("status", "En attente");
    }, [watchTotal, watchNewAmount, amountAlreadyPaid, form]);

    useEffect(() => {
        const fetchInitialData = async () => {
            if (!user) return;
            setLoadingPlayers(true);
            try {
                const [playersSnap, paymentsSnap] = await Promise.all([
                    getDocs(query(collection(db, "players"), where("userId", "==", user.uid))),
                    getDocs(query(collection(db, "payments"), where("userId", "==", user.uid)))
                ]);
                
                setPlayers(playersSnap.docs.map(d => ({ id: d.id, ...d.data() } as Player)).sort((a,b) => (a.name || "").localeCompare(b.name || "")));
                setAllPayments(paymentsSnap.docs.map(d => d.data() as PaymentRecord));
            } catch(e) { console.error(e); } finally { setLoadingPlayers(false); }
        };
        fetchInitialData();
    }, [user]);

    const filteredPlayersForSelection = useMemo(() => {
        if (isEditMode) return players;
        
        return players.filter(player => {
            const playerPayments = allPayments.filter(p => p.playerId === player.id && p.type === watchType);
            if (watchType === 'registration') {
                return !playerPayments.some(p => p.status === 'Payé');
            } else {
                const currentMonth = format(new Date(), "MMMM", { locale: fr });
                return !playerPayments.some(p => p.description.toLowerCase().includes(currentMonth.toLowerCase()) && p.status === 'Payé');
            }
        });
    }, [players, allPayments, watchType, isEditMode]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user || loading) return;
        const newVal = parseFloat(values.newTransactionAmount || "0");
        setLoading(true);
        
        try {
            await runTransaction(db, async (transaction) => {
                const movementRefCode = await getNextSequence(transaction, user.uid, 'REC');
                const transId = Math.random().toString(36).substring(7);
                const trans = newVal > 0 ? { 
                    id: transId,
                    amount: newVal, 
                    date: new Date(), 
                    method: values.newTransactionMethod || "Espèces",
                    reference: movementRefCode
                } : null;

                if (isEditMode && initialPayment) {
                    const payRef = doc(db, "payments", initialPayment.id);
                    const freshSnap = await transaction.get(payRef);
                    if (!freshSnap.exists()) throw new Error("Document financier introuvable.");
                    
                    const data = freshSnap.data();
                    transaction.update(payRef, {
                        totalAmount: values.totalAmount,
                        status: values.status,
                        description: values.description,
                        transactions: trans ? arrayUnion(trans) : data.transactions,
                        registrationRef: values.registrationRef || data.registrationRef || "",
                        updatedAt: serverTimestamp()
                    });
                } else { 
                    const payRefCode = await getNextSequence(transaction, user.uid, 'PAY');
                    const payRef = doc(collection(db, "payments"));
                    transaction.set(payRef, {
                        userId: user.uid, 
                        playerId: values.playerId, 
                        totalAmount: values.totalAmount,
                        description: values.description, 
                        status: values.status, 
                        reference: payRefCode,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        type: values.type,
                        registrationRef: values.registrationRef || "",
                        transactions: trans ? [trans] : [],
                    });
                }
                
                if (trans) {
                    const movementRef = doc(collection(db, "financialMovements"));
                    transaction.set(movementRef, {
                        userId: user.uid,
                        relatedId: isEditMode ? initialPayment?.id : "new",
                        beneficiaryId: values.playerId,
                        beneficiaryName: selectedPlayerInfo ? `${selectedPlayerInfo.firstName} ${selectedPlayerInfo.name}` : "Joueur",
                        amount: newVal,
                        date: serverTimestamp(),
                        type: "payment",
                        method: values.newTransactionMethod,
                        reference: movementRefCode
                    });
                }
            });

            toast({ title: "Opération validée" });
            router.push("/dashboard/payments");
        } catch (e: any) { 
            console.error(e);
            toast({ variant: "destructive", title: "Échec de l'opération" }); 
        } finally { setLoading(false); }
    }
    
    const totalVal = parseFloat(watchTotal?.toString() || "0");
    const remainingBeforeEntry = Math.max(0, totalVal - amountAlreadyPaid);
    const entryValue = parseFloat(watchNewAmount || "0");
    const projectedRemaining = Math.max(0, remainingBeforeEntry - entryValue);

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 max-w-2xl mx-auto">
                 <div className="flex items-center gap-6 p-6 bg-secondary/50 rounded-3xl border-2 border-dashed border-border">
                    <Avatar className="h-20 w-20 border-4 border-background shadow-xl">
                        <AvatarImage src={selectedPlayerInfo?.photoUrl} />
                        <AvatarFallback className="text-2xl font-black bg-primary/20 text-primary">{selectedPlayerInfo?.name?.charAt(0) || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest leading-none">Bénéficiaire du règlement</p>
                        <h3 className="text-xl font-black uppercase italic tracking-tight pr-2">{selectedPlayerInfo ? `${selectedPlayerInfo.firstName} ${selectedPlayerInfo.name}` : 'Veuillez sélectionner un joueur'}</h3>
                        <div className="flex gap-2">
                            <Badge variant="outline" className="font-bold text-[10px] bg-background">{selectedPlayerInfo?.category || '---'}</Badge>
                            <Badge variant="outline" className="font-mono text-[9px] bg-background border-primary/20">INS: {form.watch('registrationRef') || '---'}</Badge>
                        </div>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="type" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Type de règlement</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""} disabled={isEditMode}>
                                <FormControl><SelectTrigger className="h-12 rounded-xl bg-background border-border"><SelectValue /></SelectTrigger></FormControl>
                                <SelectContent>
                                    <SelectItem value="registration">FRAIS D'INSCRIPTION</SelectItem>
                                    <SelectItem value="monthly">COTISATION MENSUELLE</SelectItem>
                                </SelectContent>
                            </Select>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="playerId" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Joueur à régulariser</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""} disabled={isEditMode}>
                                <FormControl><SelectTrigger className="h-12 rounded-xl bg-background border-border"><SelectValue placeholder={loadingPlayers ? "Chargement..." : "Sélectionner..."} /></SelectTrigger></FormControl>
                                <SelectContent>
                                    {filteredPlayersForSelection.length > 0 ? (
                                        filteredPlayersForSelection.map(p => (
                                            <SelectItem key={p.id} value={p.id}>
                                                <span className="pr-2">{p.firstName} {p.name}</span>
                                            </SelectItem>
                                        ))
                                    ) : (
                                        <SelectItem value="none" disabled>Tous les comptes sont à jour</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )} />
                 </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="description" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Description / Période</FormLabel>
                            <FormControl><Input {...field} value={field.value || ""} className="bg-background border-border h-12" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="registrationRef" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Réf. Inscription (Facultatif)</FormLabel>
                            <FormControl><Input {...field} value={field.value || ""} className="bg-background border-border h-12 font-mono text-xs" /></FormControl>
                        </FormItem>
                    )} />
                </div>

                <FormField control={form.control} name="totalAmount" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Montant Total Fixé (DH)</FormLabel>
                        <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} className="font-black text-2xl bg-background border-border h-16 shadow-inner" /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />

                {isEditMode && initialPayment?.transactions && initialPayment.transactions.length > 0 && (
                    <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><History className="h-4 w-4" /> Historique des versements</h4>
                        <div className="space-y-2">
                            {initialPayment.transactions.map((t, idx) => (
                                <div key={idx} className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-600"><CheckCircle2 className="h-4 w-4" /></div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-foreground italic">{t.amount.toFixed(2)} DH</p>
                                            <p className="text-[8px] font-bold text-muted-foreground uppercase">{t.method} • {t.date?.seconds ? format(new Date(t.date.seconds * 1000), "dd/MM/yyyy") : 'N/A'}</p>
                                            <p className="text-[7px] font-mono text-slate-400">REF: {t.reference || '---'}</p>
                                        </div>
                                    </div>
                                    <Badge className="bg-emerald-500/20 text-emerald-600 border-none text-[8px] font-black">ENCAISSÉ</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {remainingBeforeEntry > 0.01 && (
                    <div className="p-8 border-2 border-primary/20 rounded-[32px] space-y-6 bg-primary/5 shadow-inner">
                        <div className="flex justify-between items-center">
                            <h4 className="font-black text-primary uppercase text-xs tracking-widest flex items-center gap-2">
                                <DollarSign className="h-5 w-5" /> Encaisser Nouveau Versement
                            </h4>
                            <div className="text-right">
                                <p className="text-[9px] font-bold text-muted-foreground uppercase">Solde après opération</p>
                                <p className={cn("text-xl font-black italic", projectedRemaining > 0 ? "text-destructive" : "text-emerald-600")}>
                                    {projectedRemaining.toFixed(2)} DH
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="newTransactionAmount" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-muted-foreground">Montant (DH)</FormLabel>
                                    <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} className="h-14 rounded-2xl bg-background border-2 border-primary/30 focus:border-primary font-black text-2xl shadow-xl" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="newTransactionMethod" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-muted-foreground">Mode de règlement</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value || ""}>
                                        <FormControl><SelectTrigger className="h-14 rounded-2xl bg-background font-bold border-border"><SelectValue /></SelectTrigger></FormControl>
                                        <SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                                    </Select>
                                </FormItem>
                            )} />
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between p-6 bg-card rounded-[24px] border border-border border-b-4 border-b-primary shadow-2xl">
                    <div className="space-y-1">
                        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em]">STATUT PRÉVISIONNEL</p>
                        <Badge className={cn("text-xs font-black uppercase px-4", getBadgeClass(form.watch('status')))}>
                            {form.watch('status')}
                        </Badge>
                    </div>
                    <Button type="submit" disabled={loading} className="h-14 px-10 rounded-2xl font-black uppercase text-[10px] md:text-sm tracking-tighter md:tracking-widest bg-primary hover:bg-[#A7E635] text-[#101B2B] shadow-2xl transition-all active:scale-95">
                        {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <><ShieldCheck className="mr-3 h-5 w-5" /> Enregistrer le dossier</>}
                    </Button>
                </div>
            </form>
        </Form>
    );
}

export function AddPaymentForm(props: { payment?: PaymentData }) {
    return <Suspense fallback={<div className="py-20 flex flex-col items-center gap-4"><Loader2 className="animate-spin h-8 w-8 text-primary" /><p className="text-[10px] font-black uppercase text-slate-500">Flux sécurisé...</p></div>}><FormContent {...props} /></Suspense>;
}

const getBadgeClass = (status?: string) => {
     switch (status) {
        case 'Payé': return 'bg-emerald-500/20 text-emerald-600 border-none';
        case 'Partiel': return 'bg-orange-500/20 text-orange-600 border-none';
        case 'En attente': 
        case 'Non payé': return 'bg-slate-500/20 text-slate-500 border-none';
        case 'En retard': return 'bg-red-500/20 text-red-600 border-none';
        default: return '';
    }
};
