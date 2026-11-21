"use client";

import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CardContent } from "@/components/ui/card";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { 
    Loader2, 
    Camera, 
    RefreshCcw, 
    PlusCircle, 
    Fingerprint, 
    Upload, 
    Calendar as CalendarIcon, 
    FileText, 
    Trash2, 
    ShieldCheck, 
    User, 
    Eye, 
    RotateCw, 
    VenetianMask,
    Stethoscope,
    Banknote,
    Activity,
    HeartPulse,
    ShieldAlert
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, doc, updateDoc, getDocs, query, where } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, parse, getYear } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

const playerStatuses = ["Actif", "Inactif", "Suspendu", "En attente"] as const;
const genderOptions = ["Masculin", "Féminin"] as const;
const feetOptions = ["Droit", "Gauche", "Les deux"] as const;
const frequencyOptions = ["Mensuel", "Trimestriel", "Annuel"] as const;

const playerCategories = ["U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19", "Seniors", "Vétérans"];

const playerPositions = [
    "Gardien de but", "Défenseur Central", "Arrière Latéral", "Milieu Défensif", 
    "Milieu Central", "Milieu Offensif", "Ailier", "Attaquant de pointe", "Avant-centre"
];

const playerDocumentTypes = [
  "Carte d'Identité (CIN)", "Certificat Médical", "Photo d'identité", 
  "Attestation d'assurance", "Acte de Naissance", "Licence Sportive", "Autre"
];

const documentSchema = z.object({
  name: z.string().min(1, "Désignation requise"),
  url: z.string().min(1, "Fichier requis"),
  validityDate: z.string().optional(),
});

