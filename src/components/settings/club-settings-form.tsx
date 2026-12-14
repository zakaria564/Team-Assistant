"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, Upload, Image as ImageIcon, Camera } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Skeleton } from "../ui/skeleton";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { Separator } from "../ui/separator";
import { CameraModal } from "@/components/ui/camera-modal";

// Utilitaire de compression pour Firestore (Gratuit)
const compressForFirestore = (dataUrl: string, maxWidth: number = 300): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > height) { if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; } }
      else { if (height > maxWidth) { width *= maxWidth / height; height = maxWidth; } }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      // Compression à 0.6 pour garantir un poids plume (< 50ko)
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
  });
};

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
  const [cameraConfig, setCameraConfig] = useState<{ isOpen: boolean; field: 'logoUrl' | 'adminPhotoUrl' }>({ isOpen: false, field: 'logoUrl' });
  const router = useRouter();
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const adminInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        clubName: "", displayTitle: "", logoUrl: "", adminPhotoUrl: "", contactEmail: "", clubPhone: "", address: "", defaultRegistrationFee: 0, defaultMonthlyFee: 0,
    }
  });

  useEffect(() => {
    const fetchClubData = async () => {
        if (!user) { if (!loadingUser) setLoadingData(false); return; }
        setLoadingData(true);
        try {
            const clubDocRef = doc(db, "clubs", user.uid);
            const docSnap = await getDoc(clubDocRef);
            if (docSnap.exists()) {
              const data = docSnap.data();
              form.reset({
                clubName: data.clubName || "",
                displayTitle: data.displayTitle || "",
                logoUrl: data.logoUrl || "",
                adminPhotoUrl: data.adminPhotoUrl || "",
                contactEmail: data.contactEmail || "",
                clubPhone: data.clubPhone || "",
                address: data.address || "",
                defaultRegistrationFee: data.defaultRegistrationFee || 0,
                defaultMonthlyFee: data.defaultMonthlyFee || 0,
              });
            }
            else form.reset({ contactEmail: user.email || "" });
        } catch (error) { console.error(error); } finally { setLoadingData(false); }
    };
    if (user || !loadingUser) fetchClubData();
  }, [user, loadingUser, form]);

  const handleCameraCapture = async (dataUrl: string) => {
    setLoading(true);
    try {
        const compressed = await compressForFirestore(dataUrl);
        form.setValue(cameraConfig.field, compressed);
        toast({ title: "Capture enregistrée (Mode Gratuit)" });
    } catch (e) {
        toast({ variant: "destructive", title: "Erreur de capture" });
    } finally {
        setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: 'logoUrl' | 'adminPhotoUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLoading(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;
        const compressed = await compressForFirestore(base64);
        form.setValue(fieldName, compressed);
        toast({ title: "Image chargée avec succès" });
      };
      reader.readAsDataURL(file);
    } catch (error) { 
        toast({ variant: "destructive", title: "Erreur d'importation" }); 
    } finally { setLoading(false); }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        // Stockage direct dans Firestore (Solution 100% Gratuite Spark)
        await setDoc(doc(db, "clubs", user.uid), { ...values, userId: user.uid, updatedAt: new Date() }, { merge: true });
        toast({ title: "Paramètres sauvegardés sur Firestore !" });
        router.refresh();
    } catch (error: any) { 
        toast({ variant: "destructive", title: "Erreur lors de la sauvegarde" }); 
    } finally { setLoading(false); }
  };

  return (
    <Card className="border-none shadow-xl bg-card rounded-[40px] overflow-hidden">
      <CardHeader className="p-8 border-b border-border">
        <CardTitle className="text-foreground uppercase italic tracking-tighter">Identité & Tarification</CardTitle>
        <CardDescription className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-2">Gérez l'image de marque et les tarifs du club sans frais de stockage.</CardDescription>
      </CardHeader>
      <CardContent className="p-8">
        {loadingData || loadingUser ? (
             <div className="space-y-4"><Skeleton className="h-9 w-1/2 bg-muted" /><Skeleton className="h-20 w-full bg-muted" /></div>
        ) : (
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <FormField control={form.control} name="clubName" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Nom du club</FormLabel><FormControl><Input {...field} value={field.value ?? ""} className="bg-background border-border" /></FormControl></FormItem>
                        )} />
                        <FormField control={form.control} name="displayTitle" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Titre App</FormLabel><FormControl><Input {...field} value={field.value ?? ""} className="bg-background border-border" /></FormControl></FormItem>
                        )} />
                    </div>

                    <Separator className="bg-border" />

                    <div className="grid sm:grid-cols-2 gap-10">
                        <div className="space-y-4">
                            <FormLabel className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary" /> Logo du Club</FormLabel>
                            <div className="flex flex-col gap-4">
                                <div className="h-32 w-32 border-2 border-border rounded-2xl bg-background flex items-center justify-center overflow-hidden shadow-inner relative mx-auto sm:mx-0">
                                    {form.watch('logoUrl') ? <img src={form.watch('logoUrl')} className="h-full w-full object-contain p-2" alt="Logo" /> : <div className="text-[9px] text-muted-foreground font-black uppercase">Aucun Logo</div>}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button type="button" variant="outline" className="h-10 rounded-xl text-[9px] font-black uppercase bg-secondary border-none" onClick={() => logoInputRef.current?.click()}><Upload className="h-3.5 w-3.5 mr-2" /> Galerie</Button>
                                    <Button type="button" variant="outline" className="h-10 rounded-xl text-[9px] font-black uppercase bg-primary text-black border-none" onClick={() => setCameraConfig({ isOpen: true, field: 'logoUrl' })}><Camera className="h-3.5 w-3.5 mr-2" /> Caméra</Button>
                                </div>
                                <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'logoUrl')} />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <FormLabel className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary" /> Photo Admin</FormLabel>
                            <div className="flex flex-col gap-4">
                                <div className="h-32 w-32 rounded-full border-2 border-border bg-background flex items-center justify-center overflow-hidden shadow-inner relative mx-auto sm:mx-0">
                                    {form.watch('adminPhotoUrl') ? <img src={form.watch('adminPhotoUrl')} className="h-full w-full object-cover" alt="Admin" /> : <div className="text-[9px] text-muted-foreground font-black uppercase">Pas de Photo</div>}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button type="button" variant="outline" className="h-10 rounded-xl text-[9px] font-black uppercase bg-secondary border-none" onClick={() => adminInputRef.current?.click()}><Upload className="h-3.5 w-3.5 mr-2" /> Galerie</Button>
                                    <Button type="button" variant="outline" className="h-10 rounded-xl text-[9px] font-black uppercase bg-primary text-black border-none" onClick={() => setCameraConfig({ isOpen: true, field: 'adminPhotoUrl' })}><Camera className="h-3.5 w-3.5 mr-2" /> Caméra</Button>
                                </div>
                                <input type="file" ref={adminInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'adminPhotoUrl')} />
                            </div>
                        </div>
                    </div>
                    
                    <Separator className="bg-border" />

                    <div className="grid sm:grid-cols-2 gap-6">
                        <FormField control={form.control} name="defaultRegistrationFee" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Inscr. par défaut (DH)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} className="bg-background border-border font-black h-12 text-lg" /></FormControl></FormItem>
                        )} />
                        <FormField control={form.control} name="defaultMonthlyFee" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Mensuel par défaut (DH)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} className="bg-background border-border font-black h-12 text-lg" /></FormControl></FormItem>
                        )} />
                    </div>

                    <Button type="submit" disabled={loading} className="w-full font-black uppercase tracking-[0.2em] h-16 shadow-2xl text-[10px] md:text-sm bg-primary hover:bg-[#A7E635] text-black rounded-[24px]">
                        {loading ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <CheckCircle2 className="mr-2 h-6 w-6" />}
                        Sauvegarder l'Identité du Club
                    </Button>
                </form>
            </Form>
        )}
      </CardContent>

      <CameraModal 
        isOpen={cameraConfig.isOpen} 
        onClose={() => setCameraConfig({ ...cameraConfig, isOpen: false })} 
        onCapture={handleCameraCapture} 
        title={`Capture ${cameraConfig.field === 'logoUrl' ? 'Logo' : 'Photo Admin'}`}
      />
    </Card>
  );
}
