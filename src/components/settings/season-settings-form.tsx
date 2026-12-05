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
  
  maleSection: z.object({
    registration: z.coerce.number().min(0).optional(),
    monthly: z.coerce.number().min(0).optional(),
  }),
  femaleSection: z.object({
    registration: z.coerce.number().min(0).optional(),
    monthly: z.coerce.number().min(0).optional(),
  }),

  categoryExceptions: z.array(z.object({
    category: z.string(),
    registration: z.coerce.number().min(0),
    monthly: z.coerce.number().min(0),
  })),

  allowZeroPayment: z.boolean().default(true),
});

export function SeasonSettingsForm() {
  const [user] = useAuthState(auth);
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [activeSeason, setActiveSeason] = useState("2026-2027");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        seasonName: "2026-2027",
        registrationFee: 0,
        monthlyFee: 0,
        dueDay: 10,
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        maleSection: { registration: 0, monthly: 0 },
        femaleSection: { registration: 0, monthly: 0 },
        categoryExceptions: [],
        allowZeroPayment: true,
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "categoryExceptions"
  });

  const [newEx, setNewEx] = useState({ category: "U7", registration: 0, monthly: 0 });

  useEffect(() => {
    const fetchSeasonData = async () => {
        if (!user) return;
        setLoadingData(true);
        try {
            const seasonDocRef = doc(db, "clubs", user.uid, "seasonSettings", activeSeason);
            const docSnap = await getDoc(seasonDocRef);
            if (docSnap.exists()) {
                form.reset(docSnap.data() as any);
            } else {
                // Suggérer des valeurs par défaut si vide
                form.reset({
                    seasonName: activeSeason,
                    registrationFee: 0,
                    monthlyFee: 0,
                    dueDay: 10,
                    startDate: `${activeSeason.split('-')[0]}-09-01`,
                    endDate: `${activeSeason.split('-')[1]}-06-30`,
                    maleSection: { registration: 0, monthly: 0 },
                    femaleSection: { registration: 0, monthly: 0 },
                    categoryExceptions: [],
                    allowZeroPayment: true,
                });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoadingData(false);
        }
    };
    fetchSeasonData();
  }, [user, activeSeason, form]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        const seasonDocRef = doc(db, "clubs", user.uid, "seasonSettings", values.seasonName);
        await setDoc(seasonDocRef, { 
            ...values, 
            userId: user.uid, 
            updatedAt: new Date() 
        }, { merge: true });
        
        // Mettre à jour aussi le club doc pour les tarifs globaux par défaut (compatibilité)
        const clubDocRef = doc(db, "clubs", user.uid);
        await setDoc(clubDocRef, {
            defaultRegistrationFee: values.registrationFee,
            defaultMonthlyFee: values.monthlyFee,
            currentSeason: values.seasonName
        }, { merge: true });

        toast({ title: `Tarifs ${values.seasonName} enregistrés !` });
    } catch (error) {
        toast({ variant: "destructive", title: "Erreur d'enregistrement" });
    } finally {
        setLoading(false);
    }
  };

  const handleAddException = () => {
      if (fields.some(f => f.category === newEx.category)) {
          toast({ variant: "destructive", title: "Catégorie déjà présente" });
          return;
      }
      append({ ...newEx });
      setNewEx({ category: "U7", registration: 0, monthly: 0 });
  };

  if (loadingData) {
      return (
          <div className="flex flex-col items-center justify-center h-64 bg-[#111C2E] rounded-[40px] border border-white/5">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Chargement de la configuration...</p>
          </div>
      );
  }

  return (
    <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] overflow-hidden">
      <CardHeader className="p-8 border-b border-white/5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Settings2 className="h-6 w-6" />
                </div>
                <div>
                    <CardTitle className="text-xl font-black uppercase tracking-tighter italic text-white leading-none">
                        Configuration Financière & Tarifs par Saison
                    </CardTitle>
                    <CardDescription className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-2">
                        Définissez séparément les frais d'inscription et les cotisations mensuelles par saison, section et catégorie.
                    </CardDescription>
                </div>
            </div>
            <Select value={activeSeason} onValueChange={setActiveSeason}>
                <SelectTrigger className="w-[180px] bg-[#0B1220] border-white/5 h-12 rounded-2xl font-black italic text-sm text-white">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                    <SelectItem value="2024-2025">2024-2025</SelectItem>
                    <SelectItem value="2025-2026">2025-2026</SelectItem>
                    <SelectItem value="2026-2027">2026-2027</SelectItem>
                    <SelectItem value="2027-2028">2027-2028</SelectItem>
                </SelectContent>
            </Select>
        </div>
      </CardHeader>
      
      <CardContent className="p-8">
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
                {/* LIGNE 1 : Tarifs de base */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    <FormField control={form.control} name="registrationFee" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Frais d'inscription (DH)</FormLabel>
                            <FormControl><Input type="number" {...field} className="elite-input bg-[#0B1220] border-white/5 h-14" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="monthlyFee" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Cotisation Mensuelle (DH)</FormLabel>
                            <FormControl><Input type="number" {...field} className="elite-input bg-[#0B1220] border-white/5 h-14" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="dueDay" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Jour d'échéance (1-28)</FormLabel>
                            <FormControl><Input type="number" {...field} className="elite-input bg-[#0B1220] border-white/5 h-14" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="startDate" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Début de Saison</FormLabel>
                            <FormControl><Input type="date" {...field} className="elite-input bg-[#0B1220] border-white/5 h-14 font-mono" /></FormControl>
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="endDate" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Fin de Saison</FormLabel>
                            <FormControl><Input type="date" {...field} className="elite-input bg-[#0B1220] border-white/5 h-14 font-mono" /></FormControl>
                        </FormItem>
                    )} />
                </div>

                {/* BLOC : Tarifs par Section */}
                <div className="p-8 bg-white/5 rounded-[32px] border border-white/5 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                        {/* Section Masculin */}
                        <div className="space-y-6">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary flex items-center gap-2">
                                <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                                Tarif Spécifique Section Masculin (Optionnel)
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="maleSection.registration" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Inscription (DH)</FormLabel>
                                        <FormControl><Input type="number" {...field} className="h-11 rounded-xl bg-[#0B1220] border-white/5" /></FormControl>
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="maleSection.monthly" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Mensuel (DH)</FormLabel>
                                        <FormControl><Input type="number" {...field} className="h-11 rounded-xl bg-[#0B1220] border-white/5" /></FormControl>
                                    </FormItem>
                                )} />
                            </div>
                        </div>
                        {/* Section Féminin */}
                        <div className="space-y-6">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-pink-500 flex items-center gap-2">
                                <div className="h-1.5 w-1.5 rounded-full bg-pink-500" />
                                Tarif Spécifique Section Féminin (Optionnel)
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="femaleSection.registration" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Inscription (DH)</FormLabel>
                                        <FormControl><Input type="number" {...field} className="h-11 rounded-xl bg-[#0B1220] border-white/5" /></FormControl>
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="femaleSection.monthly" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Mensuel (DH)</FormLabel>
                                        <FormControl><Input type="number" {...field} className="h-11 rounded-xl bg-[#0B1220] border-white/5 focus-visible:ring-primary" /></FormControl>
                                    </FormItem>
                                )} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* BLOC : Exceptions par Catégorie */}
                <div className="space-y-6">
                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Exceptions par Catégorie Sportive (Optionnel)</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div className="space-y-2">
                            <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Choisir catégorie</FormLabel>
                            <Select value={newEx.category} onValueChange={(v) => setNewEx({...newEx, category: v})}>
                                <SelectTrigger className="h-12 bg-[#0B1220] border-white/5 rounded-xl font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                    {playerCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Inscription (DH)</FormLabel>
                            <Input type="number" value={newEx.registration} onChange={(e) => setNewEx({...newEx, registration: parseFloat(e.target.value || "0")})} className="h-12 bg-[#0B1220] border-white/5 rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <FormLabel className="text-[8px] font-bold text-slate-500 uppercase">Mensuel (DH)</FormLabel>
                            <Input type="number" value={newEx.monthly} onChange={(e) => setNewEx({...newEx, monthly: parseFloat(e.target.value || "0")})} className="h-12 bg-[#0B1220] border-white/5 rounded-xl" />
                        </div>
                        <Button type="button" variant="secondary" onClick={handleAddException} className="h-12 rounded-xl font-black uppercase text-[10px] tracking-widest bg-white/5 hover:bg-white/10 text-white">
                            + Appliquer catégorie
                        </Button>
                    </div>

                    <div className="space-y-2 mt-4">
                        {fields.map((field, index) => (
                            <div key={field.id} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 group">
                                <div className="flex items-center gap-8">
                                    <span className="bg-primary text-[#0B1220] font-black uppercase text-[9px] px-3 py-1 rounded-full">{field.category}</span>
                                    <div className="flex items-center gap-6">
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-bold text-slate-500 uppercase">Inscription</span>
                                            <span className="text-sm font-black text-white">{field.registration} DH</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-bold text-slate-500 uppercase">Mensuel</span>
                                            <span className="text-sm font-black text-white">{field.monthly} DH</span>
                                        </div>
                                    </div>
                                </div>
                                <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} className="text-slate-500 hover:text-red-500 hover:bg-red-500/10 rounded-xl">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* BLOC : Politique d'inscription */}
                <div className="p-8 bg-slate-900 rounded-[32px] border-l-8 border-primary flex items-center justify-between shadow-xl">
                    <div className="space-y-2">
                        <h4 className="text-xs font-black uppercase tracking-widest text-white italic">Politique d'inscription sans versement immédiat (0,00 DH)</h4>
                        <p className="text-[10px] font-medium text-slate-400 max-w-xl">
                            Si activé, l'administrateur peut valider un nouveau joueur avec statut « En attente de règlement ». Sinon, un acompte ou paiement initial est exigé à l'étape 2.
                        </p>
                    </div>
                    <FormField control={form.control} name="allowZeroPayment" render={({ field }) => (
                        <FormItem className="flex flex-row items-center gap-3 space-y-0">
                            <FormControl>
                                <Checkbox 
                                    checked={field.value} 
                                    onCheckedChange={field.onChange} 
                                    className="h-6 w-6 rounded-lg border-2 border-primary data-[state=checked]:bg-primary data-[state=checked]:text-[#0B1220]"
                                />
                            </FormControl>
                            <FormLabel className="text-[10px] font-black uppercase text-primary tracking-widest cursor-pointer">
                                {field.value ? "Autorisé (En attente)" : "Bloqué (Acompte requis)"}
                            </FormLabel>
                        </FormItem>
                    )} />
                </div>

                <div className="pt-4">
                    <Button type="submit" disabled={loading} className="h-16 px-10 rounded-2xl font-black uppercase text-sm tracking-widest bg-primary hover:bg-[#A7E635] text-[#0B1220] shadow-2xl shadow-primary/20 flex items-center gap-4">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Save className="h-6 w-6" />}
                        Enregistrer les tarifs {activeSeason}
                    </Button>
                </div>
            </form>
        </Form>
      </CardContent>
    </Card>
  );
}
