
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
import { Loader2, AlertCircle, CheckCircle2, AlertTriangle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, getDocs, query, addDoc, doc, updateDoc, arrayUnion, where, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { createNotification } from "@/lib/notifications";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuthState } from "react-firebase-hooks/auth";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import React from "react";

interface Player {
  id: string;
  name: string;
}

interface PaymentData {
    id: string;
    playerId: string;
    totalAmount: number;
    description: string;
    status: 'Payé' | 'Partiel' | 'En attente' | 'En retard';
    transactions: { amount: number; date: any; method: string; }[];
}

const paymentStatuses = ["Payé", "Partiel", "En attente", "En retard"];
const paymentMethods = ["Espèces", "Carte Bancaire", "Virement", "Chèque"];

function FormContent({ payment: initialPayment }: { payment?: PaymentData }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [players, setPlayers] = useState<Player[]>([]);
    const [loadingPlayers, setLoadingPlayers] = useState(true);
    const router = useRouter();
    const searchParams = useSearchParams();
    const isEditMode = !!initialPayment;

    const amountAlreadyPaid = useMemo(() => 
      isEditMode ? (initialPayment?.transactions || []).reduce((acc, t) => acc + (parseFloat(t.amount?.toString() || "0")), 0) : 0
    , [initialPayment, isEditMode]);

    const formSchema = z.object({
        playerId: z.string().min(1, "Le joueur est requis."),
        totalAmount: z.preprocess((val) => (val === "" || val === 0 ? undefined : val), z.coerce.number().min(0.01, "Montant requis.")),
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
                message: `Dépassement du solde (${remaining.toFixed(2)} MAD).`,
            });
        }
    });

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: isEditMode ? {
            playerId: initialPayment?.playerId,
            totalAmount: initialPayment?.totalAmount,
            description: initialPayment?.description,
            status: initialPayment?.status,
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
        } : {
            description: `Cotisation ${format(new Date(), "MMMM yyyy", { locale: fr })}`,
            playerId: searchParams.get('playerId') || "",
            totalAmount: undefined,
            status: "En attente",
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
        }
    });

    const watchTotal = form.watch("totalAmount");
    const watchNewAmount = form.watch("newTransactionAmount");

    useEffect(() => {
        const total = parseFloat(watchTotal?.toString() || "0");
        const newVal = parseFloat(watchNewAmount || "0");
        if (!watchTotal) return;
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
                setPlayers(playersSnap.docs.map(d => ({ id: d.id, name: d.data().name } as Player)).sort((a,b) => a.name.localeCompare(b.name)));
            } catch(e) { console.error(e); } finally { setLoadingPlayers(false); }
        };
        fetchInitialData();
    }, [user]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user) return;
        const newVal = parseFloat(values.newTransactionAmount || "0");
        setLoading(true);
        try {
            const trans = newVal > 0 ? { amount: newVal, date: new Date(), method: values.newTransactionMethod || "Espèces" } : null;
            let docId = initialPayment?.id;
            
            if (isEditMode && initialPayment) {
                const update: any = { totalAmount: values.totalAmount, status: values.status, description: values.description };
                if(trans) update.transactions = arrayUnion(trans);
                await updateDoc(doc(db, "payments", initialPayment.id), update);
            } else { 
                const res = await addDoc(collection(db, "payments"), {
                    userId: user.uid, playerId: values.playerId, totalAmount: values.totalAmount,
                    description: values.description, status: values.status, createdAt: new Date(),
                    transactions: trans ? [trans] : [],
                });
                docId = res.id;
            }

            const pInfo = players.find(p => p.id === values.playerId);
            await createNotification({
              userId: user.uid,
              title: values.status === 'Payé' ? "Cotisation Réglée" : "Versement Enregistré",
              message: `Paiement de ${newVal} MAD reçu pour ${pInfo?.name || 'un joueur'}. Statut: ${values.status}`,
              type: values.status === 'Payé' ? "success" : "warning",
              category: "finance",
              link: `/dashboard/payments/${docId}`
            });

            toast({ title: "Paiement enregistré" });
            router.push("/dashboard/payments");
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } finally { setLoading(false); }
    }
    
    const remainingBeforeEntry = Math.max(0, (parseFloat(watchTotal?.toString() || "0")) - amountAlreadyPaid);
    const entryValue = parseFloat(watchNewAmount || "0");
    const projectedRemaining = Math.max(0, remainingBeforeEntry - entryValue);

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-2xl mx-auto">
                 <FormField control={form.control} name="playerId" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Joueur</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isEditMode}>
                            <FormControl><SelectTrigger className="h-11"><SelectValue placeholder="Choisir un joueur..." /></SelectTrigger></FormControl>
                            <SelectContent>{players.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )} />
                <FormField control={form.control} name="totalAmount" render={({ field }) => (
                    <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">Total Dû (MAD)</FormLabel><FormControl><Input type="number" step="0.01" {...field} className="font-bold h-12" /></FormControl><FormMessage /></FormItem>
                )} />
                {remainingBeforeEntry > 0.01 && (
                    <div className="p-6 border-2 border-emerald-500/20 rounded-2xl space-y-5 bg-emerald-50/10 shadow-inner">
                        <div className="flex justify-between items-center">
                            <h4 className="font-black text-emerald-600 uppercase text-xs tracking-widest flex items-center gap-2"><AlertCircle className="h-4 w-4" /> Versement</h4>
                            <Badge variant="outline" className={cn("font-black text-sm px-3", projectedRemaining > 0.01 ? "text-red-600 border-red-200" : "text-emerald-600 border-emerald-200")}>
                                RESTE : {projectedRemaining.toFixed(2)} MAD
                            </Badge>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="newTransactionAmount" render={({ field }) => (
                                <FormItem><FormLabel className="font-black text-[10px] uppercase text-slate-500">Montant (MAD)</FormLabel><FormControl><Input type="number" step="0.01" {...field} className="font-black text-xl h-12" /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="newTransactionMethod" render={({ field }) => (
                                <FormItem><FormLabel className="font-black text-[10px] uppercase text-slate-500">Méthode</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-12"><SelectValue /></SelectTrigger></FormControl><SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select></FormItem>
                            )} />
                        </div>
                    </div>
                )}
                <Button type="submit" disabled={loading} className="w-full h-14 font-black uppercase text-lg shadow-2xl bg-[#111C2E] hover:bg-[#1B2A41] text-white">
                    {loading ? <Loader2 className="animate-spin h-6 w-6" /> : "Valider le paiement"}
                </Button>
            </form>
        </Form>
    );
}

export function AddPaymentForm(props: { payment?: PaymentData }) {
    return <Suspense fallback={<Loader2 className="animate-spin" />}><FormContent {...props} /></Suspense>;
}