const formSchema = z.object({
  // Section A: Identité
  name: z.string().min(2, "Nom requis."),
  firstName: z.string().min(2, "Prénom requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions),
  birthDate: z.string().min(1, "Date de naissance requise."),
  birthPlace: z.string().optional(),
  nationality: z.string().default("Marocaine"),
  address: z.string().optional(),
  city: z.string().optional(),

  // Section B: Sportif
  category: z.string().min(1, "Catégorie requise."),
  positionMain: z.string().min(1, "Poste principal requis."),
  positionSecondary: z.string().optional(),
  preferredFoot: z.enum(feetOptions).default("Droit"),
  number: z.coerce.number().min(1).max(99).optional(),
  licenseNumber: z.string().optional(),
  registrationDate: z.string().default(format(new Date(), "dd/MM/yyyy")),
  season: z.string().default(`${new Date().getFullYear()}/${new Date().getFullYear() + 1}`),
  status: z.enum(playerStatuses).default("Actif"),

  // Section C: Responsable Légal
  tutorName: z.string().optional(),
  tutorRelation: z.string().optional(),
  tutorPhone: z.string().optional(),
  tutorEmail: z.string().email("Email invalide").optional().or(z.literal('')),
  tutorAddress: z.string().optional(),

  // Section D: Médical (Confidentiel)
  bloodGroup: z.string().optional(),
  allergies: z.string().optional(),
  medicalNotes: z.string().optional(),
  emergencyContact: z.string().optional(),

  // Section E: Finance
  feeAmount: z.coerce.number().optional(),
  paymentFrequency: z.enum(frequencyOptions).default("Mensuel"),
  discount: z.string().optional(),
  financialRemarks: z.string().optional(),

  // Meta
  coachId: z.string().optional(),
  documents: z.array(documentSchema).optional(),
  professionalId: z.string().optional(),
});

const formatDateInput = (value: string) => {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 4) return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4, 8)}`;
};

const compressImage = (dataUrl: string, maxSize: number = 600): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width; let height = img.height;
      if (width > height) { if (width > maxSize) { height *= maxSize / width; width = maxSize; } }
      else { if (height > maxSize) { width *= maxSize / height; height = maxSize; } }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d'); ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
  });
};

const DateField = ({ label, field, placeholder = "JJ/MM/AAAA" }: { label: string, field: any, placeholder?: string }) => (
    <FormItem className="flex flex-col">
        <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">{label}</FormLabel>
        <div className="flex gap-2">
            <FormControl>
                <Input 
                    placeholder={placeholder} 
                    {...field} 
                    value={field.value || ""} 
                    onChange={(e) => field.onChange(formatDateInput(e.target.value))} 
                    className="flex-1 bg-white border-slate-200 font-bold h-10 shadow-sm focus-visible:ring-primary" 
                />
            </FormControl>
            <Popover>
                <PopoverTrigger asChild>
                    <Button variant="outline" size="icon" className="shrink-0 h-10 w-10 shadow-sm bg-white border-slate-200 hover:text-primary">
                        <CalendarIcon className="h-4 w-4" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-[120]" align="end">
                    <Calendar 
                        mode="single" 
                        selected={field.value ? parse(field.value, "dd/MM/yyyy", new Date()) : undefined} 
                        onSelect={(date) => date && field.onChange(format(date, "dd/MM/yyyy"))} 
                        initialFocus 
                    />
                </PopoverContent>
            </Popover>
        </div>
        <FormMessage />
    </FormItem>
);

const FormSectionTitle = ({ title, icon: Icon, color = "text-primary" }: { title: string, icon: any, color?: string }) => (
    <div className="flex items-center gap-3 border-b-2 border-slate-100 pb-4 mb-8">
        <div className={cn("p-2 rounded-xl bg-slate-50 shadow-sm", color)}>
            <Icon className="h-5 w-5" />
        </div>
        <h3 className="text-xl font-black uppercase tracking-tighter italic italic">{title}</h3>
    </div>
);

export function AddPlayerForm({ player }: { player?: any }) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [coaches, setCoaches] = useState<any[]>([]);
  const { toast } = useToast();
  const router = useRouter();
  const isEditMode = !!player;

  const defaultValues = useMemo(() => {
    if (!player) return {
        name: "", firstName: "", photoUrl: "", gender: "Masculin" as const, birthDate: "",
        birthPlace: "", nationality: "Marocaine", address: "", city: "",
        category: "", positionMain: "", positionSecondary: "", preferredFoot: "Droit" as const,
        number: undefined, licenseNumber: "", registrationDate: format(new Date(), "dd/MM/yyyy"),
        season: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
        status: "Actif" as const, tutorName: "", tutorRelation: "", tutorPhone: "",
        tutorEmail: "", tutorAddress: "", bloodGroup: "", allergies: "",
        medicalNotes: "", emergencyContact: "", feeAmount: undefined,
        paymentFrequency: "Mensuel" as const, discount: "", financialRemarks: "",
        coachId: "", documents: [], professionalId: "",
    };
    return { ...player, documents: player.documents || [] };
  }, [player]);

  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "documents" });

  const watchBirthDate = form.watch("birthDate");

  // Automatic Category Suggestion
  useEffect(() => {
    if (watchBirthDate && watchBirthDate.length === 10) {
        try {
            const birthYear = getYear(parse(watchBirthDate, "dd/MM/yyyy", new Date()));
            const currentYear = new Date().getFullYear();
            const age = currentYear - birthYear;
            let suggested = "Seniors";
            if (age <= 7) suggested = "U7";
            else if (age <= 9) suggested = "U9";
            else if (age <= 11) suggested = "U11";
            else if (age <= 13) suggested = "U13";
            else if (age <= 15) suggested = "U15";
            else if (age <= 17) suggested = "U17";
            else if (age <= 19) suggested = "U19";
            form.setValue("category", suggested);
        } catch (e) {}
    }
  }, [watchBirthDate, form]);

  useEffect(() => { if (player) form.reset(defaultValues); }, [player, defaultValues, form]);

  useEffect(() => {
    const fetchCoaches = async () => {
      if (!user) return;
      const q = query(collection(db, "coaches"), where("userId", "==", user.uid));
      const snap = await getDocs(q);
      setCoaches(snap.docs.map(d => ({ id: d.id, name: d.data().name })));
    };
    fetchCoaches();
  }, [user]);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
        videoRef.current.srcObject = null;
    }
  }, []);

  const getCamera = useCallback(async () => {
    stopCamera(); setCameraError(false);
    const configs = [
        { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 } } },
        { video: { facingMode: { ideal: facingMode } } },
        { video: true }
    ];
    for (const c of configs) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia(c);
            if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); return; }
        } catch (e) {}
    }
    setCameraError(true);
  }, [facingMode, stopCamera]);

  useEffect(() => { if (!form.watch('photoUrl')) getCamera(); return () => stopCamera(); }, [getCamera, stopCamera, form.watch('photoUrl')]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        const data = { 
          ...values, userId: user.uid, 
          professionalId: values.professionalId || `PL-${format(new Date(), "yyyyMM")}-${Math.random().toString(36).substring(2, 6).toUpperCase()}` 
        };
        if (isEditMode) await updateDoc(doc(db, "players", player.id), data);
        else await addDoc(collection(db, "players"), { ...data, createdAt: new Date() });
        toast({ title: "Profil Joueur validé !" }); router.push("/dashboard/players");
    } catch (e) { toast({ variant: "destructive", title: "Erreur technique" }); } finally { setLoading(false); }
  };

  return (
    <CardContent className="p-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              {/* Photo & Identity Sidebar */}
              <div className="lg:col-span-1 space-y-8">
                  <div className="space-y-4">
                      <div className="aspect-[3/4] bg-slate-900 rounded-3xl border-8 border-slate-800 flex items-center justify-center relative overflow-hidden shadow-2xl group">
                           {!form.watch('photoUrl') ? (
                               <>
                                    <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]")} autoPlay muted playsInline />
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <div className="w-[70%] aspect-[3/4] border-2 border-white/20 rounded-[40px] shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"></div>
                                    </div>
                                    <Button type="button" variant="secondary" size="icon" onClick={(e) => { e.preventDefault(); setFacingMode(p => p === 'user' ? 'environment' : 'user'); }} className="absolute bottom-4 right-4 h-12 w-12 rounded-full bg-white shadow-xl border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all z-20">
                                        <RotateCw className="h-6 w-6" />
                                    </Button>
                               </>
                           ) : (
                            <img src={form.watch('photoUrl')} className="w-full h-full object-cover" />
                           )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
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
                          }} disabled={!!form.watch('photoUrl')} className="h-12 font-black uppercase text-[10px] tracking-widest bg-white shadow-sm border-slate-200"><Camera className="mr-2 h-4 w-4 text-primary"/>Capturer</Button>
                          <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={!!form.watch('photoUrl')} className="h-12 font-black uppercase text-[10px] tracking-widest bg-white shadow-sm border-slate-200"><Upload className="mr-2 h-4 w-4 text-primary"/>Importer</Button>
                          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                              const f = e.target.files?.[0]; if (!f) return;
                              const reader = new FileReader(); reader.onload = async (ev) => { form.setValue('photoUrl', await compressImage(ev.target?.result as string)); };
                              reader.readAsDataURL(f);
                          }} />
                          {form.watch('photoUrl') && <Button type="button" variant="secondary" onClick={() => form.setValue('photoUrl', '')} className="h-12 col-span-2 font-black uppercase text-[10px] tracking-widest rounded-xl"><RefreshCcw className="mr-2 h-4 w-4" />Nouvelle Capture</Button>}
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                  </div>

                  <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 space-y-4 shadow-inner">
                      <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2"><Fingerprint className="h-3 w-3" /> Identifiant Système</h4>
                      <FormField control={form.control} name="professionalId" render={({ field }) => (
                          <FormItem>
                              <FormControl><Input {...field} readOnly disabled className="bg-white border-slate-200 font-mono text-xs h-11 text-center" placeholder="Auto-généré" /></FormControl>
                          </FormItem>
                      )} />
                  </div>
              </div>

              {/* Main Form Area */}
              <div className="lg:col-span-2 space-y-12">
                  {/* Section A: Identité */}
                  <div className="space-y-6">
                      <FormSectionTitle title="I. Identité Civile" icon={User} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Nom de famille</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm uppercase font-bold" /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Prénom</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl><FormMessage /></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="gender" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Sexe</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                          <FormField control={form.control} name="birthPlace" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Lieu de naissance</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="nationality" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Nationalité</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                          <div className="sm:col-span-2">
                             <FormField control={form.control} name="address" render={({ field }) => (
                                <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Adresse Résidentielle</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                             )} />
                          </div>
                      </div>
                  </div>

                  {/* Section B: Sportif */}
                  <div className="space-y-6">
                      <FormSectionTitle title="II. Parcours Sportif" icon={Activity} />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="category" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Catégorie</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-black text-primary border-primary/20"><SelectValue placeholder="Automatique..." /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Poste Principal</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="preferredFoot" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Pied préféré</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{feetOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="number" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">N° Maillot</FormLabel><FormControl><Input type="number" {...field} className="h-11 shadow-sm font-black text-center text-lg italic" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="licenseNumber" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">N° Licence Officielle</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-mono text-sm" /></FormControl></FormItem>
                          )} />
                           <FormField control={form.control} name="status" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Statut Administratif</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-black"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{playerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                      </div>
                  </div>

                  {/* Section C: Responsable Légal */}
                  <div className="space-y-6">
                      <FormSectionTitle title="III. Responsable Légal" icon={VenetianMask} color="text-blue-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="tutorName" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Nom & Prénom du tuteur</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Lien de parenté</FormLabel><FormControl><Input {...field} placeholder="Ex: Père, Mère..." className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="tutorPhone" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Téléphone de contact</FormLabel><FormControl><Input type="tel" {...field} className="h-11 shadow-sm font-mono font-bold" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorEmail" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Email du tuteur</FormLabel><FormControl><Input type="email" {...field} className="h-11 shadow-sm font-bold" /></FormControl><FormMessage /></FormItem>
                          )} />
                      </div>
                  </div>

                  {/* Section D: Médical */}
                  <div className="bg-red-50/50 p-8 rounded-[40px] border border-red-100 space-y-6 relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-8 opacity-5">
                          <ShieldAlert size={120} />
                      </div>
                      <FormSectionTitle title="IV. Médical (Confidentiel)" icon={Stethoscope} color="text-red-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="bloodGroup" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-red-900 tracking-widest">Groupe Sanguin</FormLabel><FormControl><Input {...field} placeholder="Ex: A+" className="h-11 bg-white shadow-sm font-black text-center" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="emergencyContact" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-red-900 tracking-widest">Contact Urgence</FormLabel><FormControl><Input {...field} className="h-11 bg-white shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                      </div>
                      <FormField control={form.control} name="medicalNotes" render={({ field }) => (
                        <FormItem><FormLabel className="font-bold text-[10px] uppercase text-red-900 tracking-widest">Notes & Allergies</FormLabel><FormControl><Textarea {...field} className="min-h-[100px] bg-white shadow-sm font-medium" placeholder="Informations vitales à connaître..." /></FormControl></FormItem>
                      )} />
                  </div>

                  {/* Section E: Finance */}
                  <div className="space-y-6">
                      <FormSectionTitle title="V. Conditions Financières" icon={Banknote} color="text-green-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="feeAmount" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Montant Cotisation (MAD)</FormLabel><FormControl><Input type="number" {...field} className="h-11 shadow-sm font-black text-lg text-green-600" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="paymentFrequency" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Fréquence</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{frequencyOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="discount" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-muted-foreground tracking-widest">Réduction / Bourse</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  {/* Documents */}
                  <div className="space-y-6">
                      <div className="flex items-center justify-between border-b-2 border-slate-100 pb-4">
                          <h3 className="text-xl font-black uppercase tracking-tighter italic flex items-center gap-3"><FileText className="h-6 w-6 text-primary" />Documents Numérisés</h3>
                          <Button type="button" variant="outline" size="sm" onClick={() => append({ name: "", url: "", validityDate: "" })} className="h-10 rounded-xl font-black uppercase tracking-widest text-[9px] border-2 border-slate-200"><PlusCircle className="h-4 w-4 mr-2 text-primary" />Ajouter Fichier</Button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {fields.map((field, index) => <DocumentPickerItem key={field.id} index={index} remove={remove} form={form} />)}
                      </div>
                  </div>

                  <Button type="submit" disabled={loading} className="w-full !mt-16 font-black uppercase h-20 shadow-2xl active:scale-[0.98] transition-all text-xl tracking-[0.2em] bg-slate-900 hover:bg-slate-800 text-white rounded-[32px] border-b-8 border-primary">
                    {loading ? <Loader2 className="mr-3 h-8 w-8 animate-spin" /> : isEditMode ? "Sauvegarder les modifications" : "Valider l'Inscription Joueur"}
                  </Button>
              </div>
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
        <div className="p-4 border-2 rounded-2xl bg-white border-slate-100 space-y-4 relative group shadow-sm transition-all hover:border-primary/20">
            <Button type="button" variant="ghost" size="icon" className="absolute -top-3 -right-2 h-8 w-8 rounded-full bg-white shadow-lg border-2 text-destructive z-10" onClick={() => remove(index)}><Trash2 className="h-4 w-4" /></Button>
            <div className="space-y-3">
                <FormField control={form.control} name={`documents.${index}.name`} render={({ field }) => (
                    <FormItem>
                        <FormLabel className="font-bold text-[9px] uppercase text-slate-400 tracking-widest">Type de document</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                                <SelectTrigger className="h-10 bg-slate-50 border-transparent font-bold text-xs">
                                    <SelectValue placeholder="Sélectionner..." />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent className="z-[140]">
                                {playerDocumentTypes.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </FormItem>
                )} />
                
                <div className="flex gap-2">
                    <Button type="button" variant="outline" className={cn("flex-1 h-10 font-black uppercase tracking-widest text-[9px] rounded-xl transition-all", url ? "border-green-500 text-green-600 bg-green-50" : "border-dashed border-slate-300 bg-slate-50")} onClick={() => fileRef.current?.click()} disabled={loading}>
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : url ? <><ShieldCheck className="mr-2 h-4 w-4" />Chargé</> : <><Upload className="mr-2 h-4 w-4 text-primary" />Télécharger</>}
                    </Button>
                    {url && (
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button type="button" variant="secondary" size="icon" className="h-10 w-10 rounded-xl bg-slate-100" title="Aperçu">
                                    <Eye className="h-4 w-4" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-3xl z-[150]">
                                <DialogHeader><DialogTitle>Consultation Document</DialogTitle></DialogHeader>
                                <div className="mt-4 flex justify-center bg-slate-100 rounded-2xl overflow-hidden border p-4">
                                    <img src={url} alt="Doc" className="max-w-full h-auto max-h-[70vh] object-contain shadow-2xl" />
                                </div>
                            </DialogContent>
                        </Dialog>
                    )}
                </div>
                <input type="file" ref={fileRef} className="hidden" accept="image/*,application/pdf" onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f) return; setLoading(true);
                    const reader = new FileReader(); reader.onload = async (ev) => {
                        const result = ev.target?.result as string;
                        if (f.type.startsWith('image/')) {
                            form.setValue(`documents.${index}.url`, await compressImage(result));
                        } else {
                            form.setValue(`documents.${index}.url`, result);
                        }
                        setLoading(false);
                    }; reader.readAsDataURL(f);
                }} />
            </div>
        </div>
    );
}
