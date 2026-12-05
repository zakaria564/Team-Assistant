"use client";

import { useForm } from "react-hook-form";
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
    User, 
    Activity, 
    HeartPulse, 
    VenetianMask, 
    Upload, 
    Calendar as CalendarIcon, 
    RotateCw,
    ShieldCheck,
    Fingerprint,
    MapPin,
    Globe,
    Ruler,
    Weight,
    Shirt,
    Star,
    ArrowRight,
    Search,
    Home,
    Plus,
    CheckCircle2,
    ShieldAlert,
    PhoneCall,
    Mail,
    History,
    MessageSquare
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, doc, updateDoc, getDocs, query, where, limit, getDoc, writeBatch } from "firebase/firestore";
import { useRouter, useSearchParams } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, parse } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

const playerStatuses = ["Actif", "Inactif", "Suspendu", "En attente"] as const;
const genderOptions = ["Masculin", "Féminin"] as const;
const feetOptions = ["Droit", "Gauche", "Les deux"] as const;
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Inconnu"] as const;
const playerCategories = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];
const playerPositions = [
    "Gardien de but", "Défenseur Central", "Arrière Latéral", "Milieu Défensif", 
    "Milieu Central", "Milieu Offensif", "Ailier", "Attaquant de pointe", "Avant-centre"
];
const nationalities = ["Marocaine", "Française", "Espagnole", "Algérienne", "Tunisienne", "Sénégalaise", "Ivoirienne", "Autre"];

