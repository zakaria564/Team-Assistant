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
    Upload, 
    Calendar as CalendarIcon, 
    RotateCw,
    ShieldCheck,
    Fingerprint,
    MapPin,
    Shirt,
    Star,
    ArrowRight,
    Search,
    Home,
    Plus,
    PhoneCall,
    Mail,
    History,
    X,
    Users,
    ChevronRight,
    UserPlus,
    CheckCircle2,
    AlertCircle,
    Stethoscope,
    ShieldAlert,
    Globe,
    VenetianMask
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, doc, updateDoc, getDocs, query, where, limit, getDoc, writeBatch, serverTimestamp } from "firebase/firestore";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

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
  // Guardian Fields
  guardianId: z.string().optional(),
  guardianFirstName: z.string().optional().or(z.literal('')),
  guardianLastName: z.string().optional().or(z.literal('')),
  guardianCin: z.string().optional().or(z.literal('')),
  guardianPhone: z.string().optional().or(z.literal('')),
  guardianWhatsapp: z.string().optional().or(z.literal('')),
  guardianEmail: z.string().optional().or(z.literal('')),
  guardianAddress: z.string().optional().or(z.literal('')),
  tutorRelation: z.string().min(1, "Relation requise."),

  // Player Basic Fields
  name: z.string().min(2, "Nom de famille requis."),
  firstName: z.string().min(2, "Prénom requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions, { required_error: "Le genre est obligatoire." }),
  birthDate: z.string().min(1, "Date de naissance requise."),
  birthPlace: z.string().optional().or(z.literal('')),
  nationality: z.string().default("Marocaine"),
  cin: z.string().optional().or(z.literal('')),
  
  // Player Contact/Residence
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  email: z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  
  // Player Sport Fields
  category: z.string().min(1, "Catégorie requise."),
  positionMain: z.string().min(1, "Poste principal requis."),
  positionSecondary: z.string().optional().or(z.literal('')),
  preferredFoot: z.enum(feetOptions).default("Droit"),
  number: z.coerce.string().optional(),
  licenseNumber: z.string().optional().or(z.literal('')),
  registrationDate: z.string().optional().or(z.literal('')),
  status: z.enum(playerStatuses).default("Actif"),
  previousClubs: z.string().optional().or(z.literal('')),
  
  // Health & Emergency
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
                    className={cn("flex-1 elite-input h-12", disabled && "opacity-50 cursor-not-allowed")}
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pt-8 first:pt-0">
        <div className="flex items-center gap-4">
            <div className={cn("h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-muted/20 border border-border flex items-center justify-center shadow-sm", color)}>
                <Icon className="h-5 w-5 md:h-6 md:w-6" />
            </div>
            <h3 className="text-xl md:text-2xl font-black uppercase tracking-tighter italic text-foreground leading-none">{title}</h3>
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
  const [guardianChildren, setGuardianChildren] = useState<any[]>([]);
  const [isCameraActive, setIsCameraActive] = useState(false);
  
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

  const form = useForm<z.infer<typeof formSchema>>({ 
    resolver: zodResolver(formSchema), 
    defaultValues 
  });

  const fetchGuardianDetails = useCallback(async (gid: string) => {
    if (!user || !gid) return;
    try {
        const [gSnap, childrenSnap] = await Promise.all([
            getDoc(doc(db, "guardians", gid)),
            getDocs(query(collection(db, "players"), where("guardianId", "==", gid), where("userId", "==", user.uid)))
        ]);

        if (gSnap.exists()) {
            const gData = gSnap.data();
            setSelectedGuardian({ id: gSnap.id, ...gData });
            setGuardianChildren(childrenSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            
            form.setValue('guardianId', gSnap.id);
            form.setValue('guardianFirstName', gData.firstName || '');
            form.setValue('guardianLastName', gData.lastName || '');
            form.setValue('guardianPhone', gData.phone || '');
            form.setValue('guardianWhatsapp', gData.whatsapp || '');
            form.setValue('guardianCin', gData.cin || '');
            form.setValue('guardianEmail', gData.email || '');
            form.setValue('guardianAddress', gData.address || '');
            setGuardianMode('selected');
        }
    } catch (e) { console.error(e); }
  }, [user, form]);

  useEffect(() => {
    if (initialData || player) {
        form.reset(defaultValues);
        const gid = player?.guardianId || initialData?.guardianId;
        if (gid) fetchGuardianDetails(gid);
    }
  }, [initialData, player, defaultValues, form, fetchGuardianDetails]);

  const handleGuardianSearch = async (term: string) => {
      if (term.length < 2) {
          setSearchResults([]);
          return;
      }
      setSearching(true);
      try {
          const qBase = query(collection(db, "guardians"), where("userId", "==", user?.uid), limit(50));
          const snap = await getDocs(qBase);
          const searchWords = term.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/);
          const results = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((g: any) => {
              const searchableText = `${g.firstName} ${g.lastName} ${g.phone} ${g.cin} ${g.email} ${g.whatsapp} ${g.address}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              return searchWords.every(word => searchableText.includes(word));
          }).slice(0, 6);
          setSearchResults(results);
      } catch (e) { console.error(e); } finally { setSearching(false); }
  };

  const selectGuardian = (g: any) => {
      fetchGuardianDetails(g.id);
      toast({ title: "Tuteur lié avec succès" });
  };

  const handleResetGuardianSelection = () => {
      setSelectedGuardian(null);
      setGuardianChildren([]);
      form.setValue('guardianId', "");
      setGuardianMode('search');
      setSearchResults([]);
  };

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) { 
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop()); 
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
        toast({ variant: "destructive", title: "Caméra indisponible" });
    }
  }, [facingMode, toast]);

  useEffect(() => { return () => stopCamera(); }, [stopCamera]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!selectedGuardian && guardianMode === 'search') {
        toast({ variant: "destructive", title: "Tuteur requis", description: "Veuillez sélectionner ou créer un responsable légal." });
        return;
    }
    
    if (isWizard && onNext) { 
        onNext(values); 
        return; 
    }
    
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
              tutorPhone: guardianPhone || playerValues.phone,
              updatedAt: serverTimestamp()
          });

          if (values.guardianId) {
              const guardianRef = doc(db, "guardians", values.guardianId);
              batch.set(guardianRef, {
                  firstName: guardianFirstName,
                  lastName: guardianLastName,
                  phone: guardianPhone,
                  whatsapp: guardianWhatsapp,
                  cin: guardianCin,
                  email: guardianEmail,
                  address: guardianAddress,
                  updatedAt: serverTimestamp()
              }, { merge: true });
          }

          await batch.commit();
          toast({ title: "Mise à jour réussie", description: "Le dossier de l'athlète a été actualisé." });
          router.push("/dashboard/players");
        }
    } catch (e) { 
        console.error(e);
        toast({ variant: "destructive", title: "Erreur technique" }); 
    } finally { setLoading(false); }
  };

  return (
    <CardContent className="p-4 md:p-8 bg-transparent">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 md:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12">
              <div className="lg:col-span-1">
                  <div className="sticky top-8 space-y-6">
                      <div className="aspect-[4/5] bg-muted/10 rounded-3xl md:rounded-[40px] border-4 md:border-8 border-border flex items-center justify-center relative overflow-hidden shadow-xl">
                            <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]", (form.watch('photoUrl') || !isCameraActive) && "hidden")} autoPlay muted playsInline />
                            {form.watch('photoUrl') ? (
                                <img src={form.watch('photoUrl')} className="w-full h-full object-cover" alt="Athlète" />
                            ) : !isCameraActive && (
                                <div className="text-center p-8 space-y-4">
                                    <Camera className="h-12 w-12 md:h-16 md:w-16 mx-auto text-slate-300" />
                                    <p className="text-[9px] md:text-[10px] font-black uppercase text-slate-500">Photo Officielle</p>
                                </div>
                            )}
                            {isCameraActive && !form.watch('photoUrl') && (
                                <Button type="button" variant="ghost" size="icon" onClick={() => setFacingMode(p => p === 'user' ? 'environment' : 'user')} className="absolute bottom-4 right-4 h-12 w-12 md:h-14 md:w-14 rounded-xl md:rounded-2xl bg-primary text-primary-foreground shadow-2xl z-20">
                                    <RotateCw className="h-6 w-6" />
                                </Button>
                            )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 md:gap-4">
                          {!isCameraActive ? (
                              <Button type="button" variant="secondary" onClick={getCamera} className="h-12 md:h-14 bg-muted/20 border-none rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-widest"><Camera className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5 text-primary"/>Caméra</Button>
                          ) : (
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
                                  }
                              }} className="h-12 md:h-14 bg-primary text-[#0B1220] border-none rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-widest shadow-xl"><Camera className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5"/>Capturer</Button>
                          )}
                          <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} className="h-12 md:h-14 bg-muted/20 border-none rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-widest"><Upload className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5 text-primary"/>Importer</Button>
                          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                              const f = e.target.files?.[0]; if (f) {
                                  const reader = new FileReader(); reader.onload = async (ev) => { if(ev.target?.result) form.setValue('photoUrl', await compressImage(ev.target.result as string)); stopCamera(); };
                                  reader.readAsDataURL(f);
                              }
                          }} />
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                      {form.watch('photoUrl') && <Button type="button" variant="ghost" onClick={() => { form.setValue('photoUrl', ''); getCamera(); }} className="w-full text-red-500 font-black text-[9px] md:text-[10px] uppercase">Effacer la photo</Button>}
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-12 md:space-y-16 pb-10">
                  {/* SECTION I - TUTEUR */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle 
                        title="I. Responsable Légal" 
                        icon={Home} 
                        color="text-emerald-500" 
                        extra={
                            (guardianMode === 'selected' || guardianMode === 'create') && (
                                <Button type="button" variant="ghost" onClick={handleResetGuardianSelection} className="h-9 md:h-10 text-[8px] md:text-[9px] font-black uppercase tracking-widest text-slate-500 bg-white/5 px-3 md:px-4 rounded-xl border border-white/5">
                                    <X className="mr-1.5 md:mr-2 h-3 w-3 md:h-3.5 md:w-3.5 text-red-500" /> <span className="hidden sm:inline">Changer de parent</span><span className="sm:hidden">Changer</span>
                                </Button>
                            )
                        }
                      />
                      
                      {guardianMode === 'search' && (
                          <div className="space-y-6 animate-in fade-in zoom-in-95 duration-500">
                              <div className="grid grid-cols-2 gap-3 md:gap-4">
                                  <Button type="button" variant="default" className="h-12 md:h-14 rounded-xl md:rounded-2xl font-black text-[9px] md:text-[10px] uppercase tracking-widest bg-primary text-[#0B1220]">
                                      <Search className="mr-2 h-3.5 w-3.5 md:h-4 md:w-4" /> Rechercher existant
                                  </Button>
                                  <Button type="button" variant="outline" onClick={() => setGuardianMode('create')} className="h-12 md:h-14 rounded-xl md:rounded-2xl font-black text-[9px] md:text-[10px] uppercase tracking-widest border-white/5 bg-white/5">
                                      <UserPlus className="mr-2 h-3.5 w-3.5 md:h-4 md:w-4 text-primary" /> Nouveau Parent
                                  </Button>
                              </div>
                              <div className="space-y-4">
                                  <div className="relative">
                                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
                                      <Input 
                                        placeholder="Saisir nom, téléphone ou CIN du parent..." 
                                        className="pl-12 h-12 md:h-14 rounded-xl md:rounded-2xl elite-input" 
                                        onChange={(e) => handleGuardianSearch(e.target.value)} 
                                      />
                                  </div>
                                  {searching && <div className="py-10 flex flex-col items-center gap-4"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}
                                  <div className="grid grid-cols-1 gap-3">
                                      {searchResults.map(g => (
                                          <div key={g.id} onClick={() => selectGuardian(g)} className="p-4 md:p-5 bg-white/5 border border-white/10 rounded-2xl md:rounded-3xl flex items-center justify-between hover:border-primary/50 hover:bg-white/10 cursor-pointer transition-all">
                                              <div className="flex items-center gap-4 md:gap-5">
                                                  <div className="h-12 w-12 md:h-14 md:w-14 rounded-xl md:rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase text-lg border border-primary/20">{g.lastName.charAt(0)}</div>
                                                  <div className="space-y-1">
                                                      <p className="text-sm md:text-base font-black uppercase text-white">{g.firstName} {g.lastName}</p>
                                                      <div className="flex items-center gap-3">
                                                          <span className="text-[8px] md:text-[9px] font-bold text-slate-500 uppercase flex items-center gap-1"><Fingerprint className="h-2.5 w-2.5" /> {g.cin || '---'}</span>
                                                          <span className="text-[8px] md:text-[9px] font-bold text-slate-500 uppercase flex items-center gap-1"><PhoneCall className="h-2.5 w-2.5" /> {g.phone}</span>
                                                      </div>
                                                  </div>
                                              </div>
                                              <Plus className="h-5 w-5 text-primary opacity-40" />
                                          </div>
                                      ))}
                                  </div>
                              </div>
                          </div>
                      )}

                      {guardianMode === 'selected' && selectedGuardian && (
                          <div className="space-y-8 animate-in slide-in-from-top-4 duration-500">
                                <div className="p-6 md:p-8 bg-emerald-500/5 border-2 border-emerald-500/20 rounded-3xl md:rounded-[40px] space-y-6 md:space-y-8">
                                    <div className="flex flex-col sm:flex-row items-center gap-6">
                                        <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl md:rounded-[28px] bg-emerald-500 flex items-center justify-center text-[#0B1220] font-black text-3xl md:text-4xl italic shadow-2xl">
                                            {selectedGuardian.lastName.charAt(0)}
                                        </div>
                                        <div className="text-center sm:text-left">
                                            <Badge className="bg-emerald-500 text-[#0B1220] border-none font-black text-[8px] md:text-[9px] uppercase px-4 h-6 mb-2">Dossier Tuteur Lié</Badge>
                                            <h4 className="text-2xl md:text-3xl font-black uppercase tracking-tighter text-white italic">{selectedGuardian.firstName} {selectedGuardian.lastName}</h4>
                                            <p className="text-[9px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">CIN : {selectedGuardian.cin} • TÉL : {selectedGuardian.phone}</p>
                                        </div>
                                    </div>
                                    {guardianChildren.length > 0 && (
                                        <div className="pt-6 border-t border-white/5 space-y-4">
                                            <p className="text-[9px] md:text-[10px] font-black uppercase tracking-widest text-slate-500 italic">Fratrie au club :</p>
                                            <div className="flex flex-wrap gap-2 md:gap-3">
                                                {guardianChildren.filter(c => c.id !== player?.id).map(child => (
                                                    <div key={child.id} className="flex items-center gap-2 bg-[#0B1220] p-1.5 md:p-2 pr-3 md:pr-4 rounded-xl md:rounded-2xl border border-white/5">
                                                        <Avatar className="h-6 w-6 md:h-8 md:w-8"><AvatarImage src={child.photoUrl} /><AvatarFallback className="text-[8px] md:text-[10px] bg-primary/20 text-primary font-black">{child.name.charAt(0)}</AvatarFallback></Avatar>
                                                        <span className="text-[10px] md:text-[11px] font-black text-white uppercase italic truncate max-w-[80px]">{child.firstName}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
                                    <FormField control={form.control} name="guardianPhone" render={({ field }) => (
                                        <FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Téléphone Mobile</FormLabel><FormControl><Input {...field} className="elite-input h-12 bg-[#0B1220] border-white/5" /></FormControl></FormItem>
                                    )} />
                                    <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Lien de parenté</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value || ""}>
                                                <FormControl><SelectTrigger className="elite-input h-12 bg-[#0B1220] border-white/5 font-bold"><SelectValue /></SelectTrigger></FormControl>
                                                <SelectContent className="bg-[#111C2E] border-white/10 text-white"><SelectItem value="Père">Père</SelectItem><SelectItem value="Mère">Mère</SelectItem><SelectItem value="Tuteur légal">Tuteur légal</SelectItem><SelectItem value="Frère/Sœur">Frère/Sœur</SelectItem></SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                </div>
                          </div>
                      )}

                      {guardianMode === 'create' && (
                          <div className="space-y-6 md:space-y-8 animate-in slide-in-from-bottom-4 duration-500">
                              <Badge className="bg-blue-600 text-white border-none text-[8px] md:text-[9px] font-black uppercase px-4 h-6">Saisie Nouveau Tuteur</Badge>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
                                  <FormField control={form.control} name="guardianFirstName" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Prénom Parent</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                                  )} />
                                  <FormField control={form.control} name="guardianLastName" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Nom de famille</FormLabel><FormControl><Input {...field} className="elite-input h-12 uppercase font-black" /></FormControl></FormItem>
                                  )} />
                                  <FormField control={form.control} name="guardianPhone" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Tél. Principal</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                                  )} />
                                  <FormField control={form.control} name="guardianWhatsapp" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Tél. WhatsApp</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                                  )} />
                                  <FormField control={form.control} name="guardianCin" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">CIN Tuteur</FormLabel><FormControl><Input {...field} className="elite-input h-12 uppercase font-black" /></FormControl></FormItem>
                                  )} />
                                  <FormField control={form.control} name="guardianEmail" render={({ field }) => (
                                    <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Email Tuteur</FormLabel><FormControl><Input type="email" {...field} className="elite-input h-12" /></FormControl></FormItem>
                                  )} />
                                  <div className="lg:col-span-3">
                                    <FormField control={form.control} name="guardianAddress" render={({ field }) => (
                                        <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Adresse Résidentielle</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[80px]" /></FormControl></FormItem>
                                    )} />
                                  </div>
                              </div>
                          </div>
                      )}
                  </div>

                  {/* SECTION II - IDENTITÉ ATHLÈTE */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle title="II. Identité de l'Athlète" icon={User} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
                          <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Nom de famille</FormLabel><FormControl><Input {...field} className="elite-input h-12 uppercase font-black" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Prénom</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="gender" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Genre</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-black text-primary"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                    <SelectContent>{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                          <FormField control={form.control} name="birthPlace" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Lieu de naissance</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="nationality" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Nationalité</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Marocaine"}>
                                    <FormControl><SelectTrigger className="elite-input h-12"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>{nationalities.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="cin" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">CIN / ID Joueur</FormLabel><FormControl><Input {...field} className="elite-input h-12 font-mono uppercase" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  {/* SECTION III - CONTACT & RÉSIDENCE */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle title="III. État Civil & Contact" icon={Mail} color="text-blue-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
                          <FormField control={form.control} name="email" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Email Personnel</FormLabel><FormControl><Input type="email" {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="phone" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Tél Personnel</FormLabel><FormControl><Input type="tel" {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="city" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Ville</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="address" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Adresse Résidentielle</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  {/* SECTION IV - PROFIL SPORTIF */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle title="IV. Profil Sportif" icon={Shirt} color="text-orange-500" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
                          <FormField control={form.control} name="category" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Catégorie</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-black text-primary"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                    <SelectContent>{playerCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Poste Principal</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-bold"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                    <SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="positionSecondary" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Poste Secondaire</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                    <FormControl><SelectTrigger className="elite-input h-12"><SelectValue placeholder="Optionnel" /></SelectTrigger></FormControl>
                                    <SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="preferredFoot" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Pied Préféré</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Droit"}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>{feetOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="number" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Numéro Maillot #</FormLabel><FormControl><Input type="number" {...field} className="elite-input h-12 font-black text-lg text-primary" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="licenseNumber" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">N° Licence Fédérale</FormLabel><FormControl><Input {...field} className="elite-input h-12 font-mono" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="registrationDate" render={({ field }) => <DateField label="Date d'inscription" field={field} />} />
                          <FormField control={form.control} name="status" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Statut du dossier</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Actif"}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>{playerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <div className="lg:col-span-3">
                              <FormField control={form.control} name="previousClubs" render={({ field }) => (
                                <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Historique Clubs Précédents</FormLabel><FormControl><Textarea {...field} placeholder="Ex: RCA (2020-2022), WAC (2022-2023)..." className="elite-input min-h-[60px]" /></FormControl></FormItem>
                              )} />
                          </div>
                      </div>
                  </div>

                  {/* SECTION V - SANTÉ */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle title="V. Dossier Médical" icon={HeartPulse} color="text-red-500" />
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-8">
                          <FormField control={form.control} name="bloodGroup" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Groupe Sanguin</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || "Inconnu"}>
                                    <FormControl><SelectTrigger className="elite-input h-12 font-bold"><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>{bloodGroups.map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent>
                                </Select>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="heightCm" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Taille (cm)</FormLabel><FormControl><Input type="number" {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="weightKg" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Poids (kg)</FormLabel><FormControl><Input type="number" {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
                          <FormField control={form.control} name="allergies" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Allergies connues</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[60px]" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="medicalNotes" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Notes Médicales / APTITUDE</FormLabel><FormControl><Textarea {...field} className="elite-input min-h-[60px]" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  {/* SECTION VI - URGENCE */}
                  <div className="space-y-6 md:space-y-8">
                      <FormSectionTitle title="VI. Urgence" icon={ShieldAlert} color="text-red-600" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
                          <FormField control={form.control} name="emergencyContact" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Nom Contact Urgence</FormLabel><FormControl><Input {...field} className="elite-input h-12" /></FormControl></FormItem>
                          )} />
                          <FormField control={form.control} name="emergencyPhone" render={({ field }) => (
                            <FormItem><FormLabel className="text-[10px] font-black uppercase text-muted-foreground">Tél. Urgence Direct</FormLabel><FormControl><Input type="tel" {...field} className="elite-input h-12 font-black text-red-600" /></FormControl></FormItem>
                          )} />
                      </div>
                  </div>

                  <div className="pt-6 md:pt-10">
                      <Button type="submit" disabled={loading} className="w-full h-16 md:h-20 bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl md:rounded-[32px] font-black uppercase text-lg md:text-xl italic tracking-tighter shadow-2xl transition-all">
                        {loading ? <Loader2 className="mr-3 h-6 w-6 md:h-8 md:w-8 animate-spin" /> : isWizard ? (<>Étape Suivante : Finances <ArrowRight className="ml-3 h-5 w-5 md:h-6 md:w-6" /></>) : (<><ShieldCheck className="mr-3 h-5 w-5 md:h-6 md:w-6" /> Enregistrer les modifications</>)}
                      </Button>
                  </div>
              </div>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}