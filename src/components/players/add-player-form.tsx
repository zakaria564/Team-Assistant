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
    ArrowRight,
    Search,
    Home,
    Plus,
    Mail,
    X,
    ShieldAlert,
    Globe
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
  tutorRelation: z.string().min(1, "Requis."),
  name: z.string().min(2, "Requis."),
  firstName: z.string().min(2, "Requis."),
  photoUrl: z.string().optional().or(z.literal('')),
  gender: z.enum(genderOptions),
  birthDate: z.string().min(1, "Requis."),
  birthPlace: z.string().optional().or(z.literal('')),
  nationality: z.string().default("Marocaine"),
  cin: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  email: z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  category: z.string().min(1, "Requis."),
  positionMain: z.string().min(1, "Requis."),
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

const DateField = ({ label, field, disabled = false }: { label: string, field: any, disabled?: boolean }) => (
    <FormItem className="flex flex-col">
        <FormLabel className="text-[10px] font-black uppercase text-slate-500 mb-1.5">{label}</FormLabel>
        <div className="flex gap-2">
            <FormControl><Input placeholder="JJ/MM/AAAA" {...field} value={field.value || ""} onChange={(e) => !disabled && field.onChange(e.target.value.replace(/\D/g, "").slice(0,8).replace(/(\d{2})(\d{2})(\d{4})/, "$1/$2/$3"))} className="flex-1 h-10 md:h-12 bg-white/5 border-white/5" /></FormControl>
            {!disabled && (
                <Popover><PopoverTrigger asChild><Button variant="outline" size="icon" className="h-10 md:h-12 w-10 md:w-12 bg-white/5 border-white/5"><CalendarIcon className="h-4 w-4 text-primary" /></Button></PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-[120]" align="end"><Calendar mode="single" selected={field.value ? parse(field.value, "dd/MM/yyyy", new Date()) : undefined} onSelect={(date) => date && field.onChange(format(date, "dd/MM/yyyy"))} initialFocus /></PopoverContent></Popover>
            )}
        </div>
        <FormMessage />
    </FormItem>
);

