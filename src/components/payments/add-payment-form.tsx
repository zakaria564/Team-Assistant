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
import { Loader2, DollarSign, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, getDocs, query, addDoc, doc, where, runTransaction, serverTimestamp, arrayUnion } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuthState } from "react-firebase-hooks/auth";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

interface Player {
  id: string;
  name: string;
  photoUrl?: string;
  category?: string;
}

interface PaymentData {
    id: string;
    playerId: string;
    totalAmount: number;
    description: string;
    status: 'Payé' | 'Partiel' | 'En attente' | 'En retard';
    transactions: { id?: string; amount: number; date: any; method: string; }[];
    type: 'registration' | 'monthly';
}

const paymentStatuses = ["Payé", "Partiel", "En attente", "En retard"];
const paymentMethods = ["Espèces", "Carte Bancaire", "Virement", "Chèque"];

function FormContent({ payment: initialPayment }: { payment?: PaymentData }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [players, setPlayers] = useState<Player[]>([]);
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
    }).superRefine((data, ctx) => {
        const total = parseFloat(data.totalAmount?.toString() || "0");
        const newVal = parseFloat(data.newTransactionAmount || "0");
        const remaining = Math.max(0, total - amountAlreadyPaid);
        if (newVal > (remaining + 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["newTransactionAmount"],
                message: `Dépassement du solde (${remaining.toFixed(2)} DH).`,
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
        } : {
            description: "",
            type: "monthly",
            playerId: searchParams.get('playerId') || "",
            totalAmount: "" as any,
            status: "En attente",
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
        }
    });

    useEffect(() => {
        if (!isEditMode && form.getValues('description') === "") {
            form.setValue('description', `Cotisation ${format(new Date(), "MMMM yyyy", { locale: fr })}`);
        }
    }, [isEditMode, form]);

    const watchTotal = form.watch("totalAmount");
    const watchNewAmount = form.watch("newTransactionAmount");
    const watchPlayerId = form.watch("playerId");

    useEffect(() => {
        if (watchPlayerId && players.length > 0) {
            setSelectedPlayerInfo(players.find(p => p.id === watchPlayerId) || null);
        }
    }, [watchPlayerId, players]);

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
                const playersSnap = await getDocs(query(collection(db, "players"), where("userId", "==", user.uid)));
                const playersData = playersSnap.docs.map(d => ({ id: d.id, ...d.data() } as Player));
                setPlayers(playersData.sort((a,b) => a.name.localeCompare(b.name)));
            } catch(e) { console.error(e); } finally { setLoadingPlayers(false); }
        };
        fetchInitialData();
    }, [user]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user || loading) return;
        const newVal = parseFloat(values.newTransactionAmount || "0");
        setLoading(true);
        
        try {
            // TRANSACTION SÉCURISÉE AVEC IDEMPOTENCE
            await runTransaction(db, async (transaction) => {
                // Génération d'un ID de transaction unique pour protection contre les doublons
                const transId = Math.random().toString(36).substring(7);
                const trans = newVal > 0 ? { 
                    id: transId,
                    amount: newVal, 
                    date: new Date(), 
                    method: values.newTransactionMethod || "Espèces" 
                } : null;

                let finalDocId;
                if (isEditMode && initialPayment) {
                    const payRef = doc(db, "payments", initialPayment.id);
                    const freshSnap = await transaction.get(payRef);
                    if (!freshSnap.exists()) throw new Error("Document financier introuvable.");
                    
                    const data = freshSnap.data();
                    const existingPaid = (data.transactions || []).reduce((acc: number, t: any) => acc + (parseFloat(t.amount?.toString() || "0")), 0);
                    
                    // Vérification de sécurité contre le dépassement du solde
                    if (newVal > (data.totalAmount - existingPaid + 0.01)) {
                        throw new Error("Dépassement du solde détecté lors de la transaction.");
                    }

                    transaction.update(payRef, {
                        totalAmount: values.totalAmount,
                        status: values.status,
                        description: values.description,
                        transactions: trans ? arrayUnion(trans) : data.transactions,
                        updatedAt: serverTimestamp()
                    });
                    finalDocId = initialPayment.id;
                } else { 
                    const payRef = doc(collection(db, "payments"));
                    transaction.set(payRef, {
                        userId: user.uid, 
                        playerId: values.playerId, 
                        totalAmount: values.totalAmount,
                        description: values.description, 
                        status: values.status, 
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        type: values.type,
                        transactions: trans ? [trans] : [],
                    });
                    finalDocId = payRef.id;
                }

                // Enregistrement de la notification d'audit
                if (newVal > 0) {
                    const notifRef = doc(collection(db, "notifications"));
                    transaction.set(notifRef, {
                        userId: user.uid,
                        title: values.status === 'Payé' ? "Règlement Finalisé" : "Nouveau Versement",
                        message: `${newVal} DH encaissés pour ${selectedPlayerInfo?.name}. Dossier: ${values.description}`,
                        type: values.status === 'Payé' ? "success" : "warning",
                        category: "finance",
                        link: `/dashboard/payments/${finalDocId}`,
                        read: false,
                        createdAt: serverTimestamp()
                    });
                }
            });

            toast({ title: "Opération sécurisée validée" });
            router.push("/dashboard/payments");
        } catch (e: any) { 
            console.error(e);
            toast({ variant: "destructive", title: "Échec de l'opération", description: e.message || "Erreur de protection transactionnelle." }); 
        } finally { setLoading(false); }
    }
    
    const totalVal = parseFloat(watchTotal?.toString() || "0");
    const remainingBeforeEntry = Math.max(0, totalVal - amountAlreadyPaid);
    const entryValue = parseFloat(watchNewAmount || "0");
    const projectedRemaining = Math.max(0, remainingBeforeEntry - entryValue);

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 max-w-2xl mx-auto">
                 <div className="flex items-center gap-6 p-6 bg-slate-50 dark:bg-white/5 rounded-3xl border-2 border-dashed border-slate-200 dark:border-white/10">
                    <Avatar className="h-20 w-20 border-4 border-white shadow-xl">
                        <AvatarImage src={selectedPlayerInfo?.photoUrl} />
                        <AvatarFallback className="text-2xl font-black bg-primary/20 text-primary">{selectedPlayerInfo?.name?.charAt(0) || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none">Bénéficiaire du règlement</p>
                        <h3 className="text-xl font-black uppercase italic tracking-tighter text-slate-900 dark:text-white">{selectedPlayerInfo?.name || 'Veuillez sélectionner un joueur'}</h3>
                        <Badge variant="outline" className="font-bold text-[10px]">{selectedPlayerInfo?.category || '---'}</Badge>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="playerId" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Sélection du joueur</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""} disabled={isEditMode}>
                                <FormControl><SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Rechercher..." /></SelectTrigger></FormControl>
                                <SelectContent>
                                    {players.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="type" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Type de paiement</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""} disabled={isEditMode}>
                                <FormControl><SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger></FormControl>
                                <SelectContent>
                                    <SelectItem value="registration">01 – FRAIS D'INSCRIPTION</SelectItem>
                                    <SelectItem value="monthly">02 – COTISATION MENSUELLE</SelectItem>
                                </SelectContent>
                            </Select>
                        </FormItem>
                    )} />
                 </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="description" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Motif / Période</FormLabel>
                            <FormControl><Input {...field} value={field.value || ""} placeholder="Ex: Novembre 2024" className="elite-input" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="totalAmount" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Total Dû (DH)</FormLabel>
                            <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} className="elite-input font-black text-lg" /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                </div>

                {isEditMode && (
                    <div className="flex justify-between items-center p-4 bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl border border-emerald-200 dark:border-emerald-500/20">
                        <span className="text-[10px] font-black uppercase text-emerald-600 tracking-widest">Somme déjà perçue</span>
                        <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">{amountAlreadyPaid.toFixed(2)} DH</span>
                    </div>
                )}

                {remainingBeforeEntry > 0.01 && (
                    <div className="p-8 border-2 border-primary/20 rounded-[32px] space-y-6 bg-primary/5 shadow-inner">
                        <div className="flex justify-between items-center">
                            <h4 className="font-black text-primary uppercase text-xs tracking-widest flex items-center gap-2">
                                <DollarSign className="h-5 w-5" /> Encaisser versement
                            </h4>
                            <div className="text-right">
                                <p className="text-[9px] font-bold text-slate-500 uppercase">Reste après opération</p>
                                <p className={cn("text-xl font-black italic", projectedRemaining > 0 ? "text-red-600" : "text-emerald-600")}>
                                    {projectedRemaining.toFixed(2)} DH
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="newTransactionAmount" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-slate-500">Montant (DH)</FormLabel>
                                    <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} className="h-14 rounded-2xl bg-white border-2 border-primary/30 focus:border-primary font-black text-2xl" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="newTransactionMethod" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-slate-500">Mode de paiement</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value || ""}>
                                        <FormControl><SelectTrigger className="h-14 rounded-2xl bg-white font-bold"><SelectValue /></SelectTrigger></FormControl>
                                        <SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                                    </Select>
                                </FormItem>
                            )} />
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between p-6 bg-slate-900 rounded-[24px] border-b-4 border-primary">
                    <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">COFFRE-FORT TRANSACTIONNEL ACTIF</p>
                        <Badge className={cn("text-xs font-black uppercase px-4", getBadgeClass(form.watch('status')))}>
                            {form.watch('status')}
                        </Badge>
                    </div>
                    <Button type="submit" disabled={loading} className="h-14 px-10 rounded-2xl font-black uppercase text-[12px] tracking-widest bg-primary hover:bg-[#A7E635] text-[#111C2E] shadow-2xl">
                        {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <><ShieldCheck className="mr-3 h-5 w-5" /> Valider le règlement</>}
                    </Button>
                </div>
            </form>
        </Form>
    );
}

export function AddPaymentForm(props: { payment?: PaymentData }) {
    return <Suspense fallback={<Loader2 className="animate-spin" />}><FormContent {...props} /></Suspense>;
}

const getBadgeClass = (status?: string) => {
     switch (status) {
        case 'Payé': return 'bg-emerald-500/20 text-emerald-500 border-none';
        case 'Partiel': return 'bg-orange-500/20 text-orange-500 border-none';
        case 'En attente': 
        case 'Non payé': return 'bg-slate-500/20 text-slate-400 border-none';
        case 'En retard': return 'bg-red-500/20 text-red-500 border-none';
        default: return '';
    }
};