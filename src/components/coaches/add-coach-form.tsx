"use client";

import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CardContent } from "@/components/ui/card";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Loader2, Camera, RefreshCcw, Fingerprint, Upload, Calendar as CalendarIcon, FileText, Trash2, PlusCircle, ShieldCheck, User, Eye, RotateCw, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, doc, updateDoc, getDocs, query, where } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, parse, isValid } from "date-fns";
import { fr } from "date-fns/locale";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatAppDate } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const coachStatuses = ["Actif", "Inactif"] as const;

const playerCategories = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const coachSpecialties = [
  "Entraîneur Principal",
  "Entraîneur Adjoint",
  "Entraîneur des Gardiens",
  "Préparateur Physique",
  "Analyste Vidéo",
  "Recruteur"
];

const coachDocumentTypes = [
  "Carte d'Identité (CIN)",
  "Diplôme d'Entraîneur",
  "Certificat Médical",
  "Photo d'identité",
  "Attestation d'assurance",
  "Passeport",
  "Contrat de travail",
  "Casier Judiciaire",
  "Autre"
];

const nationalities = [
  "Marocaine", "Algérienne", "Tunisienne", "Française", "Espagnole", "Italienne", "Sénégalaise", "Ivoirienne", "Camerounaise", "Autre"
];

const documentSchema = z.object({
  name: z.string().min(1, "Désignation requise"),
  url: z.string().min(1, "Fichier requis"),
  validityDate: z.string().optional(),
});

const formSchema = z.object({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères."),
  photoUrl: z.string().optional().or(z.literal('')),
  category: z.string({ required_error: "La catégorie est requise."}),
  status: z.enum(coachStatuses, { required_error: "Le statut est requis."}),
  phone: z.string().optional(),
  email: z.string().email("Veuillez entrer une adresse email valide."),
  specialty: z.string().optional(),
  entryDate: z.string().optional(),
  exitDate: z.string().optional(),
  nationality: z.string().optional(),
  cin: z.string().optional(),
  address: z.string().optional(),
  documents: z.array(documentSchema).optional(),
  professionalId: z.string().optional(),
});

const DateField = ({ label, field, disabled = false, disableFuture = false }: { label: string, field: any, disabled?: boolean, disableFuture?: boolean }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [inputValue, setInputValue] = useState("");

    useEffect(() => {
        if (field.value) setInputValue(formatAppDate(field.value));
        else setInputValue("");
    }, [field.value]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (disabled) return;
        let val = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
        let formatted = val;
        if (val.length > 2 && val.length <= 4) formatted = `${val.slice(0, 2)}/${val.slice(2)}`;
        else if (val.length > 4) formatted = `${val.slice(0, 2)}/${val.slice(2, 4)}/${val.slice(4)}`;
        setInputValue(formatted);
        if (formatted.length === 10) {
            const d = parse(formatted, "dd/MM/yyyy", new Date());
            if (isValid(d)) field.onChange(format(d, "yyyy-MM-dd"));
        } else if (formatted.length === 0) field.onChange("");
    };

    const selectedDate = useMemo(() => {
        if (!field.value) return undefined;
        let d;
        if (field.value.includes('-')) d = parse(field.value.split('T')[0], "yyyy-MM-dd", new Date());
        else d = parse(field.value, "dd/MM/yyyy", new Date());
        return isValid(d) ? d : undefined;
    }, [field.value]);

    return (
        <FormItem className="flex flex-col">
            <FormLabel className="font-bold text-xs uppercase text-muted-foreground mb-1.5">{label}</FormLabel>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="flex gap-2">
                    <FormControl>
                        <Input 
                            placeholder="JJ/MM/AAAA" 
                            value={inputValue} 
                            onChange={handleInputChange}
                            disabled={disabled}
                            className="flex-1 h-10 bg-background border-border text-sm font-bold tracking-widest" 
                        />
                    </FormControl>
                    <PopoverTrigger asChild>
                        <Button type="button" variant="outline" size="icon" disabled={disabled} className="shrink-0 h-10 w-10 bg-background border-border group hover:border-primary transition-all">
                            <CalendarIcon className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                        </Button>
                    </PopoverTrigger>
                </div>
                <PopoverContent className="w-auto p-0 z-[150] shadow-2xl border-none" align="end">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => {
                            if (date) {
                                field.onChange(format(date, "yyyy-MM-dd"));
                                setIsOpen(false);
                            }
                        }}
                        initialFocus
                        captionLayout="dropdown-buttons"
                        fromYear={1940}
                        toYear={new Date().getFullYear() + 10}
                        disabled={disableFuture ? { after: new Date() } : undefined}
                    />
                </PopoverContent>
            </Popover>
            <FormMessage />
        </FormItem>
    );
};

