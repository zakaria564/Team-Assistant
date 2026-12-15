"use client";

import React, { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Upload, Image as ImageIcon, Camera, CheckCircle2, ShieldCheck, Signature } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { CameraModal } from "@/components/ui/camera-modal";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const compressImage = (dataUrl: string, maxWidth: number = 400): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > height) { if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; } }
      else { if (height > maxWidth) { width *= maxWidth / height; height = maxWidth; } }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
  });
};

const formSchema = z.object({
  secondaryLogoUrl: z.string().optional().or(z.literal('')),
  officialStampUrl: z.string().optional().or(z.literal('')),
  presidentSignatureUrl: z.string().optional().or(z.literal('')),
  treasurerSignatureUrl: z.string().optional().or(z.literal('')),
  footerText: z.string().optional().or(z.literal('')),
  clubPhone: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
});

export function ReceiptSettingsForm() {
  const [user] = useAuthState(auth);
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [cameraConfig, setCameraConfig] = useState<{ isOpen: boolean; field: string }>({ isOpen: false, field: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        secondaryLogoUrl: "", officialStampUrl: "", presidentSignatureUrl: "", treasurerSignatureUrl: "", footerText: "", clubPhone: "", address: "", city: ""
    }
  });

  useEffect(() => {
    const fetchClubData = async () => {
        if (!user) return;
        setLoadingData(true);
        try {
            const clubSnap = await getDoc(doc(db, "clubs", user.uid));
            if (clubSnap.exists()) {
              const data = clubSnap.data();
              form.reset({
                secondaryLogoUrl: data.secondaryLogoUrl || "",
                officialStampUrl: data.officialStampUrl || "",
                presidentSignatureUrl: data.presidentSignatureUrl || "",
                treasurerSignatureUrl: data.treasurerSignatureUrl || "",
                footerText: data.footerText || "Team Assistant Pro - Document Officiel Certifié",
                clubPhone: data.clubPhone || "",
                address: data.address || "",
                city: data.city || "",
              });
            }
        } catch (e) { console.error(e); } finally { setLoadingData(false); }
    };
    fetchClubData();
  }, [user, form]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
            const compressed = await compressImage(event.target?.result as string);
            form.setValue(fieldName as any, compressed);
            toast({ title: "Document numérisé chargé" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
        finally { setLoading(false); }
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = async (dataUrl: string) => {
    setLoading(true);
    try {
        const compressed = await compressImage(dataUrl);
        form.setValue(cameraConfig.field as any, compressed);
        toast({ title: "Capture enregistrée" });
    } catch (e) { toast({ variant: "destructive", title: "Erreur capture" }); }
    finally { setLoading(false); }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        await setDoc(doc(db, "clubs", user.uid), { ...values, updatedAt: new Date() }, { merge: true });
        toast({ title: "Identité visuelle mise à jour" });
    } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    finally { setLoading(false); }
  };

  const ImageBox = ({ label, field, isCircle = false, isWide = false }: any) => (
      <div className="space-y-3">
          <Label className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2">{label}</Label>
          <div className={cn(
              "border-2 border-dashed border-border bg-muted/20 flex items-center justify-center overflow-hidden relative shadow-inner mx-auto sm:mx-0",
              isCircle ? "h-32 w-32 rounded-full" : isWide ? "h-24 w-full rounded-xl" : "h-32 w-32 rounded-2xl"
          )}>
              {form.watch(field) ? (
                  <img src={form.watch(field)} className="h-full w-full object-contain p-2" alt={label} />
              ) : (
                  <div className="text-center p-2"><ImageIcon className="h-6 w-6 text-slate-300 mx-auto mb-1" /><span className="text-[8px] font-black text-slate-400 uppercase">Vide</span></div>
              )}
          </div>
          <div className="flex gap-1.5">
              <Button type="button" variant="outline" size="sm" className="flex-1 text-[8px] font-black uppercase bg-background" onClick={() => { setCameraConfig({ isOpen: true, field }); }}><Camera className="h-3 w-3 mr-1" /> Scan</Button>
              <Button type="button" variant="ghost" size="sm" className="flex-1 text-[8px] font-black uppercase bg-secondary" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.onchange = (e: any) => handleImageUpload(e, field); input.click(); }}><Upload className="h-3 w-3 mr-1" /> Galerie</Button>
          </div>
      </div>
  );

  if (loadingData) return <div className="py-20 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <Card className="border-none shadow-xl bg-card rounded-[40px] overflow-hidden">
      <CardHeader className="p-8 border-b border-border bg-muted/10">
        <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary"><ShieldCheck className="h-6 w-6" /></div>
            <div>
                <CardTitle className="text-xl font-black uppercase italic tracking-tighter">Configuration des Reçus</CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Numérisez les éléments officiels pour la génération automatique.</CardDescription>
            </div>
        </div>
      </CardHeader>
      <CardContent className="p-8 space-y-12">
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                    <ImageBox label="Logo Secondaire" field="secondaryLogoUrl" />
                    <ImageBox label="Cachet Officiel" field="officialStampUrl" isCircle />
                    <ImageBox label="Signature Président" field="presidentSignatureUrl" isWide />
                    <ImageBox label="Signature Trésorier" field="treasurerSignatureUrl" isWide />
                </div>

                <Separator />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <h4 className="text-xs font-black uppercase text-primary flex items-center gap-2 italic"><Signature className="h-4 w-4" /> Coordonnées Reçus</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="city" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black text-slate-500 uppercase">Ville</FormLabel><FormControl><Input {...field} className="h-10 bg-background" /></FormControl></FormItem>)} />
                            <FormField control={form.control} name="clubPhone" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black text-slate-500 uppercase">Téléphone</FormLabel><FormControl><Input {...field} className="h-10 bg-background" /></FormControl></FormItem>)} />
                        </div>
                        <FormField control={form.control} name="address" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black text-slate-500 uppercase">Adresse du Siège</FormLabel><FormControl><Textarea {...field} className="min-h-[80px] bg-background" /></FormControl></FormItem>)} />
                    </div>
                    <div className="space-y-6">
                        <h4 className="text-xs font-black uppercase text-primary flex items-center gap-2 italic"><ImageIcon className="h-4 w-4" /> Mentions de Pied de Page</h4>
                        <FormField control={form.control} name="footerText" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black text-slate-500 uppercase">Texte Institutionnel</FormLabel>
                                <FormControl><Textarea {...field} placeholder="Ex: Association à but non lucratif..." className="min-h-[120px] bg-background" /></FormControl>
                                <p className="text-[8px] text-muted-foreground font-bold uppercase italic">Ce texte apparaîtra en bas de chaque reçu PDF.</p>
                            </FormItem>
                        )} />
                    </div>
                </div>

                <Button type="submit" disabled={loading} className="w-full h-16 bg-primary hover:bg-[#A7E635] text-black font-black uppercase text-xs tracking-widest rounded-2xl shadow-2xl transition-all">
                    {loading ? <Loader2 className="h-6 w-6 animate-spin mr-3" /> : <CheckCircle2 className="h-6 w-6 mr-3" />}
                    Enregistrer les Paramètres Visuels
                </Button>
            </form>
        </Form>
      </CardContent>

      <CameraModal 
        isOpen={cameraConfig.isOpen} 
        onClose={() => setCameraConfig({ isOpen: false, field: '' })} 
        onCapture={handleCameraCapture} 
        title={`Scan ${cameraConfig.field}`}
      />
    </Card>
  );
}