export function AddPlayerForm({ player, onNext, initialData, isWizard }: any) {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [guardianMode, setGuardianMode] = useState<'search' | 'create' | 'selected'>('search');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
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
        number: "", licenseNumber: "", registrationDate: format(new Date(), "dd/MM/yyyy"),
        status: "Actif" as const, previousClubs: "", bloodGroup: "Inconnu" as const, heightCm: "", weightKg: "", allergies: "", medicalNotes: "",
        emergencyContact: "", emergencyPhone: "",
    };
    const current = player || initialData || {};
    return { ...base, ...current, number: current.number?.toString() || "" };
  }, [player, initialData]);

  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues });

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
            form.setValue('guardianWhatsapp', gData.whatsapp || '');
            form.setValue('guardianCin', gData.cin || '');
            form.setValue('guardianEmail', gData.email || '');
            form.setValue('guardianAddress', gData.address || '');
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
      setSearching(true);
      try {
          const qBase = query(collection(db, "guardians"), where("userId", "==", user?.uid), limit(50));
          const snap = await getDocs(qBase);
          const results = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((g: any) => 
            `${g.firstName} ${g.lastName} ${g.phone}`.toLowerCase().includes(term.toLowerCase())
          ).slice(0, 5);
          setSearchResults(results);
      } catch (e) {} finally { setSearching(false); }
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
    if (!selectedGuardian && guardianMode === 'search') {
        toast({ variant: "destructive", title: "Tuteur requis" });
        return;
    }
    if (isWizard && onNext) { onNext(values); return; }
    setLoading(true);
    try {
        if (isEditMode && player?.id) { 
          const batch = writeBatch(db);
          const { guardianFirstName, guardianLastName, guardianCin, guardianPhone, guardianWhatsapp, guardianEmail, guardianAddress, ...playerValues } = values;
          batch.update(doc(db, "players", player.id), { ...playerValues, updatedAt: serverTimestamp() });
          if (values.guardianId) {
              batch.set(doc(db, "guardians", values.guardianId), { firstName: guardianFirstName, lastName: guardianLastName, phone: guardianPhone, whatsapp: guardianWhatsapp, cin: guardianCin, email: guardianEmail, address: guardianAddress, updatedAt: serverTimestamp() }, { merge: true });
          }
          await batch.commit();
          toast({ title: "Modifications enregistrées" });
          router.push("/dashboard/players");
        }
    } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } finally { setLoading(false); }
  };

  return (
    <CardContent className="p-3 md:p-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 md:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-12">
              <div className="lg:col-span-1">
                  <div className="space-y-4 md:sticky md:top-8">
                      <div className="aspect-[4/5] bg-muted/10 rounded-2xl border-2 border-white/5 flex items-center justify-center relative overflow-hidden shadow-xl">
                            <video ref={videoRef} className={cn("w-full h-full object-cover", facingMode === 'user' && "scale-x-[-1]", (form.watch('photoUrl') || !isCameraActive) && "hidden")} autoPlay muted playsInline />
                            {form.watch('photoUrl') ? <img src={form.watch('photoUrl')} className="w-full h-full object-cover" alt="Athlete" /> : !isCameraActive && <Camera className="h-10 w-10 text-slate-700" />}
                            {isCameraActive && !form.watch('photoUrl') && <Button type="button" variant="ghost" size="icon" onClick={() => setFacingMode(p => p === 'user' ? 'environment' : 'user')} className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-primary text-[#0B1220] shadow-xl z-20"><RotateCw className="h-5 w-5" /></Button>}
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
                          } : getCamera} className="h-10 text-[9px] font-black uppercase tracking-widest bg-white/5 border-none">{isCameraActive ? 'CAPTURER' : 'CAMÉRA'}</Button>
                          <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="h-10 text-[9px] font-black uppercase tracking-widest bg-white/5 border-none">IMPORTER</Button>
                      </div>
                      <canvas ref={canvasRef} className="hidden" /><input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = async (ev) => { if(ev.target?.result) form.setValue('photoUrl', await compressImage(ev.target.result as string)); }; r.readAsDataURL(f); } }} />
                  </div>
              </div>

              <div className="lg:col-span-2 space-y-8">
                  <div className="space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center"><Home className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-white">I. Tuteur Légal</h3></div>
                      {guardianMode === 'search' && (
                          <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-2"><Button type="button" className="h-10 text-[9px] font-black uppercase bg-primary text-[#0B1220]"><Search className="mr-1 h-3 w-3" /> Existant</Button><Button type="button" variant="outline" onClick={() => setGuardianMode('create')} className="h-10 text-[9px] font-black uppercase bg-white/5 border-none"><Plus className="mr-1 h-3 w-3" /> Nouveau</Button></div>
                              <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" /><Input placeholder="Nom ou Tél..." className="pl-9 h-10 text-xs bg-[#0B1220] border-white/5" onChange={(e) => handleGuardianSearch(e.target.value)} /></div>
                              <div className="space-y-2">{searchResults.map(g => (<div key={g.id} onClick={() => { fetchGuardianDetails(g.id); toast({ title: "Tuteur lié" }); }} className="p-3 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between cursor-pointer hover:bg-white/10"><div className="min-w-0"><p className="text-xs font-black uppercase text-white truncate">{g.firstName} {g.lastName}</p><p className="text-[8px] text-slate-500 font-bold uppercase">{g.phone}</p></div><Plus className="h-4 w-4 text-primary" /></div>))}</div>
                          </div>
                      )}
                      {guardianMode === 'selected' && selectedGuardian && (
                          <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl flex items-center justify-between">
                              <div className="min-w-0"><p className="text-[10px] font-black uppercase text-emerald-500 leading-none mb-1">Tuteur Lié</p><h4 className="text-sm font-black uppercase text-white italic truncate">{selectedGuardian.firstName} {selectedGuardian.lastName}</h4></div>
                              <Button type="button" variant="ghost" onClick={handleResetGuardianSelection} className="h-7 w-7 rounded-full text-red-500"><X className="h-4 w-4" /></Button>
                          </div>
                      )}
                      {guardianMode === 'create' && (<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{['guardianFirstName', 'guardianLastName', 'guardianPhone', 'guardianCin'].map(f => (<FormField key={f} control={form.control} name={f as any} render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">{f.replace('guardian', '')}</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-white/5 border-white/5" /></FormControl></FormItem>)} />))}</div>)}
                  </div>

                  <div className="space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><User className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-white">II. L'Athlète</h3></div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Nom</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-white/5 border-white/5 font-black uppercase" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="firstName" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Prénom</FormLabel><FormControl><Input {...field} className="h-10 text-xs bg-white/5 border-white/5" /></FormControl></FormItem>)} />
                          <FormField control={form.control} name="gender" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Genre</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-white/5 border-white/5"><SelectValue /></SelectTrigger></FormControl><SelectContent>{genderOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={form.control} name="birthDate" render={({ field }) => <DateField label="Date de naissance" field={field} />} />
                          <FormField control={form.control} name="nationality" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Nationalité</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-white/5 border-white/5"><SelectValue /></SelectTrigger></FormControl><SelectContent>{nationalities.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                      </div>
                  </div>

                  <div className="space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center"><Shirt className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-white">III. Profil Sportif</h3></div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <FormField control={form.control} name="category" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Catégorie</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-white/5 border-white/5 font-black text-primary"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="positionMain" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Poste</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-white/5 border-white/5"><SelectValue /></SelectTrigger></FormControl><SelectContent>{playerPositions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="number" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Maillot #</FormLabel><FormControl><Input type="number" {...field} className="h-10 text-xs bg-white/5 border-white/5 font-black text-primary" /></FormControl></FormItem>)} />
                      </div>
                  </div>

                  <div className="space-y-6">
                      <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center"><ShieldAlert className="h-4 w-4" /></div><h3 className="text-sm font-black uppercase italic text-white">IV. Santé & Urgence</h3></div>
                      <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="bloodGroup" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Groupe</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-10 text-xs bg-white/5 border-white/5"><SelectValue /></SelectTrigger></FormControl><SelectContent>{bloodGroups.map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent></Select></FormItem>)} />
                          <FormField control={form.control} name="emergencyPhone" render={({ field }) => (<FormItem><FormLabel className="text-[10px] font-black uppercase text-slate-500">Tél Urgence</FormLabel><FormControl><Input type="tel" {...field} className="h-10 text-xs bg-white/5 border-white/5 font-black text-red-500" /></FormControl></FormItem>)} />
                      </div>
                  </div>

                  <Button type="submit" disabled={loading} className="w-full h-14 bg-primary text-[#0B1220] rounded-2xl font-black uppercase text-xs tracking-widest shadow-2xl transition-all active:scale-95">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isWizard ? 'SUIVANT : FINANCES' : 'ENREGISTRER'}</Button>
              </div>
          </div>
        </form>
      </Form>
    </CardContent>
  );
}