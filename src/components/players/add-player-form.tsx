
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
    Activity,
    HeartPulse,
    ShieldAlert
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, doc, updateDoc, getDocs, query, where } from "firebase/firestore";
import { createNotification } from "@/lib/notifications";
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
  name: z.string().min(2, "Nom requis."),
  firstName: z.string().min(2, "Prénom requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions),
  birthDate: z.string().min(1, "Date de naissance requise."),
  birthPlace: z.string().optional(),
  nationality: z.string().default("Marocaine"),
  address: z.string().optional(),
  city: z.string().optional(),
  category: z.string().min(1, "Catégorie requise."),
  positionMain: z.string().min(1, "Poste principal requis."),
  positionSecondary: z.string().optional(),
  preferredFoot: z.enum(feetOptions).default("Droit"),
  number: z.coerce.number().min(1).max(99).optional(),
  licenseNumber: z.string().optional(),
  registrationDate: z.string().default(format(new Date(), "dd/MM/yyyy")),
  season: z.string().default(`${new Date().getFullYear()}/${new Date().getFullYear() + 1}`),
  status: z.enum(playerStatuses).default("Actif"),
  tutorName: z.string().optional(),
  tutorRelation: z.string().optional(),
  tutorPhone: z.string().optional(),
  tutorEmail: z.string().email("Email invalide").optional().or(z.literal('')),
  tutorAddress: z.string().optional(),
  tutorCin: z.string().optional(),
  bloodGroup: z.string().optional(),
  allergies: z.string().optional(),
  medicalNotes: z.string().optional(),
  emergencyContact: z.string().optional(),
  feeAmount: z.coerce.number().optional(),
  paymentFrequency: z.enum(frequencyOptions).default("Mensuel"),
  discount: z.string().optional(),
  financialRemarks: z.string().optional(),
  coachId: z.string().optional(),
  documents: z.array(documentSchema).optional(),
  professionalId: z.string().optional(),
});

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

