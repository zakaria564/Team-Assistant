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
    HeartPulse, 
    Upload, 
    Calendar as CalendarIcon, 
    RotateCw,
    ShieldCheck,
    Fingerprint,
    MapPin,
    Shirt,
    Search,
    Home,
    Plus,
    Mail,
    X,
    ShieldAlert,
    Globe,
    Phone,
    Activity,
    History,
    CheckCircle2,
    MessageSquare,
    LogOut
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { collection, doc, getDocs, query, where, limit, getDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthState } from "react-firebase-hooks/auth";
import { format, parse, isValid } from "date-fns";
import { fr } from "date-fns/locale";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn, formatAppDate } from "@/lib/utils";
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
const playerPositions = ["Gardien", "Défenseur", "Arrière Latéral", "Milieu Défensif", "Milieu Central", "Milieu Offensif", "Ailier", "Buteur"];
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
  
  name: z.string().min(2, "Nom requis."),
  firstName: z.string().min(2, "Prénom requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions),
  birthDate: z.string().min(1, "Date naissance requise."),
  birthPlace: z.string().optional().or(z.literal('')),
  nationality: z.string().default("Marocaine"),
  cin: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  email: z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  
  category: z.string().min(1, "Catégorie requise."),
  positionMain: z.string().min(1, "Poste requis."),
  positionSecondary: z.string().optional().or(z.literal('')),
  preferredFoot: z.enum(feetOptions).default("Droit"),
  number: z.coerce.string().optional(),
  licenseNumber: z.string().optional().or(z.literal('')),
  registrationDate: z.string().optional().or(z.literal('')),
  exitDate: z.string().optional().or(z.literal('')),
  status: z.enum(playerStatuses).default("Actif"),
  previousClubs: z.string().optional().or(z.literal('')),
  
  professionalId: z.string().optional(),
  lastRegistrationRef: z.string().optional(),
  
  bloodGroup: z.enum(bloodGroups).default("Inconnu"),
  heightCm: z.coerce.string().optional(),
  weightKg: z.coerce.string().optional(),
  allergies: z.string().optional().or(z.literal('')),
  medicalNotes: z.string().optional().or(z.literal('')),
  emergencyContact: z.string().optional().or(z.literal('')),
  emergencyPhone: z.string().optional().or(z.literal('')),
});

