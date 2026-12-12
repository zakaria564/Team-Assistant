"use client";

import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { 
    Loader2, 
    Save, 
    Plus, 
    Trash2, 
    Settings2, 
    Calendar as CalendarIcon, 
    CheckCircle2, 
    AlertTriangle,
    Coins
} from "lucide-react";
import { useState, useEffect } from "react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

const playerCategories = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const formSchema = z.object({
  seasonName: z.string().min(1, "Saison requise"),
  registrationFee: z.coerce.number().min(0),
  monthlyFee: z.coerce.number().min(0),
  dueDay: z.coerce.number().min(1).max(28),
  startDate: z.string().min(1, "Date de début requise"),
  endDate: z.string().min(1, "Date de fin requise"),
  maleSection: z.object({ registration: z.coerce.number().min(0).optional(), monthly: z.coerce.number().min(0).optional() }),
  femaleSection: z.object({ registration: z.coerce.number().min(0).optional(), monthly: z.coerce.number().min(0).optional() }),
  categoryExceptions: z.array(z.object({ category: z.string(), registration: z.coerce.number().min(0), monthly: z.coerce.number().min(0) })),
  allowZeroPayment: z.boolean().default(true),
});

export function SeasonSettingsForm() {
  const [user] = useAuthState(auth);
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [activeSeason, setActiveSeason] = useState("2024-2025");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        seasonName: "2024-2025", registrationFee: 0, monthlyFee: 0, dueDay: 10, startDate: "2024-09-01", endDate: "2025-06-30",
        maleSection: { registration: 0, monthly: 0 }, femaleSection: { registration: 0, monthly: 0 },
        categoryExceptions: [], allowZeroPayment: true,
    }
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "categoryExceptions" });
  const [newEx, setNewEx] = useState({ category: "U7", registration: 0, monthly: 0 });

  useEffect(() => {
    const fetchSeasonData = async () => {
        if (!user) return;
        setLoadingData(true);
        try {
            const docSnap = await getDoc(doc(db, "clubs", user.uid, "seasonSettings", activeSeason));
            if (docSnap.exists()) form.reset(docSnap.data() as any);
            else form.reset({ seasonName: activeSeason, registrationFee: 0, monthlyFee: 0, dueDay: 10, startDate: `${activeSeason.split('-')[0]}-09-01`, endDate: `${activeSeason.split('-')[1]}-06-30`, maleSection: { registration: 0, monthly: 0 }, femaleSection: { registration: 0, monthly: 0 }, categoryExceptions: [], allowZeroPayment: true });
        } catch (e) { console.error(e); } finally { setLoadingData(false); }
    };
    fetchSeasonData();
  }, [user, activeSeason, form]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        await setDoc(doc(db, "clubs", user.uid, "seasonSettings", values.seasonName), { ...values, userId: user.uid, updatedAt: new Date() }, { merge: true });
        await setDoc(doc(db, "clubs", user.uid), { defaultRegistrationFee: values.registrationFee, defaultMonthlyFee: values.monthlyFee, currentSeason: values.seasonName }, { merge: true });
        toast({ title: `Tarifs ${values.seasonName} synchronisés.` });
    } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } finally { setLoading(false); }
  };

  if (loadingData) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <Card className="border-none shadow-2xl bg-card rounded-3xl md:rounded-[40px] overflow-hidden">
      <CardHeader className="p-6 md:p-8 border-b border-border">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
                <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0"><Settings2 className="h-5 w-5 md:h-6 md:w-6" /></div>
                <div><CardTitle className="text-lg md:text-xl font-black uppercase tracking-tighter italic leading-none">Tarifs par Saison</CardTitle><CardDescription className="text-[8px] md:text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-1 md:mt-2">Configuration des frais d'adhésion et cotisations.</CardDescription></div>
            </div>
            <Select value={activeSeason} onValueChange={setActiveSeason}><SelectTrigger className="w-full md:w-[180px] bg-background border-border h-11 md:h-12 rounded-xl md:rounded-2xl font-black italic text-xs md:text-sm"><SelectValue /></SelectTrigger><SelectContent>{["2024-2025", "2025-2026", "2026-2027"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        </div>
      </CardHeader>
      
      <CardContent className="p-6 md:p-8">
        <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 md:space-y-12">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 md:gap-6">
                <FormField control={form.control} name="registrationFee" render={({ field }) => (<FormItem><FormLabel className="text-[8px] md:text-[9px] font-black uppercase text-slate-500">Inscription (DH)</FormLabel><FormControl><Input type="number" {...field} className="h-11 md:h-12 bg-background border-border" /></FormControl></FormItem>)} />
                <FormField control={form.control} name="monthlyFee" render={({ field }) => (<FormItem><FormLabel className="text-[8px] md:text-[9px] font-black uppercase text-slate-500">Mensuel (DH)</FormLabel><FormControl><Input type="number" {...field} className="h-11 md:h-12 bg-background border-border" /></FormControl></FormItem>)} />
                <FormField control={form.control} name="dueDay" render={({ field }) => (<FormItem><FormLabel className="text-[8px] md:text-[9px] font-black uppercase text-slate-500">Échéance (Jour)</FormLabel><FormControl><Input type="number" {...field} className="h-11 md:h-12 bg-background border-border" /></FormControl></FormItem>)} />
                <FormField control={form.control} name="startDate" render={({ field }) => (<FormItem><FormLabel className="text-[8px] md:text-[9px] font-black uppercase text-slate-500">Début</FormLabel><FormControl><Input type="date" {...field} className="h-11 md:h-12 bg-background border-border text-[10px]" /></FormControl></FormItem>)} />
                <FormField control={form.control} name="endDate" render={({ field }) => (<FormItem><FormLabel className="text-[8px] md:text-[9px] font-black uppercase text-slate-500">Fin</FormLabel><FormControl><Input type="date" {...field} className="h-11 md:h-12 bg-background border-border text-[10px]" /></FormControl></FormItem>)} />
            </div>

            <div className="p-6 md:p-8 bg-muted/30 rounded-2xl md:rounded-[32px] border border-border space-y-6 md:space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
                    <div className="space-y-4 md:space-y-6">
                        <h4 className="text-[9px] md:text-[10px] font-black uppercase text-primary flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> Section Masculin</h4>
                        <div className="grid grid-cols-2 gap-3 md:gap-4">
                            <FormField control={form.control} name="maleSection.registration" render={({ field }) => (<FormItem><FormLabel className="text-[7px] md:text-[8px] font-bold uppercase text-slate-500">Inscr.</FormLabel><FormControl><Input type="number" {...field} className="h-9 md:h-10 bg-background border-border" /></FormControl></FormItem>)} />
                            <FormField control={form.control} name="maleSection.monthly" render={({ field }) => (<FormItem><FormLabel className="text-[7px] md:text-[8px] font-bold uppercase text-slate-500">Mens.</FormLabel><FormControl><Input type="number" {...field} className="h-9 md:h-10 bg-background border-border" /></FormControl></FormItem>)} />
                        </div>
                    </div>
                    <div className="space-y-4 md:space-y-6">
                        <h4 className="text-[9px] md:text-[10px] font-black uppercase text-pink-500 flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-pink-500" /> Section Féminin</h4>
                        <div className="grid grid-cols-2 gap-3 md:gap-4">
                            <FormField control={form.control} name="femaleSection.registration" render={({ field }) => (<FormItem><FormLabel className="text-[7px] md:text-[8px] font-bold uppercase text-slate-500">Inscr.</FormLabel><FormControl><Input type="number" {...field} className="h-9 md:h-10 bg-background border-border" /></FormControl></FormItem>)} />
                            <FormField control={form.control} name="femaleSection.monthly" render={({ field }) => (<FormItem><FormLabel className="text-[7px] md:text-[8px] font-bold uppercase text-slate-500">Mens.</FormLabel><FormControl><Input type="number" {...field} className="h-9 md:h-10 bg-background border-border" /></FormControl></FormItem>)} />
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-6">
                <h4 className="text-[9px] md:text-[10px] font-black uppercase text-foreground">Exceptions par Catégorie</h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 md:gap-4 items-end bg-muted/20 p-4 rounded-xl border border-border">
                    <div className="space-y-2"><FormLabel className="text-[8px] font-bold uppercase text-slate-500">Catégorie</FormLabel><Select value={newEx.category} onValueChange={(v) => setNewEx({...newEx, category: v})}><SelectTrigger className="h-10 bg-background border-border text-xs"><SelectValue /></SelectTrigger><SelectContent>{playerCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><FormLabel className="text-[8px] font-bold uppercase text-slate-500">Inscription</FormLabel><Input type="number" value={newEx.registration} onChange={(e) => setNewEx({...newEx, registration: parseFloat(e.target.value || "0")})} className="h-10 bg-background border-border" /></div>
                    <div className="space-y-2"><FormLabel className="text-[8px] font-bold uppercase text-slate-500">Mensuel</FormLabel><Input type="number" value={newEx.monthly} onChange={(e) => setNewEx({...newEx, monthly: parseFloat(e.target.value || "0")})} className="h-10 bg-background border-border" /></div>
                    <Button type="button" variant="outline" onClick={() => { if(!fields.some(f => f.category === newEx.category)) append({...newEx}); setNewEx({category: "U7", registration: 0, monthly: 0}); }} className="h-10 rounded-lg font-black uppercase text-[8px] md:text-[10px] bg-background border-primary text-primary hover:bg-primary/5">+ Ajouter</Button>
                </div>
                <div className="space-y-2">{fields.map((field, index) => (<div key={field.id} className="flex items-center justify-between p-3 md:p-4 bg-muted/30 rounded-xl md:rounded-2xl border border-border"><div className="flex items-center gap-4 md:gap-8"><span className="bg-primary/20 text-primary font-black uppercase text-[8px] md:text-[9px] px-2.5 py-1 rounded-full">{field.category}</span><div className="flex items-center gap-4 md:gap-6"><div className="flex flex-col"><span className="text-[7px] font-bold text-slate-500 uppercase">Inscr.</span><span className="text-xs md:text-sm font-black text-foreground">{field.registration} DH</span></div><div className="flex flex-col"><span className="text-[7px] font-bold text-slate-500 uppercase">Mens.</span><span className="text-xs md:text-sm font-black text-foreground">{field.monthly} DH</span></div></div></div><Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} className="text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg"><Trash2 className="h-4 w-4" /></Button></div>))}</div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl font-black uppercase text-[10px] md:text-sm tracking-tighter md:tracking-widest bg-primary hover:bg-[#A7E635] text-primary-foreground shadow-2xl transition-all">
                {loading ? <Loader2 className="h-5 w-5 md:h-6 md:w-6 animate-spin mr-3" /> : <Save className="h-5 w-5 md:h-6 md:w-6 mr-3" />}
                ENREGISTRER LA CONFIGURATION {activeSeason}
            </Button>
        </form></Form>
      </CardContent>
    </Card>
  );
}