const formatDateInput = (value: string) => {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 4) return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4, 8)}`;
};

const DateField = ({ label, field, placeholder = "JJ/MM/AAAA" }: { label: string, field: any, placeholder?: string }) => (
    <FormItem className="flex flex-col">
        <FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">{label}</FormLabel>
        <div className="flex gap-2">
            <FormControl>
                <Input 
                    placeholder={placeholder} 
                    {...field} 
                    value={field.value || ""} 
                    onChange={(e) => field.onChange(formatDateInput(e.target.value))} 
                    className="flex-1 bg-white border-slate-300 text-slate-900 font-bold h-10 shadow-sm focus-visible:ring-emerald-500" 
                />
            </FormControl>
            <Popover>
                <PopoverTrigger asChild>
                    <Button variant="outline" size="icon" className="shrink-0 h-10 w-10 shadow-sm bg-white border-slate-300 hover:text-emerald-500">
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

const FormSectionTitle = ({ title, icon: Icon, color = "text-emerald-600" }: { title: string, icon: any, color?: string }) => (
    <div className="flex items-center gap-3 border-b border-slate-200 pb-4 mb-8">
        <div className={cn("p-2 rounded-xl bg-white border border-slate-200 shadow-sm", color)}>
            <Icon className="h-5 w-5" />
        </div>
        <h3 className="text-xl font-black uppercase tracking-tighter italic text-[#111C2E]">{title}</h3>
    </div>
);

export function AddPlayerForm({ player }: { player?: any }) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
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
        tutorEmail: "", tutorAddress: "", tutorCin: "", bloodGroup: "", allergies: "",
        medicalNotes: "", emergencyContact: "", feeAmount: undefined,
        paymentFrequency: "Mensuel" as const, discount: "", financialRemarks: "",
        coachId: "", documents: [], professionalId: "",
    };
    return { ...player, documents: player.documents || [] };
  }, [player]);

  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "documents" });

  const watchBirthDate = form.watch("birthDate");

  useEffect(() => {
    if (watchBirthDate && watchBirthDate.length === 10) {
        try {
            const birthYear = getYear(parse(watchBirthDate, "dd/MM/yyyy", new Date()));
            const age = new Date().getFullYear() - birthYear;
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
    stopCamera();
    const configs = [
        { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        { video: { facingMode: { ideal: facingMode } } },
        { video: true }
    ];
    for (const c of configs) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia(c);
            if (videoRef.current) { 
                videoRef.current.srcObject = stream; 
                await videoRef.current.play(); 
                return; 
            }
        } catch (e) {}
    }
  }, [facingMode, stopCamera]);

  useEffect(() => { 
    if (!form.watch('photoUrl')) getCamera(); 
    return () => stopCamera(); 
  }, [getCamera, stopCamera, form.watch('photoUrl')]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);
    try {
        const data = { 
          ...values, userId: user.uid, 
          professionalId: values.professionalId || `PL-${format(new Date(), "yyyyMM")}-${Math.random().toString(36).substring(2, 6).toUpperCase()}` 
        };
        let docId = "";
        if (isEditMode) {
          await updateDoc(doc(db, "players", player.id), data);
          docId = player.id;
        } else {
          const res = await addDoc(collection(db, "players"), { ...data, createdAt: new Date() });
          docId = res.id;
        }

        await createNotification({
          userId: user.uid,
          title: isEditMode ? "Mise à jour Joueur" : "Nouvelle Inscription",
          message: `${values.firstName} ${values.name} a été ${isEditMode ? 'mis à jour' : 'inscrit'} avec succès.`,
          type: "success",
          category: "player",
          link: `/dashboard/players/${docId}`
        });

        toast({ title: "Profil Joueur validé !" }); 
        router.push("/dashboard/players");
    } catch (e) { toast({ variant: "destructive", title: "Erreur technique" }); } finally { setLoading(false); }
  };

  return (
    <CardContent className="p-8 bg-white">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="lg:col-span-1 space-y-8">
                  <div className="space-y-4">
                      <div className="aspect-[3/4] bg-slate-900 rounded-3xl border-8 border-slate-800 flex items-center justify-center relative overflow-hidden shadow-2xl group">
                            <video 
                                ref={videoRef} 
                                className={cn(
                                    "w-full h-full object-cover", 
                                    facingMode === 'user' && "scale-x-[-1]",
                                    form.watch('photoUrl') && "hidden"
                                )} 
                                autoPlay 
                                muted 
                                playsInline 
                            />
                            {form.watch('photoUrl') && (
                                <img src={form.watch('photoUrl')} className="w-full h-full object-cover" alt="Capture" />
                            )}
                            {!form.watch('photoUrl') && (
                                <Button 
                                    type="button" 
                                    variant="secondary" 
                                    size="icon" 
                                    onClick={(e) => { e.preventDefault(); setFacingMode(p => p === 'user' ? 'environment' : 'user'); }} 
                                    className="absolute bottom-4 right-4 h-12 w-12 rounded-full bg-white shadow-xl border-2 border-emerald-500 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all z-20"
                                >
                                    <RotateCw className="h-6 w-6" />
                                </Button>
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
                              } else {
                                  getCamera();
                              }
                          }} disabled={!!form.watch('photoUrl')} className="h-12 font-black uppercase text-[10px] tracking-widest bg-white border-slate-300 shadow-sm text-[#111C2E]"><Camera className="mr-2 h-4 w-4 text-emerald-600"/>Capturer</Button>
                          <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={!!form.watch('photoUrl')} className="h-12 font-black uppercase text-[10px] tracking-widest bg-white border-slate-300 shadow-sm text-[#111C2E]"><Upload className="mr-2 h-4 w-4 text-emerald-600"/>Importer</Button>
                          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                              const f = e.target.files?.[0]; if (f) {
                                  const reader = new FileReader(); reader.onload = async (ev) => { form.setValue('photoUrl', await compressImage(ev.target?.result as string)); };
                                  reader.readAsDataURL(f);
                              }
                          }} />
                          {form.watch('photoUrl') && <Button type="button" variant="secondary" onClick={() => form.setValue('photoUrl', '')} className="h-12 col-span-2 font-black uppercase text-[10px] tracking-widest rounded-xl shadow-md"><RefreshCcw className="mr-2 h-4 w-4" />Nouvelle Capture</Button>}
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-12">
                  <div className="space-y-6">
                      <FormSectionTitle title="I. Identité Civile" icon={User} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Nom de famille</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm uppercase font-bold border-slate-300 bg-white text-slate-900" /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Prénom</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" /></FormControl><FormMessage /></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="gender" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Sexe</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold border-slate-300 text-slate-900"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                          <FormField control={form.control} name="birthPlace" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Lieu de naissance</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  <div className="space-y-6">
                      <FormSectionTitle title="II. Parcours Sportif" icon={Activity} />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                          <FormField control={form.control} name="category" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Catégorie</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-black text-emerald-600 border-emerald-200"><SelectValue placeholder="Automatique..." /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Poste Principal</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold border-slate-300 text-slate-900"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="preferredFoot" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Pied préféré</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger className="h-11 shadow-sm bg-white font-bold border-slate-300 text-slate-900"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent className="z-[130]">{feetOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                      </div>
                  </div>

                  <div className="space-y-6">
                      <FormSectionTitle title="III. Responsable Légal" icon={VenetianMask} color="text-blue-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <FormField control={form.control} name="tutorName" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Nom & Prénom du tuteur</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Lien de parenté</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" placeholder="Ex: Père, Mère..." /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorPhone" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Téléphone de contact</FormLabel><FormControl><Input type="tel" {...field} className="h-11 shadow-sm font-mono font-bold border-slate-300 bg-white text-slate-900" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorEmail" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">Email Tuteur</FormLabel><FormControl><Input type="email" {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name="tutorCin" render={({ field }) => (
                            <FormItem><FormLabel className="font-bold text-[10px] uppercase text-[#111C2E] tracking-widest">N° CIN Tuteur</FormLabel><FormControl><Input {...field} className="h-11 shadow-sm font-bold border-slate-300 bg-white text-slate-900" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  <Button type="submit" disabled={loading} className="w-full !mt-16 font-black uppercase h-20 shadow-2xl active:scale-[0.98] transition-all text-xl tracking-[0.2em] bg-[#111C2E] hover:bg-[#1B2A41] text-white rounded-[32px] border-b-8 border-emerald-500">
                    {loading ? <Loader2 className="mr-3 h-8 w-8 animate-spin" /> : isEditMode ? "Sauvegarder les modifications" : "Valider l'Inscription Joueur"}
                  </Button>
              </div>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}
