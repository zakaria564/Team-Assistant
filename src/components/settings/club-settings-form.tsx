"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, AlertTriangle, Upload, Link as LinkIcon, Image as ImageIcon, Wallet, CreditCard } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Textarea } from "../ui/textarea";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Skeleton } from "../ui/skeleton";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { Separator } from "../ui/separator";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";

const formSchema = z.object({
  clubName: z.string().min(2, "Le nom du club est requis."),
  displayTitle: z.string().optional(),
  logoUrl: z.string().optional().or(z.literal('')),
  adminPhotoUrl: z.string().optional().or(z.literal('')),
  contactEmail: z.string().email("Invalide").optional().or(z.literal('')),
  clubPhone: z.string().optional(),
  address: z.string().optional(),
  defaultRegistrationFee: z.coerce.number().min(0).default(0),
  defaultMonthlyFee: z.coerce.number().min(0).default(0),
});

export function ClubSettingsForm() {
  const [user, loadingUser] = useAuthState(auth);
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const router = useRouter();
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const adminInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        clubName: "",
        displayTitle: "",
        logoUrl: "",
        adminPhotoUrl: "",
        contactEmail: "",
        clubPhone: "",
        address: "",
        defaultRegistrationFee: 0,
        defaultMonthlyFee: 0,
    }
  });

  useEffect(() => {
    const fetchClubData = async () => {
        if (!user) {
            if (!loadingUser) setLoadingData(false);
            return;
        }
        setLoadingData(true);
        try {
            const clubDocRef = doc(db, "clubs", user.uid);
            const docSnap = await getDoc(clubDocRef);
            if (docSnap.exists()) {
                form.reset({ ...docSnap.data() });
            } else {
                form.reset({ contactEmail: user.email || "" });
            }
        } catch (error) {
            console.error("Error fetching club data: ", error);
        } finally {
            setLoadingData(false);
        }
    };
    if (user || !loadingUser) fetchClubData();
  }, [user, loadingUser, form]);

  const compressImage = (file: File, maxSize: number = 400): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > height) { if (width > maxSize) { height *= maxSize / width; width = maxSize; } } 
          else { if (height > maxSize) { width *= maxSize / height; height = maxSize; } }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
      };
      reader.onerror = reject;
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: 'logoUrl' | 'adminPhotoUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLoading(true);
      const compressed = await compressImage(file);
      form.setValue(fieldName, compressed);
      toast({ title: "Image chargée" });
    } catch (error) {
      toast({ variant: "destructive", title: "Erreur d'image" });
    } finally { setLoading(false); }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    setSaveError(null);
    try {
        const clubDocRef = doc(db, "clubs", user.uid);
        await setDoc(clubDocRef, { ...values, userId: user.uid, updatedAt: new Date() }, { merge: true });
        toast({ title: "Modifications enregistrées !" });
        router.refresh();
    } catch (error: any) {
        setSaveError("Erreur d'enregistrement.");
        toast({ variant: "destructive", title: "Erreur" });
    } finally { setLoading(false); }
  };

  return (
    <Card className="border-none shadow-xl bg-card rounded-[32px] overflow-hidden">
      <CardHeader className="p-8 border-b border-border">
        <CardTitle className="text-foreground uppercase italic tracking-tighter">Identité & Tarification</CardTitle>
        <CardDescription className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-2">Gérez l'image de marque et les tarifs par défaut.</CardDescription>
      </CardHeader>
      <CardContent className="p-8">
        {loadingData || loadingUser ? (
             <div className="space-y-4"><Skeleton className="h-9 w-1/2 bg-muted" /><Skeleton className="h-20 w-full bg-muted" /></div>
        ) : (
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                    {saveError && (
                        <Alert variant="destructive" className="bg-red-500/10 border-red-500/20"><AlertTriangle className="h-4 w-4" /><AlertTitle>Attention</AlertTitle><AlertDescription>{saveError}</AlertDescription></Alert>
                    )}
                    
                    <div className="grid sm:grid-cols-2 gap-6">
                        <FormField control={form.control} name="clubName" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Nom officiel du club</FormLabel><FormControl><Input {...field} className="bg-background border-border" /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="displayTitle" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Titre de l'application</FormLabel><FormControl><Input {...field} className="bg-background border-border" /></FormControl><FormMessage /></FormItem>
                        )} />
                    </div>

                    <Separator className="bg-border" />

                    <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                            <CreditCard className="h-4 w-4" /> Tarification par défaut
                        </h4>
                        <div className="grid sm:grid-cols-2 gap-6">
                            <FormField control={form.control} name="defaultRegistrationFee" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-[10px] font-black uppercase text-slate-500">Frais d'inscription (DH)</FormLabel>
                                    <FormControl><Input type="number" {...field} className="bg-background border-border font-black h-12 text-lg" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="defaultMonthlyFee" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-[10px] font-black uppercase text-slate-500">Cotisation mensuelle (DH)</FormLabel>
                                    <FormControl><Input type="number" {...field} className="bg-background border-border font-black h-12 text-lg" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        </div>
                    </div>
                    
                    <Separator className="bg-border" />

                    <div className="grid sm:grid-cols-2 gap-10">
                        <div className="space-y-4">
                            <FormLabel className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2">
                                <ImageIcon className="h-4 w-4 text-primary" /> Logo du Club
                            </FormLabel>
                            <div className="flex flex-col gap-4">
                                <div className="h-32 w-32 border-2 border-border rounded-xl bg-background flex items-center justify-center overflow-hidden shadow-inner relative mx-auto sm:mx-0">
                                    {form.watch('logoUrl') ? (
                                        <img src={form.watch('logoUrl')} className="h-full w-full object-contain p-2" alt="Logo" />
                                    ) : <div className="text-[10px] text-muted-foreground font-black uppercase">Aucun Logo</div>}
                                </div>
                                <Button type="button" variant="outline" className="w-full h-12 rounded-xl text-[10px] font-black uppercase tracking-widest bg-secondary border-border" onClick={() => logoInputRef.current?.click()}>
                                    <Upload className="mr-2 h-4 w-4" /> Remplacer Logo
                                </Button>
                                <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'logoUrl')} />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <FormLabel className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2">
                                <ImageIcon className="h-4 w-4 text-primary" /> Photo Admin
                            </FormLabel>
                            <div className="flex flex-col gap-4">
                                <div className="h-32 w-32 rounded-full border-2 border-border bg-background flex items-center justify-center overflow-hidden shadow-inner relative mx-auto sm:mx-0">
                                    {form.watch('adminPhotoUrl') ? (
                                        <img src={form.watch('adminPhotoUrl')} className="h-full w-full object-cover" alt="Admin" />
                                    ) : <div className="text-[10px] text-muted-foreground font-black uppercase">Pas de Photo</div>}
                                </div>
                                <Button type="button" variant="outline" className="w-full h-12 rounded-xl text-[10px] font-black uppercase tracking-widest bg-secondary border-border" onClick={() => adminInputRef.current?.click()}>
                                    <Upload className="mr-2 h-4 w-4" /> Remplacer Photo
                                </Button>
                                <input type="file" ref={adminInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'adminPhotoUrl')} />
                            </div>
                        </div>
                    </div>
                    
                    <Separator className="bg-border" />

                    <div className="grid sm:grid-cols-2 gap-4">
                        <FormField control={form.control} name="contactEmail" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Email officiel</FormLabel><FormControl><Input type="email" {...field} className="bg-background border-border" /></FormControl></FormItem>
                        )} />
                        <FormField control={form.control} name="clubPhone" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Téléphone</FormLabel><FormControl><Input type="tel" {...field} className="bg-background border-border" /></FormControl></FormItem>
                        )} />
                    </div>
                    <FormField control={form.control} name="address" render={({ field }) => (
                        <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Adresse complète</FormLabel><FormControl><Textarea {...field} className="bg-background border-border" /></FormControl></FormItem>
                    )} />

                    <Button type="submit" disabled={loading} className="w-full font-black uppercase tracking-tighter md:tracking-[0.2em] h-14 md:h-16 shadow-2xl text-[10px] md:text-sm bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-2xl">
                        {loading ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <CheckCircle2 className="mr-2 h-6 w-6" />}
                        Enregistrer les Paramètres
                    </Button>
                </form>
            </Form>
        )}
      </CardContent>
    </Card>
  );
}