const formSchema = z.object({
  guardianId: z.string().optional(),
  guardianFirstName: z.string().optional().or(z.literal('')),
  guardianLastName: z.string().optional().or(z.literal('')),
  guardianCin: z.string().optional().or(z.literal('')),
  guardianPhone: z.string().optional().or(z.literal('')),
  guardianWhatsapp: z.string().optional().or(z.literal('')),
  guardianEmail: z.string().optional().or(z.literal('')),
  guardianAddress: z.string().optional().or(z.literal('')),
  tutorRelation: z.string().min(1, "Relation requise."),

  name: z.string().min(2, "Nom de famille requis."),
  firstName: z.string().min(2, "Prénom requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions, { required_error: "Le genre est obligatoire." }),
  birthDate: z.string().min(1, "Date de naissance requise."),
  birthPlace: z.string().optional().or(z.literal('')),
  nationality: z.string().default("Marocaine"),
  cin: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  email: z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  category: z.string().min(1, "Catégorie requise."),
  positionMain: z.string().min(1, "Poste principal requis."),
  positionSecondary: z.string().optional().or(z.literal('')),
  preferredFoot: z.enum(feetOptions).default("Droit"),
  number: z.coerce.string().optional(),
  licenseNumber: z.string().optional().or(z.literal('')),
  registrationDate: z.string(),
  status: z.enum(playerStatuses).default("Actif"),
  previousClubs: z.string().optional().or(z.literal('')),
  bloodGroup: z.enum(bloodGroups).default("Inconnu"),
  heightCm: z.coerce.string().optional(),
  weightKg: z.coerce.string().optional(),
  allergies: z.string().optional().or(z.literal('')),
  medicalNotes: z.string().optional().or(z.literal('')),
  emergencyContact: z.string().optional().or(z.literal('')),
  emergencyPhone: z.string().optional().or(z.literal('')),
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

const DateField = ({ label, field, disabled = false }: { label: string, field: any, disabled?: boolean }) => (
    <FormItem className="flex flex-col">
        <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest leading-none mb-2">{label}</FormLabel>
        <div className="flex gap-2">
            <FormControl>
                <Input 
                    placeholder="JJ/MM/AAAA" 
                    {...field} 
                    value={field.value || ""} 
                    onChange={(e) => !disabled && field.onChange(formatDateInput(e.target.value))} 
                    className={cn("flex-1 elite-input", disabled && "opacity-50 cursor-not-allowed")}
                    readOnly={disabled}
                />
            </FormControl>
            {!disabled && (
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="ghost" size="icon" className="shrink-0 h-12 w-12 rounded-2xl bg-muted/30 text-primary hover:bg-muted/50 border border-border shadow-sm">
                            <CalendarIcon className="h-5 w-5" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[120]" align="end">
                        <Calendar 
                            mode="single" 
                            selected={field.value && field.value.length === 10 ? parse(field.value, "dd/MM/yyyy", new Date()) : undefined} 
                            onSelect={(date) => date && field.onChange(format(date, "dd/MM/yyyy"))} 
                            initialFocus 
                        />
                    </PopoverContent>
                </Popover>
            )}
        </div>
        <FormMessage />
    </FormItem>
);

const FormSectionTitle = ({ title, icon: Icon, color = "text-primary" }: { title: string, icon: any, color?: string }) => (
    <div className="flex items-center gap-4 mb-8">
        <div className={cn("h-12 w-12 rounded-2xl bg-muted/20 border border-border flex items-center justify-center shadow-sm", color)}>
            <Icon className="h-6 w-6" />
        </div>
        <h3 className="text-2xl font-black uppercase tracking-tighter italic text-foreground leading-none">{title}</h3>
    </div>
);

export function AddPlayerForm({ player, onNext, initialData, isWizard }: any) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [guardianMode, setGuardianMode] = useState<'search' | 'create' | 'selected'>('search');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedGuardian, setSelectedGuardian] = useState<any>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  
  const { toast } = useToast();
  const router = useRouter();
  const isEditMode = !!player;

  const defaultValues = useMemo(() => {
    const base = {
        guardianId: "", guardianFirstName: "", guardianLastName: "", guardianCin: "", guardianPhone: "", guardianWhatsapp: "", guardianEmail: "", guardianAddress: "", tutorRelation: "Père",
        name: "", firstName: "", photoUrl: "", gender: "Masculin" as const, birthDate: "",
        birthPlace: "", nationality: "Marocaine", cin: "", address: "", city: "", email: "", phone: "",
        category: "", positionMain: "", positionSecondary: "", preferredFoot: "Droit" as const,
        number: "", licenseNumber: "", 
        registrationDate: "",
        status: "Actif" as const, previousClubs: "", bloodGroup: "Inconnu" as const, heightCm: "", weightKg: "", allergies: "", medicalNotes: "",
        emergencyContact: "", emergencyPhone: "",
    };
    const current = player || initialData || {};
    return { ...base, ...current, number: current.number?.toString() || "" };
  }, [player, initialData]);

  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues });

  useEffect(() => {
    const gid = player?.guardianId || initialData?.guardianId;
    if (gid && user) {
        getDoc(doc(db, "guardians", gid)).then(snap => {
            if (snap.exists()) {
                const gData = snap.data();
                setSelectedGuardian({ id: snap.id, ...gData });
                setGuardianMode('selected');
                form.setValue('guardianId', snap.id);
                // Populate tuteur fields for potential editing
                form.setValue('guardianFirstName', gData.firstName || '');
                form.setValue('guardianLastName', gData.lastName || '');
                form.setValue('guardianPhone', gData.phone || '');
                form.setValue('guardianWhatsapp', gData.whatsapp || '');
                form.setValue('guardianCin', gData.cin || '');
                form.setValue('guardianEmail', gData.email || '');
                form.setValue('guardianAddress', gData.address || '');
            }
        });
    }
  }, [player, initialData, user, form]);

  const handleGuardianSearch = async (term: string) => {
      if (term.length < 3) return;
      setSearching(true);
      try {
          const q = query(collection(db, "guardians"), where("userId", "==", user?.uid), where("phone", "==", term), limit(5));
          const snap = await getDocs(q);
          setSearchResults(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (e) { console.error(e); } finally { setSearching(false); }
  };

  const selectGuardian = (g: any) => {
      setSelectedGuardian(g);
      form.setValue('guardianId', g.id);
      form.setValue('guardianFirstName', g.firstName || '');
      form.setValue('guardianLastName', g.lastName || '');
      form.setValue('guardianPhone', g.phone || '');
      form.setValue('guardianWhatsapp', g.whatsapp || '');
      form.setValue('guardianCin', g.cin || '');
      form.setValue('guardianEmail', g.email || '');
      form.setValue('guardianAddress', g.address || '');
      setGuardianMode('selected');
      toast({ title: "Tuteur sélectionné" });
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (guardianMode === 'search' && !selectedGuardian) {
        toast({ variant: "destructive", title: "Tuteur requis", description: "Veuillez rechercher ou créer un tuteur." });
        return;
    }
    if (isWizard && onNext) { onNext(values); return; }
    if (isEditMode && !user) return;
    setLoading(true);
    try {
        if (isEditMode && player?.id) { 
          const batch = writeBatch(db);
          
          // 1. Update Player Doc
          const playerRef = doc(db, "players", player.id);
          const { 
              guardianFirstName, guardianLastName, guardianCin, guardianPhone, 
              guardianWhatsapp, guardianEmail, guardianAddress, ...playerValues 
          } = values;
          
          batch.update(playerRef, {
              ...playerValues,
              tutorPhone: guardianPhone || playerValues.phone
          });

          // 2. Update Guardian Doc (if ID present)
          if (values.guardianId) {
              const guardianRef = doc(db, "guardians", values.guardianId);
              batch.update(guardianRef, {
                  firstName: guardianFirstName,
                  lastName: guardianLastName,
                  phone: guardianPhone,
                  whatsapp: guardianWhatsapp,
                  cin: guardianCin,
                  email: guardianEmail,
                  address: guardianAddress
              });
          }

          await batch.commit();
          toast({ title: "Modifications enregistrées" });
          router.push("/dashboard/players");
        }
    } catch (e) { 
        console.error(e);
        toast({ variant: "destructive", title: "Erreur technique" }); 
    } finally { setLoading(false); }
  };

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) { (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop()); videoRef.current.srcObject = null; }
  }, []);

  const getCamera = useCallback(async () => {
    stopCamera();
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode } } });
        if (videoRef.current) { videoRef.current.srcObject = stream; try { await videoRef.current.play(); } catch (e) {} }
    } catch (e) { console.error(e); }
  }, [facingMode, stopCamera]);

  useEffect(() => { if (!form.watch('photoUrl')) getCamera(); return () => stopCamera(); }, [getCamera, stopCamera, form.watch('photoUrl')]);

  return (
    <CardContent className="p-8 bg-transparent">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="lg:col-span-1">
                  <div className="sticky top-8 space-y-6">
                      <div className="aspect-[4/5] bg-muted/10 rounded-[40px] border-8 border-border flex items-center justify-center relative overflow-hidden shadow-2xl">
                            <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]", form.watch('photoUrl') && "hidden")} autoPlay muted playsInline />
                            {form.watch('photoUrl') && <img src={form.watch('photoUrl')} className="w-full h-full object-cover" alt="Capture" />}
                            {!form.watch('photoUrl') && (
                                <Button type="button" variant="ghost" size="icon" onClick={() => setFacingMode(p => p === 'user' ? 'environment' : 'user')} className="absolute bottom-6 right-6 h-14 w-14 rounded-2xl bg-primary text-primary-foreground shadow-2xl z-20">
                                    <RotateCw className="h-7 w-7" />
                                </Button>
                            )}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <Button type="button" variant="secondary" onClick={async () => {
                              if (videoRef.current && canvasRef.current) {
                                  const c = canvasRef.current; const ctx = c.getContext('2d');
                                  if (ctx) {
                                      c.width = videoRef.current.videoWidth; c.height = videoRef.current.videoHeight;
                                      if (facingMode === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
                                      ctx.drawImage(videoRef.current, 0, 0);
                                      form.setValue('photoUrl', await compressImage(c.toDataURL('image/jpeg', 0.9)));
                                      stopCamera();
                                  }
                              } else getCamera();
                          }} disabled={!!form.watch('photoUrl')} className="h-14 bg-muted/20 border-none rounded-2xl text-[10px] font-black uppercase tracking-widest"><Camera className="mr-3 h-5 w-5 text-primary"/>Capturer</Button>
                          <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={!!form.watch('photoUrl')} className="h-14 bg-muted/20 border-none rounded-2xl text-[10px] font-black uppercase tracking-widest"><Upload className="mr-3 h-5 w-5 text-primary"/>Importer</Button>
                          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                              const f = e.target.files?.[0]; if (f) {
                                  const reader = new FileReader(); reader.onload = async (ev) => { if(ev.target?.result) form.setValue('photoUrl', await compressImage(ev.target.result as string)); };
                                  reader.readAsDataURL(f);
                              }
                          }} />
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-16 pb-20">
                  <div className="space-y-8">
                      <FormSectionTitle title="I. Responsable Légal" icon={Home} color="text-emerald-500" />
                      {!isEditMode && guardianMode !== 'selected' && (
                          <div className="space-y-6">
                              <div className="grid grid-cols-2 gap-4">
                                  <Button type="button" variant={guardianMode === 'search' ? 'default' : 'outline'} onClick={() => setGuardianMode('search')} className="h-14 rounded-2xl font-black text-[10px] uppercase tracking-widest">Rechercher Tuteur</Button>
                                  <Button type="button" variant={guardianMode === 'create' ? 'default' : 'outline'} onClick={() => setGuardianMode('create')} className="h-14 rounded-2xl font-black text-[10px] uppercase tracking-widest">Nouveau Tuteur</Button>
                              </div>
                              {guardianMode === 'search' && (
                                  <div className="space-y-4">
                                      <div className="relative">
                                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                                          <Input placeholder="Taper le numéro de téléphone..." className="pl-12 h-14 rounded-2xl elite-input" onChange={(e) => handleGuardianSearch(e.target.value)} />
                                      </div>
                                      {searching && <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />}
                                      <div className="space-y-2">
                                          {searchResults.map(g => (
                                              <div key={g.id} onClick={() => selectGuardian(g)} className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between hover:border-primary cursor-pointer transition-all">
                                                  <div className="flex items-center gap-4">
                                                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase italic">{g.lastName.charAt(0)}</div>
                                                      <div>
                                                          <p className="text-sm font-black uppercase text-white">{g.firstName} {g.lastName}</p>
                                                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{g.phone}</p>
                                                      </div>
                                                  </div>
                                                  <Plus className="h-5 w-5 text-primary" />
                                              </div>
                                          ))}
                                      </div>
                                  </div>
                              )}
                          </div>
                      )}
                      {(guardianMode === 'create' || isEditMode || (guardianMode === 'selected' && !isWizard)) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                              <FormField control={form.control} name="guardianFirstName" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Prénom Tuteur</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                              )} />
                              <FormField control={form.control} name="guardianLastName" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nom Tuteur</FormLabel><FormControl><Input {...field} className="elite-input uppercase font-black" /></FormControl></FormItem>
                              )} />
                              <FormField control={form.control} name="guardianPhone" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Téléphone Tuteur</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                              )} />
                              <FormField control={form.control} name="guardianWhatsapp" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">WhatsApp Tuteur</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                              )} />
                              <FormField control={form.control} name="guardianCin" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">CIN Tuteur</FormLabel><FormControl><Input {...field} className="elite-input uppercase font-black" /></FormControl></FormItem>
                              )} />
                          </div>
                      )}
                      {guardianMode === 'selected' && selectedGuardian && isWizard && (
                          <div className="p-6 bg-primary/5 border-2 border-primary/20 rounded-[32px] flex items-center justify-between">
                              <div className="flex items-center gap-6">
                                  <div className="h-16 w-16 rounded-[24px] bg-primary flex items-center justify-center text-[#0B1220] font-black text-2xl italic">{selectedGuardian.lastName?.charAt(0)}</div>
                                  <div>
                                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">FAMILLE SÉLECTIONNÉE</p>
                                      <h4 className="text-2xl font-black uppercase italic tracking-tighter text-white leading-none">{selectedGuardian.firstName} {selectedGuardian.lastName}</h4>
                                      <p className="text-xs font-mono font-bold text-primary mt-2">{selectedGuardian.phone}</p>
                                  </div>
                              </div>
                              <Button type="button" variant="ghost" onClick={() => { setGuardianMode('search'); setSelectedGuardian(null); form.setValue('guardianId', ''); }} className="text-red-500 font-black text-[10px] uppercase">Changer</Button>
                          </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                          <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Lien avec l'enfant</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="Père">Père</SelectItem><SelectItem value="Mère">Mère</SelectItem><SelectItem value="Tuteur légal">Tuteur légal</SelectItem></SelectContent></Select>
                            </FormItem>
                          )} />
                      </div>
                  </div>

                  <div className="space-y-8">
                      <FormSectionTitle title="II. Identité de l'Enfant" icon={User} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                          <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nom de famille</FormLabel><FormControl><Input {...field} className="elite-input uppercase font-black" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Prénom</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="gender" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Genre (Vital pour Diplômes)</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-black text-primary"><SelectValue placeholder="Sélectionner..." /></SelectTrigger></FormControl><SelectContent>{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                                <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                        <FormField control={form.control} name="category" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Catégorie</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-black text-primary"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Poste Principal</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                      </div>
                  </div>

                  <div className="pt-10">
                      <Button type="submit" disabled={loading} className="w-full h-20 bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[32px] font-black uppercase text-xl italic tracking-tighter shadow-2xl transition-all">
                        {loading ? <Loader2 className="mr-3 h-8 w-8 animate-spin" /> : isWizard ? (<>Étape suivante : Finances <ArrowRight className="ml-3 h-6 w-6" /></>) : "Enregistrer les modifications"}
                      </Button>
                  </div>
              </div>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}