const compressImage = (dataUrl: string, maxSize: number = 600): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > height) { if (width > maxSize) { height *= maxSize / width; width = maxSize; } }
      else { if (height > maxSize) { width *= maxSize / height; height = maxSize; } }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
  });
};

export function AddCoachForm({ coach }: { coach?: any }) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const { toast } = useToast();
  const router = useRouter();
  const isEditMode = !!coach;

  const defaultValues = useMemo(() => {
    if (!coach) return {
        name: "", photoUrl: "", category: "", status: "Actif" as const, phone: "", email: "", specialty: "",
        entryDate: "", exitDate: "", nationality: "Marocaine", cin: "", address: "", documents: [], professionalId: "",
    };
    return { ...coach, documents: coach.documents || [] };
  }, [coach]);

  const form = useForm<z.infer<typeof formSchema>>({ 
    resolver: zodResolver(formSchema), 
    defaultValues 
  });
  
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "documents" });

  useEffect(() => { if (coach) form.reset(defaultValues); }, [coach, defaultValues, form]);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const getCamera = useCallback(async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode } } });
        if (videoRef.current) { 
            videoRef.current.srcObject = stream; 
            try { await videoRef.current.play(); setIsCameraActive(true); } catch (e) {}
        }
    } catch (e) { 
        console.error(e);
        toast({ variant: "destructive", title: "Caméra inaccessible" });
    }
  }, [facingMode, toast]);

  useEffect(() => { return () => stopCamera(); }, [stopCamera]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        const data = { 
            ...values, 
            userId: user.uid, 
            professionalId: values.professionalId || `CH-${format(new Date(), "yyyyMM")}-${Math.random().toString(36).substring(2, 6).toUpperCase()}` 
        };
        if (isEditMode) await updateDoc(doc(db, "coaches", coach.id), data);
        else await addDoc(collection(db, "coaches"), { ...data, createdAt: new Date() });
        toast({ title: "Enregistré avec succès !" }); router.push("/dashboard/coaches");
    } catch (e) { 
        toast({ variant: "destructive", title: "Erreur technique" }); 
    } finally { setLoading(false); }
  };

  return (
    <CardContent className="pt-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-8">
              <div className="space-y-4">
                  <div className="aspect-square bg-muted/10 rounded-2xl border-4 border-border flex items-center justify-center relative overflow-hidden shadow-2xl group">
                        <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]", (form.watch('photoUrl') || !isCameraActive) && "hidden")} autoPlay muted playsInline />
                        {form.watch('photoUrl') ? (
                            <img src={form.watch('photoUrl')} className="w-full h-full object-contain p-2" alt="Capture" />
                        ) : !isCameraActive && (
                            <Camera className="h-16 w-16 text-slate-300" />
                        )}
                        {isCameraActive && !form.watch('photoUrl') && (
                            <Button type="button" variant="secondary" size="icon" onClick={() => setFacingMode(prev => prev === 'user' ? 'environment' : 'user')} className="absolute bottom-4 right-4 h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-xl z-20">
                                <RotateCw className="h-6 w-6" />
                            </Button>
                        )}
                  </div>
                  <canvas ref={canvasRef} className="hidden" />
                  
                  <div className="grid grid-cols-2 gap-3">
                      {!isCameraActive ? (
                          <Button type="button" variant="outline" onClick={getCamera} className="h-12 font-black uppercase tracking-widest text-[10px] bg-background border-border" size="sm"><Camera className="mr-2 h-4 w-4 text-primary"/>Démarrer Caméra</Button>
                      ) : (
                          <Button type="button" variant="outline" onClick={async () => {
                               if (videoRef.current && canvasRef.current) {
                                    const c = canvasRef.current; const ctx = c.getContext('2d');
                                    if (ctx) {
                                        c.width = videoRef.current.videoWidth; c.height = videoRef.current.videoHeight;
                                        if (facingMode === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
                                        ctx.drawImage(videoRef.current, 0, 0);
                                        form.setValue('photoUrl', await compressImage(c.toDataURL('image/jpeg', 0.9)));
                                        stopCamera();
                                    }
                                }
                          }} className="h-12 font-black uppercase tracking-widest text-[10px] bg-primary text-primary-foreground border-none" size="sm"><Camera className="mr-2 h-4 w-4"/>Prendre Photo</Button>
                      )}
                      <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="h-12 font-black uppercase tracking-widest text-[10px] bg-background border-border" size="sm"><Upload className="mr-2 h-4 w-4 text-primary"/>Importer</Button>
                      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                          const f = e.target.files?.[0]; if (f) {
                              const reader = new FileReader(); reader.onload = async (ev) => { form.setValue('photoUrl', await compressImage(ev.target?.result as string)); stopCamera(); };
                              reader.readAsDataURL(f);
                          }
                      }} />
                      {form.watch('photoUrl') && <Button type="button" variant="secondary" onClick={() => { form.setValue('photoUrl', ''); getCamera(); }} className="h-12 col-span-2 font-black uppercase tracking-widest text-[10px] bg-background border-border" size="sm"><RefreshCcw className="mr-2 h-4 w-4" />Nouvelle Capture</Button>}
                  </div>
              </div>

              <div className="space-y-6">
                  <h3 className="text-lg font-black flex items-center gap-3 uppercase tracking-tighter text-primary"><Fingerprint className="h-6 w-6" />Infos Professionnelles</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <FormField control={form.control} name="category" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Catégorie</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                <FormControl><SelectTrigger className="rounded-lg bg-background border-border"><SelectValue placeholder="Sélectionner..." /></SelectTrigger></FormControl>
                                <SelectContent>{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                            </Select>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="status" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Statut</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                <FormControl><SelectTrigger className="rounded-lg bg-background border-border"><SelectValue /></SelectTrigger></FormControl>
                                <SelectContent>{coachStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                            </Select>
                        </FormItem>
                      )} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <FormField control={form.control} name="specialty" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Spécialité</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                <FormControl><SelectTrigger className="rounded-lg bg-background border-border"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                <SelectContent>{coachSpecialties.map(spec => <SelectItem key={spec} value={spec}>{spec}</SelectItem>)}</SelectContent>
                            </Select>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="professionalId" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold text-xs uppercase text-muted-foreground">ID Unique</FormLabel>
                            <FormControl><Input {...field} readOnly disabled className="cursor-not-allowed opacity-70 font-mono text-xs bg-background border-border" /></FormControl>
                        </FormItem>
                      )} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <FormField control={form.control} name="entryDate" render={({ field }) => <DateField label="Entrée au club" field={field} />} />
                      <FormField control={form.control} name="exitDate" render={({ field }) => <DateField label="Fin de mission" field={field} />} />
                  </div>
              </div>
          </div>

          <div className="space-y-8">
              <div className="space-y-6">
                  <h3 className="text-lg font-black uppercase tracking-tighter flex items-center gap-3 text-primary"><User className="h-6 w-6" />État Civil & Contact</h3>
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">Nom complet</FormLabel><FormControl><Input {...field} className="bg-background border-border" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <FormField control={form.control} name="nationality" render={({ field }) => (
                          <FormItem>
                              <FormLabel className="font-bold text-xs uppercase text-muted-foreground">Nationalité</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value || ''}>
                                  <FormControl><SelectTrigger className="bg-background border-border"><SelectValue /></SelectTrigger></FormControl>
                                  <SelectContent><ScrollArea className="h-80">{nationalities.map(nat => <SelectItem key={nat} value={nat}>{nat}</SelectItem>)}</ScrollArea></SelectContent>
                              </Select>
                          </FormItem>
                      )} />
                      <FormField control={form.control} name="cin" render={({ field }) => (
                          <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">CIN / ID Personnel</FormLabel><FormControl><Input {...field} className="bg-background border-border" /></FormControl></FormItem>
                      )} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <FormField control={form.control} name="email" render={({ field }) => (
                        <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">Email</FormLabel><FormControl><Input type="email" {...field} className="bg-background border-border" /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="phone" render={({ field }) => (
                        <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">Téléphone</FormLabel><FormControl><Input type="tel" {...field} className="bg-background border-border" /></FormControl><FormMessage /></FormItem>
                      )} />
                  </div>
                  <FormField control={form.control} name="address" render={({ field }) => (
                    <FormItem><FormLabel className="font-bold text-xs uppercase text-muted-foreground">Adresse Résidentielle</FormLabel><FormControl><Textarea {...field} className="min-h-[80px] bg-background border-border" /></FormControl></FormItem>
                  )} />
              </div>

              <div className="space-y-4">
                  <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black uppercase tracking-tighter flex items-center gap-3 text-foreground"><FileText className="h-6 w-6 text-primary" />Portefeuille Documents</h3>
                      <Button type="button" variant="outline" size="sm" onClick={() => append({ name: "", url: "", validityDate: "" })} className="h-9 font-black uppercase tracking-widest text-[9px] bg-background border-border"><PlusCircle className="h-4 w-4 mr-2 text-primary" />Ajouter</Button>
                  </div>
                  <div className="space-y-3">
                    {fields.map((field, index) => (
                        <DocumentPickerItem key={field.id} index={index} remove={remove} form={form} />
                    ))}
                  </div>
              </div>

              <Button type="submit" disabled={loading} className="w-full !mt-12 font-black uppercase h-16 shadow-2xl transition-all text-lg tracking-[0.2em] bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl">
              {loading ? <Loader2 className="mr-3 h-6 w-6 animate-spin" /> : isEditMode ? "Enregistrer les modifications" : "Ajouter Membre au Staff"}
              </Button>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}

