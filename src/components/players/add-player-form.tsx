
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
    MessageSquare,
    Stethoscope,
    UserPlus,
    X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, doc, updateDoc, getDocs, query, where, limit, getDoc, writeBatch } from "firebase/firestore";
import { useRouter } from "next/navigation";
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
  registrationDate: z.string().optional().or(z.literal('')),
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

const FormSectionTitle = ({ title, icon: Icon, color = "text-primary", extra }: { title: string, icon: any, color?: string, extra?: React.ReactNode }) => (
    <div className="flex items-center justify-between mb-8 pt-8 first:pt-0">
        <div className="flex items-center gap-4">
            <div className={cn("h-12 w-12 rounded-2xl bg-muted/20 border border-border flex items-center justify-center shadow-sm", color)}>
                <Icon className="h-6 w-6" />
            </div>
            <h3 className="text-2xl font-black uppercase tracking-tighter italic text-foreground leading-none">{title}</h3>
        </div>
        {extra}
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
        registrationDate: format(new Date(), "dd/MM/yyyy"),
        status: "Actif" as const, previousClubs: "", bloodGroup: "Inconnu" as const, heightCm: "", weightKg: "", allergies: "", medicalNotes: "",
        emergencyContact: "", emergencyPhone: "",
    };
    const current = player || initialData || {};
    return { ...base, ...current, number: current.number?.toString() || "" };
  }, [player, initialData]);

  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues });

  // Initialisation du tuteur en mode édition
  useEffect(() => {
    const gid = player?.guardianId || initialData?.guardianId;
    if (gid && user) {
        getDoc(doc(db, "guardians", gid)).then(snap => {
            if (snap.exists()) {
                const gData = snap.data();
                setSelectedGuardian({ id: snap.id, ...gData });
                setGuardianMode('selected');
                
                // On met à jour les champs du formulaire avec les données du tuteur
                form.setValue('guardianId', snap.id);
                form.setValue('guardianFirstName', gData.firstName || '');
                form.setValue('guardianLastName', gData.lastName || '');
                form.setValue('guardianPhone', gData.phone || '');
                form.setValue('guardianWhatsapp', gData.whatsapp || '');
                form.setValue('guardianCin', gData.cin || '');
                form.setValue('guardianEmail', gData.email || '');
                form.setValue('guardianAddress', gData.address || '');
                
                // Pour l'édition, on s'assure que le lien de parenté est celui du joueur
                if (player?.tutorRelation) {
                    form.setValue('tutorRelation', player.tutorRelation);
                }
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
      toast({ title: "Tuteur sélectionné avec succès" });
  };

  const handleResetGuardianSelection = () => {
      setSelectedGuardian(null);
      form.setValue('guardianId', "");
      setGuardianMode('search');
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    // Si on est en mode recherche et qu'aucun tuteur n'est sélectionné -> Erreur
    if (guardianMode === 'search' && !selectedGuardian) {
        toast({ variant: "destructive", title: "Tuteur requis", description: "Veuillez rechercher un tuteur existant ou en créer un nouveau." });
        return;
    }
    
    // Si on est en mode création, on vérifie que les champs obligatoires sont remplis
    if (guardianMode === 'create') {
        if (!values.guardianFirstName || !values.guardianLastName || !values.guardianPhone) {
            toast({ variant: "destructive", title: "Infos tuteur incomplètes", description: "Le nom, prénom et téléphone du tuteur sont obligatoires." });
            return;
        }
    }

    if (isWizard && onNext) { onNext(values); return; }
    if (isEditMode && !user) return;
    
    setLoading(true);
    try {
        if (isEditMode && player?.id) { 
          const batch = writeBatch(db);
          const playerRef = doc(db, "players", player.id);
          const { 
              guardianFirstName, guardianLastName, guardianCin, guardianPhone, 
              guardianWhatsapp, guardianEmail, guardianAddress, ...playerValues 
          } = values;
          
          batch.update(playerRef, {
              ...playerValues,
              tutorPhone: guardianPhone || playerValues.phone
          });

          // Mise à jour du tuteur s'il existe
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
        toast({ variant: "destructive", title: "Erreur technique", description: "Une erreur est survenue lors de la sauvegarde." }); 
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
                      {form.watch('photoUrl') && <Button type="button" variant="ghost" onClick={() => form.setValue('photoUrl', '')} className="w-full text-red-500 font-black text-[10px] uppercase"><RefreshCcw className="mr-2 h-4 w-4" /> Recommencer</Button>}
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-16 pb-20">
                  {/* I. RESPONSABLE LÉGAL */}
                  <div className="space-y-8">
                      <FormSectionTitle 
                        title="I. Responsable Légal" 
                        icon={Home} 
                        color="text-emerald-500" 
                        extra={
                            (guardianMode === 'selected' || guardianMode === 'create') && (
                                <Button type="button" variant="ghost" onClick={handleResetGuardianSelection} className="h-10 text-[9px] font-black uppercase tracking-widest text-slate-500 bg-white/5 px-4 rounded-xl">
                                    <X className="mr-2 h-3.5 w-3.5" /> Changer de tuteur
                                </Button>
                            )
                        }
                      />
                      
                      {guardianMode === 'search' && (
                          <div className="space-y-6">
                              <div className="grid grid-cols-2 gap-4">
                                  <Button type="button" variant="default" className="h-14 rounded-2xl font-black text-[10px] uppercase tracking-widest bg-primary text-[#0B1220]">
                                      <Search className="mr-2 h-4 w-4" /> Rechercher Tuteur
                                  </Button>
                                  <Button type="button" variant="outline" onClick={() => setGuardianMode('create')} className="h-14 rounded-2xl font-black text-[10px] uppercase tracking-widest border-white/5 bg-white/5">
                                      <UserPlus className="mr-2 h-4 w-4" /> Nouveau Tuteur
                                  </Button>
                              </div>
                              <div className="space-y-4">
                                  <div className="relative">
                                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                                      <Input placeholder="Taper le numéro de téléphone du parent..." className="pl-12 h-14 rounded-2xl elite-input" onChange={(e) => handleGuardianSearch(e.target.value)} />
                                  </div>
                                  {searching && <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />}
                                  <div className="space-y-2">
                                      {searchResults.map(g => (
                                          <div key={g.id} onClick={() => selectGuardian(g)} className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between hover:border-primary cursor-pointer transition-all group">
                                              <div className="flex items-center gap-4">
                                                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase italic text-lg">{g.lastName.charAt(0)}</div>
                                                  <div>
                                                      <p className="text-sm font-black uppercase text-white group-hover:text-primary transition-colors">{g.firstName} {g.lastName}</p>
                                                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{g.phone}</p>
                                                  </div>
                                              </div>
                                              <Plus className="h-6 w-6 text-primary group-hover:scale-125 transition-transform" />
                                          </div>
                                      ))}
                                      {searchResults.length === 0 && !searching && (
                                          <p className="text-center text-[10px] font-bold text-slate-600 uppercase tracking-widest py-4 italic">Aucun tuteur correspondant à ce numéro</p>
                                      )}
                                  </div>
                              </div>
                          </div>
                      )}

                      {(guardianMode === 'create' || guardianMode === 'selected') && (
                          <div className="space-y-8 animate-in fade-in duration-500">
                              <div className="flex items-center gap-2 mb-2">
                                  <Badge className={cn("text-[8px] font-black uppercase tracking-widest px-3", guardianMode === 'selected' ? "bg-emerald-500/10 text-emerald-500" : "bg-blue-500/10 text-blue-500")}>
                                      {guardianMode === 'selected' ? "Tuteur Existant Sélectionné" : "Création d'un Nouveau Tuteur"}
                                  </Badge>
                              </div>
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
                                  <FormField control={form.control} name="guardianEmail" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Email Tuteur</FormLabel><FormControl><Input type="email" {...field} className="elite-input" /></FormControl></FormItem>
                                  )} />
                                  <div className="sm:col-span-2">
                                    <FormField control={form.control} name="guardianAddress" render={({ field }) => (
                                        <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Adresse Tuteur</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[80px]" /></FormControl></FormItem>
                                    )} />
                                  </div>
                                  <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Lien avec l'enfant</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="Père">Père</SelectItem><SelectItem value="Mère">Mère</SelectItem><SelectItem value="Tuteur légal">Tuteur légal</SelectItem></SelectContent></Select>
                                    </FormItem>
                                  )} />
                              </div>
                          </div>
                      )}
                  </div>

                  {/* II. IDENTITÉ DE L'ENFANT */}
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
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Genre</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-black text-primary"><SelectValue placeholder="Sélectionner..." /></SelectTrigger></FormControl><SelectContent>{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                      </div>
                  </div>

                  {/* III. ÉTAT CIVIL & CONTACT JOUEUR */}
                  <div className="space-y-8">
                      <FormSectionTitle title="III. État Civil & Contact" icon={Fingerprint} color="text-blue-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                          <FormField control={form.control} name="nationality" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nationalité</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Marocaine"}>
                                    <FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent><ScrollArea className="h-80">{nationalities.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</ScrollArea></SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthPlace" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Lieu de naissance</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="cin" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">N° CIN / ID Joueur</FormLabel><FormControl><Input {...field} className="elite-input font-mono" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="phone" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Téléphone Personnel</FormLabel><FormControl><Input type="tel" {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="email" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Email Personnel</FormLabel><FormControl><Input type="email" {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="city" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Ville</FormLabel><FormControl><Input {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <div className="sm:col-span-2">
                            <FormField control={form.control} name="address" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Adresse Résidentielle</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[80px]" /></FormControl></FormItem>
                            )} />
                          </div>
                      </div>
                  </div>

                  {/* IV. PROFIL SPORTIF */}
                  <div className="space-y-8">
                      <FormSectionTitle title="IV. Profil Sportif" icon={Shirt} color="text-orange-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                          <FormField control={form.control} name="category" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Catégorie</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-black text-primary"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="status" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Statut Dossier</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Actif"}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Poste Principal</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionSecondary" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Poste Secondaire</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="preferredFoot" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Pied Fort</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Droit"}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{feetOptions.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="number" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">N° de Maillot</FormLabel><FormControl><Input type="number" {...field} className="elite-input font-black text-lg" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="licenseNumber" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Numéro de Licence</FormLabel><FormControl><Input {...field} className="elite-input font-mono" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="registrationDate" render={({ field }) => <DateField label="Date d'inscription" field={field} />} />
                          <div className="sm:col-span-2">
                            <FormField control={form.control} name="previousClubs" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Clubs Précédents</FormLabel><FormControl><Textarea {...field} placeholder="Liste des clubs passés..." className="elite-input min-h-[80px]" /></FormControl></FormItem>
                            )} />
                          </div>
                      </div>
                  </div>

                  {/* V. SANTÉ & URGENCE */}
                  <div className="space-y-8">
                      <FormSectionTitle title="V. Santé & Urgence" icon={HeartPulse} color="text-red-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                          <FormField control={form.control} name="bloodGroup" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Groupe Sanguin</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Inconnu"}><FormControl><SelectTrigger className="elite-input font-bold"><SelectValue /></SelectTrigger></FormControl><SelectContent>{bloodGroups.map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent></Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="heightCm" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Taille (cm)</FormLabel><FormControl><Input type="number" {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="weightKg" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Poids (kg)</FormLabel><FormControl><Input type="number" {...field} className="elite-input" /></FormControl></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 gap-8">
                          <FormField control={form.control} name="allergies" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Allergies / Contre-indications</FormLabel><FormControl><Input {...field} className="elite-input border-red-200" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="medicalNotes" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Observations Médicales</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[80px]" /></FormControl></FormItem>
                          )} />
                      </div>
                      <div className="p-6 bg-red-50 dark:bg-red-950/10 rounded-[32px] border-2 border-dashed border-red-200 dark:border-red-500/20 space-y-6">
                          <h4 className="text-xs font-black uppercase tracking-widest text-red-600 flex items-center gap-2"><PhoneCall className="h-4 w-4" /> Contact d'urgence</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                              <FormField control={form.control} name="emergencyContact" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-red-400 tracking-widest">Nom du contact</FormLabel><FormControl><Input {...field} className="bg-white dark:bg-slate-900 border-red-200" /></FormControl></FormItem>
                              )} />
                              <FormField control={form.control} name="emergencyPhone" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-red-400 tracking-widest">Téléphone d'urgence</FormLabel><FormControl><Input {...field} className="bg-white dark:bg-slate-900 border-red-200" /></FormControl></FormItem>
                              )} />
                          </div>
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
