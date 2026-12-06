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
import { Loader2, AlertCircle, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, addDoc, doc, updateDoc, arrayUnion, where, runTransaction, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAuthState } from "react-firebase-hooks/auth";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";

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
        const remaining = Math.max(0, total - amountAlreadyPaid);
        if (newVal > (remaining + 0.01)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["newTransactionAmount"],
                message: `Le versement ne peut pas dépasser le solde restant de ${remaining.toFixed(2)} MAD.`,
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
                const transId = Math.random().toString(36).substring(7);
                const trans = newVal > 0 ? { 
                    id: transId,
                    amount: newVal, 
                    date: new Date(), 
                    method: values.newTransactionMethod || "Espèces" 
                } : null;

                if (isEditMode && initialSalary) {
                    const ref = doc(db, "salaries", initialSalary.id);
                    const freshSnap = await transaction.get(ref);
                    if (!freshSnap.exists()) throw new Error("Fiche introuvable.");
                    
                    const data = freshSnap.data();
                    const existingPaid = (data.transactions || []).reduce((acc: number, t: any) => acc + (parseFloat(t.amount?.toString() || "0")), 0);
                    
                    if (newVal > (data.totalAmount - existingPaid + 0.01)) {
                        throw new Error("Dépassement du salaire total détecté.");
                    }

                    transaction.update(ref, {
                        totalAmount: values.totalAmount,
                        status: values.status,
                        description: values.description,
                        transactions: trans ? arrayUnion(trans) : data.transactions,
                        updatedAt: serverTimestamp()
                    });
                } else {
                    const payRef = doc(collection(db, "salaries"));
                    transaction.set(payRef, {
                        userId: user.uid, 
                        coachId: values.coachId, 
                        totalAmount: values.totalAmount,
                        description: values.description, 
                        status: values.status, 
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        transactions: trans ? [trans] : [],
                    });
                }
            });
            
            toast({ title: "Opération validée et sécurisée" });
            router.push("/dashboard/salaries");
        } catch (e: any) { 
            console.error(e);
            toast({ variant: "destructive", title: "Échec transactionnel", description: e.message || "Erreur de sécurité des données." }); 
        } finally { setLoading(false); }
    }

    const remainingBeforeEntry = Math.max(0, (parseFloat(watchTotal?.toString() || "0")) - amountAlreadyPaid);
    const entryValue = parseFloat(watchNewAmount || "0");
    const projectedRemaining = Math.max(0, remainingBeforeEntry - entryValue);
    const isExceeding = entryValue > (remainingBeforeEntry + 0.01);

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-2xl mx-auto">
                <FormField control={form.control} name="coachId" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Sélectionner l'entraîneur</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isEditMode || loadingCoaches}>
                            <FormControl>
                                <SelectTrigger className="bg-background border-slate-200 h-11">
                                    <SelectValue placeholder={loadingCoaches ? "Chargement..." : "Choisir un membre..."} />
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
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Description (Période)</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ""} className="bg-background border-slate-200" /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
                <FormField control={form.control} name="totalAmount" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Salaire Brut Fixé (DH)</FormLabel>
                        <FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ""} placeholder="Ex: 5000.00" className="font-bold text-lg bg-background border-slate-200 h-12" /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />

                {isEditMode && (
                    <div className="bg-slate-50 p-4 rounded-xl border-2 border-dashed border-slate-200 flex justify-between items-center shadow-sm">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Montant déjà réglé</span>
                            <span className="text-base font-black text-primary italic">DÉJÀ VERSÉ</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xl font-black text-slate-900">{amountAlreadyPaid.toFixed(2)} DH</span>
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                        </div>
                    </div>
                )}

                {remainingBeforeEntry > 0.01 && (
                    <div className="p-6 border-2 border-primary/20 rounded-2xl space-y-5 bg-primary/5 shadow-inner">
                        <div className="flex justify-between items-center">
                            <h4 className="font-black text-primary uppercase text-xs tracking-widest flex items-center gap-2">
                                {isExceeding ? <AlertTriangle className="h-4 w-4 text-red-600" /> : <AlertCircle className="h-4 w-4" />} 
                                {isEditMode ? "Complément" : "Premier Versement"}
                            </h4>
                            <Badge variant="outline" className={cn(
                                "bg-white font-black text-sm px-3 py-1 shadow-sm uppercase tracking-tighter transition-colors",
                                isExceeding ? "text-red-600 border-red-600 animate-pulse bg-red-50" : projectedRemaining > 0.01 ? "text-red-600 border-red-200" : "text-green-600 border-green-200"
                            )}>
                                RESTE : {projectedRemaining.toFixed(2)} DH
                            </Badge>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="newTransactionAmount" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-slate-500">Montant (DH)</FormLabel>
                                    <FormControl><Input type="number" step="0.01" {...field} value={field.value || ""} placeholder={`Max ${remainingBeforeEntry.toFixed(2)}`} className={cn("font-black text-xl h-12 border-primary/30 focus:border-primary shadow-sm bg-background", isExceeding && "border-red-600 focus:ring-red-600")} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="newTransactionMethod" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-black text-[10px] uppercase text-slate-500">Méthode</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-12 font-bold shadow-sm bg-background border-slate-200"><SelectValue /></SelectTrigger></FormControl><SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select>
                                </FormItem>
                            )} />
                        </div>
                    </div>
                )}

                <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-black text-[10px] uppercase text-slate-500">Statut du dossier (Audit Actif)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled>
                            <FormControl>
                                <SelectTrigger className="bg-background border-slate-200 font-black tracking-widest text-xs h-10 border-2">
                                    <SelectValue />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>{paymentStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                        </Select>
                    </FormItem>
                )} />

                <Button type="submit" disabled={loading || loadingCoaches || isExceeding} className="w-full h-14 font-black uppercase tracking-[0.2em] text-lg shadow-2xl">
                    {loading ? <Loader2 className="animate-spin mr-3 h-6 w-6" /> : <><ShieldCheck className="mr-3 h-5 w-5" /> {isEditMode ? "Enregistrer Versement" : "Ouvrir Fiche de Paie"}</>}
                </Button>
            </form>
        </Form>
    );
}