function DocumentPickerItem({ index, remove, form }: { index: number, remove: any, form: any }) {
    const fileRef = useRef<HTMLInputElement>(null);
    const url = form.watch(`documents.${index}.url`);
    const [loading, setLoading] = useState(false);

    return (
        <div className="p-3 border-2 rounded-2xl bg-muted/5 border-border/50 space-y-3 relative group shadow-sm">
            <Button type="button" variant="ghost" size="icon" className="absolute -top-2 -right-2 h-7 w-7 rounded-full bg-card shadow-md border border-border text-destructive z-10" onClick={() => remove(index)}><Trash2 className="h-3.5 w-3.5" /></Button>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField control={form.control} name={`documents.${index}.name`} render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground">Désignation</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl><SelectTrigger className="h-9 text-[10px] font-bold bg-background border-border"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                            <SelectContent>{coachDocumentTypes.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent>
                        </Select>
                    </FormItem>
                )} />
                <FormField control={form.control} name={`documents.${index}.validityDate`} render={({ field }) => <DateField label="Expiration" field={field} />} />
            </div>
            <div className="flex gap-2">
                <Button type="button" variant="outline" className={cn("flex-1 h-9 font-black uppercase tracking-widest text-[10px]", url ? "border-green-500 text-green-600 bg-green-50" : "bg-background border-border border-dashed")} onClick={() => fileRef.current?.click()} disabled={loading}>
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : url ? <><ShieldCheck className="mr-2 h-3.5 w-3.5" />Chargé</> : <><Upload className="mr-2 h-3.5 w-3.5 text-primary" />Choisir fichier</>}
                </Button>
                {url && (
                    <Dialog><DialogTrigger asChild><Button type="button" variant="secondary" size="icon" className="h-9 w-9 bg-background border-border" title="Voir"><Eye className="h-4 w-4" /></Button></DialogTrigger>
                    <DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Aperçu Document</DialogTitle></DialogHeader><div className="mt-4 flex justify-center bg-muted/10 rounded-xl overflow-hidden border border-border"><img src={url} alt="Document" className="max-w-full h-auto max-h-[70vh] object-contain" /></div></DialogContent></Dialog>
                )}
                <input type="file" ref={fileRef} className="hidden" accept="image/*" onChange={async (e) => {
                    const f = e.target.files?.[0]; if (f) {
                        setLoading(true); const reader = new FileReader(); reader.onload = async (ev) => {
                            form.setValue(`documents.${index}.url`, await compressImage(ev.target?.result as string));
                            setLoading(false);
                        }; reader.readAsDataURL(f);
                    }
                }} />
            </div>
        </div>
    );
}