const DateField = ({ label, field, disabled = false, disableFuture = false }: { label: string, field: any, disabled?: boolean, disableFuture?: boolean }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [inputValue, setInputValue] = useState("");

    useEffect(() => {
        if (field.value) {
            setInputValue(formatAppDate(field.value));
        } else {
            setInputValue("");
        }
    }, [field.value]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (disabled) return;
        
        let val = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
        let formatted = val;
        
        if (val.length > 2 && val.length <= 4) {
            formatted = `${val.slice(0, 2)}/${val.slice(2)}`;
        } else if (val.length > 4) {
            formatted = `${val.slice(0, 2)}/${val.slice(2, 4)}/${val.slice(4)}`;
        }
        
        setInputValue(formatted);

        if (formatted.length === 10) {
            const d = parse(formatted, "dd/MM/yyyy", new Date());
            if (isValid(d)) {
                if (disableFuture && d > new Date()) {
                } else {
                    field.onChange(format(d, "yyyy-MM-dd"));
                }
            }
        } else if (formatted.length === 0) {
            field.onChange("");
        }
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
            <FormLabel className="text-[10px] font-black uppercase text-muted-foreground mb-1.5">{label}</FormLabel>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="flex gap-2">
                    <FormControl>
                        <Input 
                            placeholder="JJ/MM/AAAA" 
                            value={inputValue}
                            onChange={handleInputChange}
                            disabled={disabled}
                            className="flex-1 h-10 md:h-12 bg-background border-border font-bold text-sm tracking-widest" 
                        />
                    </FormControl>
                    <PopoverTrigger asChild>
                        <Button 
                            type="button"
                            variant="outline" 
                            size="icon" 
                            disabled={disabled}
                            className="h-10 md:h-12 w-10 md:w-12 bg-background border-border shrink-0 hover:border-primary transition-all group"
                        >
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
                        toYear={new Date().getFullYear() + 5}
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
    const img = new Image(); img.src = dataUrl;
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

export function AddPlayerForm({ player, onNext, initialData, isWizard }: any) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [guardianMode, setGuardianMode] = useState<'search' | 'create' | 'selected'>('search');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedGuardian, setSelectedGuardian] = useState<any>(null);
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
        number: "", licenseNumber: "", registrationDate: format(new Date(), "yyyy-MM-dd"), exitDate: "",
        status: "Actif" as const, previousClubs: "", bloodGroup: "Inconnu" as const, heightCm: "", weightKg: "", allergies: "", medicalNotes: "",
        emergencyContact: "", emergencyPhone: "", professionalId: "", lastRegistrationRef: ""
    };
    const current = player || initialData || {};
    return { ...base, ...current, number: current.number?.toString() || "" };
  }, [player, initialData]);

  const form = useForm<z.infer<typeof formSchema>>({ 
    resolver: zodResolver(formSchema), 
    defaultValues 
  });

  const fetchGuardianDetails = useCallback(async (gid: string) => {
    if (!gid) return;
    try {
        const gSnap = await getDoc(doc(db, "guardians", gid));
        if (gSnap.exists()) {
            const gData = gSnap.data();
            setSelectedGuardian({ id: gSnap.id, ...gData });
            form.setValue('guardianId', gSnap.id);
            form.setValue('guardianFirstName', gData.firstName || '');
            form.setValue('guardianLastName', gData.lastName || '');
            form.setValue('guardianPhone', gData.phone || '');
            form.setValue('guardianCin', gData.cin || '');
            form.setValue('guardianEmail', gData.email || '');
            form.setValue('guardianAddress', gData.address || '');
            form.setValue('guardianWhatsapp', gData.whatsapp || '');
            setGuardianMode('selected');
        }
    } catch (e) {}
  }, [form]);

  useEffect(() => {
    if (initialData || player) {
        form.reset(defaultValues);
        const gid = player?.guardianId || initialData?.guardianId;
        if (gid) fetchGuardianDetails(gid);
    }
  }, [initialData, player, defaultValues, form, fetchGuardianDetails]);

  const handleGuardianSearch = async (term: string) => {
      if (term.length < 2) { setSearchResults([]); return; }
      try {
          const qBase = query(collection(db, "guardians"), where("userId", "==", user?.uid), limit(50));
          const snap = await getDocs(qBase);
          const results = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((g: any) => 
            `${g.firstName} ${g.lastName} ${g.phone}`.toLowerCase().includes(term.toLowerCase())
          ).slice(0, 5);
          setSearchResults(results);
      } catch (e) {}
  };

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) { 
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop()); 
        videoRef.current.srcObject = null; 
    }
    setIsCameraActive(false);
  }, []);

  const getCamera = async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode } } });
        if (videoRef.current) { 
            videoRef.current.srcObject = stream; 
            try { await videoRef.current.play(); setIsCameraActive(true); } catch (e) {} 
        }
    } catch (e) { toast({ variant: "destructive", title: "Caméra bloquée" }); }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (isWizard && onNext) { onNext(values); return; }
    setLoading(true);
    try {
        if (isEditMode && player?.id) { 
          const batch = writeBatch(db);
          const { guardianFirstName, guardianLastName, guardianCin, guardianPhone, guardianWhatsapp, guardianEmail, guardianAddress, ...playerValues } = values;
          
          batch.update(doc(db, "players", player.id), { ...playerValues, updatedAt: serverTimestamp() });
          
          if (values.guardianId) {
              batch.set(doc(db, "guardians", values.guardianId), { 
                firstName: guardianFirstName, 
                lastName: guardianLastName, 
                phone: guardianPhone,
                cin: guardianCin,
                whatsapp: guardianWhatsapp,
                email: guardianEmail,
                address: guardianAddress,
                updatedAt: serverTimestamp() 
              }, { merge: true });
          }
          
          await batch.commit();
          toast({ title: "Modifications enregistrées" });
          router.push("/dashboard/players");
        }
    } catch (e) { 
        console.error(e);
        toast({ variant: "destructive", title: "Erreur lors de la sauvegarde" }); 
    } finally { setLoading(false); }
  };

  return (
    <CardContent className="p-4 md:p-8 bg-card rounded-3xl md:rounded-[48px]">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 md:space-y-12">
          {isEditMode && (
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-2xl gap-4">
               <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-black italic">#{form.watch('number')}</div>
                  <div>
                      <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Dossier Certifié</p>
                      <h3 className="text-sm font-black uppercase text-foreground">{form.watch('firstName')} {form.watch('name')}</h3>
                  </div>
               </div>
               <div className="flex gap-2">
                   <Badge variant="outline" className="font-mono text-[9px] bg-background">ID: {form.watch('professionalId')}</Badge>
                   <Badge variant="outline" className="font-mono text-[9px] bg-background">INS: {form.watch('lastRegistrationRef')}</Badge>
               </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-12">
              <div className="lg:col-span-1">
                  <div className="space-y-4 md:sticky md:top-8">
                      <div className="aspect-[4/5] bg-secondary rounded-2xl border-2 border-border flex items-center justify-center relative overflow-hidden shadow-sm">
                            <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]", (form.watch('photoUrl') || !isCameraActive) && "hidden")} autoPlay muted playsInline />
                            {form.watch('photoUrl') ? <img src={form.watch('photoUrl')} className="w-full h-full object-cover" alt="Athlete" /> : !isCameraActive && <User className="h-12 w-12 text-muted-foreground" />}
                            {isCameraActive && !form.watch('photoUrl') && <Button type="button" variant="ghost" size="icon" onClick={() => setFacingMode(p => p === 'user' ? 'environment' : 'user')} className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-primary text-primary-foreground shadow-xl z-20"><RotateCw className="h-5 w-5" /></Button>}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                          <Button type="button" variant="outline" onClick={isCameraActive ? async () => {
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
                          } : getCamera} className="h-10 text-[8px] md:text-[9px] font-black uppercase tracking-widest bg-secondary border-none">{isCameraActive ? 'CAPTURER' : 'CAMÉRA'}</Button>
                          <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="h-10 text-[8px] md:text-[9px] font-black uppercase tracking-widest bg-secondary border-none">IMPORTER</Button>
                      </div>
                      <canvas ref={canvasRef} className="hidden" /><input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = async (ev) => { if(ev.target?.result) form.setValue('photoUrl', await compressImage(ev.target.result as string)); }; r.readAsDataURL(f); } }} />
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-8 md:space-y-12">
                  <div className="space-y-4 md:space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Home className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-foreground">I. Responsable Légal</h3></div>
                      {guardianMode === 'search' && (
                          <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-2"><Button type="button" className="h-10 text-[8px] md:text-[9px] font-black uppercase bg-primary text-primary-foreground">Rechercher Parent</Button><Button type="button" variant="outline" onClick={() => setGuardianMode('create')} className="h-10 text-[8px] md:text-[9px] font-black uppercase bg-secondary border-none">Nouveau Parent</Button></div>
                              <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" /><Input placeholder="Nom ou Téléphone..." className="pl-9 h-10 text-xs bg-background border-border" onChange={(e) => handleGuardianSearch(e.target.value)} /></div>
                              <div className="space-y-2">
                                  {searchResults.length === 0 && <p className="text-[10px] text-center text-muted-foreground italic py-2">Veuillez effectuer une recherche pour lier un tuteur</p>}
                                  {searchResults.map(g => (<div key={g.id} onClick={() => { fetchGuardianDetails(g.id); toast({ title: "Tuteur lié" }); }} className="p-3 bg-secondary border border-border rounded-xl flex items-center justify-between cursor-pointer hover:bg-accent/10"><div className="min-w-0"><p className="text-xs font-black uppercase truncate">{g.firstName} {g.lastName}</p><p className="text-[7px] md:text-[8px] text-muted-foreground font-bold uppercase">{g.phone}</p></div><Plus className="h-4 w-4 text-primary" /></div>))}
                              </div>
                          </div>
                      )}
                      {(guardianMode === 'selected' || guardianMode === 'create') && (
                          <div className="p-6 bg-primary/5 border-2 border-primary/20 rounded-[24px] space-y-6 shadow-inner">
                              <div className="flex items-center justify-between">
                                <div className="min-w-0">
                                    <p className="text-[9px] md:text-[10px] font-black uppercase text-primary leading-none mb-1">
                                        {guardianMode === 'selected' ? 'Tuteur Référent Lié' : 'Nouveau Dossier Tuteur'}
                                    </p>
                                    <h4 className="text-lg font-black uppercase italic truncate">
                                        {guardianMode === 'selected' ? `${selectedGuardian.firstName} ${selectedGuardian.lastName}` : 'Saisie en cours'}
                                    </h4>
                                </div>
                                <Button type="button" variant="ghost" onClick={() => setGuardianMode('search')} className="h-8 w-8 rounded-full text-destructive bg-background/50 hover:bg-destructive/10"><X className="h-4 w-4" /></Button>
                              </div>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <FormField control={form.control} name="guardianFirstName" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Prénom</FormLabel><FormControl><Input {...field} className="h-9 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="guardianLastName" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Nom</FormLabel><FormControl><Input {...field} className="h-9 text-xs bg-background border-border font-black uppercase" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="guardianPhone" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Téléphone</FormLabel><FormControl><Input {...field} className="h-9 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="guardianWhatsapp" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">WhatsApp</FormLabel><FormControl><Input {...field} className="h-9 text-xs bg-background border-border font-bold text-emerald-600" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="guardianCin" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">N° CIN</FormLabel><FormControl><Input {...field} className="h-9 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="guardianEmail" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Email</FormLabel><FormControl><Input type="email" {...field} className="h-9 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                                  <FormField control={form.control} name="tutorRelation" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Lien de Parenté</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-9 text-xs bg-background border-border"><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="Père">Père</SelectItem><SelectItem value="Mère">Mère</SelectItem><SelectItem value="Frère">Frère</SelectItem><SelectItem value="Sœur">Sœur</SelectItem><SelectItem value="Oncle">Oncle</SelectItem><SelectItem value="Tante">Tante</SelectItem><SelectItem value="Grand-parent">Grand-parent</SelectItem><SelectItem value="Tuteur Légal">Tuteur Légal</SelectItem></SelectContent></Select>
                                    </FormItem>
                                  )} />
                                  <div className="sm:col-span-2">
                                    <FormField control={form.control} name="guardianAddress" render={({ field }) => (<FormItem><FormLabel className="text-[8px] font-black text-muted-foreground uppercase">Adresse Résidentielle</FormLabel><FormControl><Textarea {...field} className="min-h-[60px] text-xs bg-background border-border" /></FormControl></FormItem>)} />
                                  </div>
                              </div>
                          </div>
                      )}
                  </div>

                  <div className="space-y-4 md:space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><User className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-foreground">II. Identité de l'Athlète</h3></div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Nom de famille</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border font-black uppercase" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Prénom</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="gender" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Genre</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Masculin" /></SelectTrigger></FormControl><SelectContent>{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} disableFuture />} />
                          <FormField control={form.control} name="birthPlace" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Lieu de naissance</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                  </div>

                  <div className="space-y-4 md:space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Globe className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-foreground">III. État Civil & Contact</h3></div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="nationality" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Nationalité</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Marocaine" /></SelectTrigger></FormControl><SelectContent>{nationalities.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="cin" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">CIN / ID Joueur</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Tél Personnel</FormLabel><FormControl><Input type="tel" {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Email Personnel</FormLabel><FormControl><Input type="email" {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="city" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Ville</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="address" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Adresse Résidentielle</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                  </div>

                  <div className="space-y-4 md:space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Shirt className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-foreground">IV. Profil Sportif</h3></div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="category" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Catégorie</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border font-black text-primary"><SelectValue placeholder="Sélectionner..." /></SelectTrigger></FormControl><SelectContent>{playerCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Statut</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Actif" /></SelectTrigger></FormControl><SelectContent>{playerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Poste Principal</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="positionSecondary" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Poste Secondaire</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="preferredFoot" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Pied Préféré</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Droit" /></SelectTrigger></FormControl><SelectContent>{feetOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="number" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Maillot #</FormLabel><FormControl><Input type="number" {...field} className="h-10 text-xs bg-background border-border font-black text-primary" /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="licenseNumber" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">N° Licence</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="registrationDate" render={({ field }) => <DateField label="Date inscription" field={field} />} />
                          <FormField control={form.control} name="exitDate" render={({ field }) => <DateField label="Date de sortie" field={field} />} />
                          <div className="sm:col-span-3">
                              <FormField control={form.control} name="previousClubs" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Clubs Précédents</FormLabel><FormControl><Textarea {...field} className="min-h-[60px] bg-background border-border" /></FormControl></FormItem>)} />
                          </div>
                      </div>
                  </div>

                  <div className="space-y-4 md:space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center"><ShieldAlert className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-foreground">V. Santé & Urgence</h3></div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="bloodGroup" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Groupe Sanguine</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-background border-border"><SelectValue placeholder="Inconnu" /></SelectTrigger></FormControl><SelectContent>{bloodGroups.map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="heightCm" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Taille (cm)</FormLabel><FormControl><Input type="number" {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="weightKg" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Poids (kg)</FormLabel><FormControl><Input type="number" {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="allergies" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Allergies</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="emergencyContact" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Contact Urgence</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="emergencyPhone" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Tél Urgence</FormLabel><FormControl><Input type="tel" {...field} className="h-10 text-xs bg-background border-border font-black text-red-600" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="medicalNotes" render={({ field }) => (<FormItem><FormLabel className="text-[9px] md:text-[10px] font-black uppercase text-muted-foreground">Notes Médicales</FormLabel><FormControl><Textarea {...field} className="min-h-[60px] bg-background border-border" /></FormControl></FormItem>)} />
                      </div>
                  </div>

                  <Button type="submit" disabled={loading} className="w-full h-14 bg-primary text-primary-foreground rounded-2xl font-black uppercase text-[10px] md:text-xs tracking-widest shadow-lg transition-all active:scale-95">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isWizard ? 'SUIVANT : FINANCES' : 'ENREGISTRER LES MODIFICATIONS'}</Button>
              </div>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}