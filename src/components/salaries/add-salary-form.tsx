
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useMemo } from "react";
import { Loader2, AlertCircle, CheckCircle2, ShieldCheck, History } from "lucide-react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, doc, arrayUnion, where, runTransaction, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuthState } from "react-firebase-hooks/auth";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import { getNextSequence } from "@/lib/sequences";

interface Coach {
  id: string;
  name: string;
}

interface SalaryData {
    id: string;
    coachId: string;
    totalAmount: number;
    description: string;
    status: 'Payé' | 'Partiel' | 'En attente' | 'En retard';
    transactions: { amount: number; date: any; method: string; }[];
}

const paymentStatuses = ["Payé", "Partiel", "En attente", "En retard"];
const paymentMethods = ["Espèces", "Virement", "Chèque"];

export function AddSalaryForm({ salary: initialSalary }: { salary?: SalaryData }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [coaches, setCoaches] = useState<Coach[]>([]);
    const [loadingCoaches, setLoadingCoaches] = useState(true);
    const router = useRouter();
    const isEditMode = !!initialSalary;

    const amountAlreadyPaid = useMemo(() => 
      isEditMode ? (initialSalary?.transactions || []).reduce((acc, t) => acc + (parseFloat(t.amount?.toString() || "0")), 0) : 0
    , [initialSalary, isEditMode]);

    const formSchema = z.object({
        coachId: z.string().min(1, "L'entraîneur est requis."),
        totalAmount: z.preprocess((val) => (val === "" || val === 0 ? "" : val), z.coerce.number().min(0.01, "Montant requis.")),
        description: z.string().min(3, "La description est requise."),
        newTransactionAmount: z.coerce.string().optional().or(z.literal('')),
        newTransactionMethod: z.string().optional(),
        status: z.enum(["Payé", "Partiel", "En attente", "En retard"]),
    }).superRefine((data, ctx) => {
        const total = parseFloat(data.totalAmount?.toString() || "0");
        const newVal = parseFloat(data.newTransactionAmount || "0");
        
        if (isEditMode && total < (amountAlreadyPaid - 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["totalAmount"],
                message: `Le montant total ne peut être inférieur au déjà versé (${amountAlreadyPaid.toFixed(2)} DH).`,
            });
        }

        const remaining = Math.max(0, total - amountAlreadyPaid);
        if (newVal > (remaining + 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["newTransactionAmount"],
                message: `Le versement dépasse le solde restant (${remaining.toFixed(2)} DH).`,
            });
        }
    });

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: isEditMode ? {
            coachId: initialSalary?.coachId,
            totalAmount: initialSalary?.totalAmount,
            description: initialSalary?.description,
            status: initialSalary?.status,
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
        } : {
            description: "",
            coachId: "",
            totalAmount: "" as any,
            status: "En attente",
            newTransactionAmount: "",
            newTransactionMethod: "Espèces",
        }
    });

    useEffect(() => {
        if (!isEditMode && form.getValues('description') === "") {
            form.setValue('description', `Salaire ${format(new Date(), "MMMM yyyy", { locale: fr })}`);
        }
    }, [isEditMode, form]);

    const watchTotal = form.watch("totalAmount");
    const watchNewAmount = form.watch("newTransactionAmount");

    useEffect(() => {
        const total = parseFloat(watchTotal?.toString() || "0");
        const newVal = parseFloat(watchNewAmount || "0");
        if (!watchTotal || watchTotal === "") return;
        const totalSettled = amountAlreadyPaid + newVal;
        const remaining = total - totalSettled;
        if (total > 0 && remaining < 0.01) { form.setValue("status", "Payé"); }
        else if (totalSettled > 0) { form.setValue("status", "Partiel"); }
        else { form.setValue("status", "En attente"); }
    }, [watchTotal, watchNewAmount, amountAlreadyPaid, form]);

    useEffect(() => {
        const fetchInitialData = async () => {
            if (!user) return;
            setLoadingCoaches(true);
            try {
                const coachesSnap = await getDocs(query(collection(db, "coaches"), where("userId", "==", user.uid)));
                const allCoaches = coachesSnap.docs.map(d => ({ id: d.id, name: d.data().name } as Coach));
                setCoaches(allCoaches.sort((a,b) => a.name.localeCompare(b.name)));
            } catch (error) { console.error(error); } finally { setLoadingCoaches(false); }
        };
        fetchInitialData();
    }, [user]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user || loading) return;
        const newVal = parseFloat(values.newTransactionAmount || "0");
        setLoading(true);
        try {
            await runTransaction(db, async (transaction) => {
                const movementRefCode = await getNextSequence(transaction, user.uid, 'DEP');
                const transId = Math.random().toString(36).substring(7);
                const trans = newVal > 0 ? { 
                    id: transId,
                    amount: newVal, 
                    date: new Date(), 
                    method: values.newTransactionMethod || "Espèces",
                    reference: movementRefCode
                } : null;

                if (isEditMode && initialSalary) {
                    const ref = doc(db, "salaries", initialSalary.id);
                    const freshSnap = await transaction.get(ref);
                    if (!freshSnap.exists()) throw new Error("Fiche introuvable.");
                    
                    const data = freshSnap.data();
                    transaction.update(ref, {
                        totalAmount: values.totalAmount,
                        status: values.status,
                        description: values.description,
                        transactions: trans ? arrayUnion(trans) : data.transactions,
                        updatedAt: serverTimestamp()
                    });
                } else {
                    const payRefCode = await getNextSequence(transaction, user.uid, 'PAY');
                    const payRef = doc(collection(db, "salaries"));
                    transaction.set(payRef, {
                        userId: user.uid, 
                        coachId: values.coachId, 
                        totalAmount: values.totalAmount,
                        description: values.description, 
                        status: values.status, 
                        reference: payRefCode,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        transactions: trans ? [trans] : [],
                    });
                }

                if (trans) {
                    const movementRef = doc(collection(db, "financialMovements"));
                    const coachName = coaches.find(c => c.id === values.coachId)?.name || "Staff";
                    transaction.set(movementRef, {
                        userId: user.uid,
                        relatedId: isEditMode ? initialSalary?.id : "new",
                        beneficiaryName: coachName,
                        amount: newVal,
                        date: serverTimestamp(),
                        type: "payment",
                        method: values.newTransactionMethod,
                        reference: movementRefCode
                    });
                }
            });
            
            toast({ title: "Enregistré" });
            router.push("/dashboard/salaries");
        } catch (e: any) { 
            console.error(e);
            toast({ variant: "destructive", title: "Erreur" }); 
        } finally { setLoading(false); }
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-2xl mx-auto bg-background p-6 rounded-3xl">
                <FormField control={form.control} name="coachId" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Entraîneur</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isEditMode || loadingCoaches}>
                            <FormControl>
                                <SelectTrigger className="bg-background border-border h-11">
                                    <SelectValue placeholder={loadingCoaches ? "Chargement..." : "Choisir..."} />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {coaches.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Description</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ""} className="bg-background border-border" /></FormControl>
                    </FormItem>
                )} />
                <FormField control={form.control} name="totalAmount" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Montant Fixé (DH)</FormLabel>
                        <FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ""} className="font-bold text-lg bg-background border-border h-12" /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />

                {isEditMode && (
                    <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><History className="h-4 w-4" /> Historique</h4>
                        <div className="bg-secondary p-4 rounded-xl border border-border flex justify-between items-center">
                            <span className="text-[10px] font-black text-muted-foreground uppercase">Déjà versé</span>
                            <div className="flex items-center gap-2">
                                <span className="text-xl font-black">{amountAlreadyPaid.toFixed(2)} DH</span>
                                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                            </div>
                        </div>
                    </div>
                )}

                {remainingBeforeEntry > 0.01 && (
                    <div className="p-6 border-2 border-primary/20 rounded-2xl space-y-5 bg-primary/5 shadow-inner">
                        <div className="flex justify-between items-center">
                            <h4 className="font-black text-primary uppercase text-xs tracking-widest flex items-center gap-2">
                                <AlertCircle className="h-4 w-4" /> Nouveau Versement
                            </h4>
                            <div className="text-right">
                                <p className="text-[9px] font-bold text-muted-foreground uppercase">Solde restant</p>
                                <p className={cn("text-xl font-black italic", projectedRemaining > 0 ? "text-destructive" : "text-emerald-600")}>
                                    {projectedRemaining.toFixed(2)} DH
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="newTransactionAmount" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-muted-foreground">Montant (DH)</FormLabel>
                                    <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} className="font-black text-xl h-12 border-primary/30 bg-background" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="newTransactionMethod" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-muted-foreground">Méthode</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-12 font-bold bg-background border-border"><SelectValue /></SelectTrigger></FormControl><SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select>
                                </FormItem>
                            )} />
                        </div>
                    </div>
                )}

                <Button type="submit" disabled={loading || loadingCoaches} className="w-full h-14 font-black uppercase text-primary-foreground bg-primary hover:bg-primary/90 rounded-2xl shadow-xl">
                    {loading ? <Loader2 className="animate-spin mr-3 h-6 w-6" /> : <><ShieldCheck className="mr-3 h-5 w-5" /> Enregistrer la fiche</>}
                </Button>
            </form>
        </Form>
    );
}
