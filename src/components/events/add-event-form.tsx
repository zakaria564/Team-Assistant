
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useCallback, useMemo } from "react";
import { Loader2, Calendar as CalendarIcon, Trophy, MapPin, Users, CheckSquare, Flag, Info, ShieldCheck, Search, CheckCircle2, XCircle, ShieldAlert, MessageSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { format, parse, isValid } from "date-fns";
import { fr } from "date-fns/locale";
import { collection, addDoc, doc, updateDoc, getDoc, getDocs, query, where, writeBatch, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, formatAppDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";

const eventTypes = [
    "Entraînement", 
    "Match de Championnat", 
    "Match Amical", 
    "Match de Coupe", 
    "Tournoi", 
    "Stage", 
    "Détection", 
    "Réunion", 
    "Tournoi Interne", 
    "Sortie / Loisir", 
    "Événement Spécial"
] as const;

const eventStatuses = ["À venir", "En cours", "Terminé", "Annulé", "Archivé"] as const;

const PLAYER_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const ATTENDANCE_STATUSES = [
    { code: 'P', label: 'Présent', activeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
    { code: 'A', label: 'Absent', activeColor: 'bg-red-500/10 text-red-500 border-red-500/20' },
    { code: 'AJ', label: 'Justifié', activeColor: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
    { code: 'R', label: 'Retard', activeColor: 'bg-orange-500/10 text-orange-500 border-orange-500/20' },
    { code: 'NR', label: 'N/R', activeColor: 'bg-slate-500/10 text-slate-500 border-slate-500/20' }
];

const formSchema = z.object({
  type: z.enum(eventTypes, { required_error: "Le type est requis." }),
  category: z.string({ required_error: "La catégorie est requise." }),
  status: z.enum(eventStatuses).default("À venir"),
  date: z.string({ required_error: "La date est requise." }),
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Format HH:mm."),
  location: z.string().optional().or(z.literal('')),
  description: z.string().optional().or(z.literal('')),
  teamHome: z.string().optional().or(z.literal('')),
  teamAway: z.string().optional().or(z.literal('')),
});

const DateField = ({ label, field, disabled = false }: { label: string, field: any, disabled?: boolean }) => {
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
            <FormLabel className="font-bold text-[10px] uppercase text-slate-500 mb-1.5">{label}</FormLabel>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="flex gap-2">
                    <FormControl>
                        <Input 
                            placeholder="JJ/MM/AAAA" 
                            value={inputValue} 
                            onChange={handleInputChange}
                            disabled={disabled}
                            className="flex-1 h-11 bg-background border-border text-foreground font-bold tracking-widest text-sm" 
                        />
                    </FormControl>
                    <PopoverTrigger asChild>
                        <Button type="button" variant="outline" size="icon" disabled={disabled} className="shrink-0 h-11 w-11 bg-background border-border group hover:border-primary transition-all">
                            <CalendarIcon className="h-4 w-4 text-slate-500 group-hover:text-primary transition-colors" />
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
                        fromYear={new Date().getFullYear() - 2}
                        toYear={new Date().getFullYear() + 5}
                    />
                </PopoverContent>
            </Popover>
            <FormMessage />
        </FormItem>
    );
};

export function AddEventForm({ event }: { event?: any }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [opponents, setOpponents] = useState<string[]>([]);
    const [clubName, setClubName] = useState("Votre Club");
    
    const [players, setPlayers] = useState<any[]>([]);
    const [attendance, setAttendance] = useState<Record<string, string>>({});
    const [existingAttendanceIds, setExistingAttendanceIds] = useState<Record<string, string>>({});
    const [loadingPlayers, setLoadingPlayers] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const router = useRouter();
    const isEditMode = !!event;

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: { 
            type: "Entraînement", 
            category: "", 
            status: "À venir", 
            date: "", 
            time: "", 
            location: "", 
            description: "",
            teamHome: "", 
            teamAway: "" 
        }
    });

    const watchType = form.watch("type");
    const watchCategory = form.watch("category");
    const watchHome = form.watch("teamHome");
    const watchAway = form.watch("teamAway");
    const isMatch = watchType.includes("Match") || watchType.includes("Tournoi");

    useEffect(() => {
        const fetchInitial = async () => {
            if (!user) return;
            try {
                const clubDoc = await getDoc(doc(db, "clubs", user.uid));
                const opponentsSnap = await getDocs(query(collection(db, "opponents"), where("userId", "==", user.uid)));
                if (clubDoc.exists()) setClubName(clubDoc.data().clubName || "Votre Club");
                setOpponents(opponentsSnap.docs.map(d => d.data().name as string).sort());
            } catch (error) { console.error(error); }
        };
        fetchInitial();
    }, [user]);

    useEffect(() => {
        if(isEditMode && event && user) {
            form.reset({
                type: event.type, 
                category: event.category, 
                status: event.status || "À venir",
                date: event.date ? format(event.date, "yyyy-MM-dd") : "",
                time: event.date ? format(event.date, "HH:mm") : "",
                location: event.location || "", 
                description: event.description || event.notes || "",
                teamHome: event.teamHome || "", 
                teamAway: event.teamAway || "",
            });
            fetchExistingAttendance(event.id, user.uid);
        }
    }, [event, isEditMode, form, user]);

    const fetchExistingAttendance = async (eventId: string, userId: string) => {
        try {
            const q = query(
                collection(db, "attendanceRecords"), 
                where("userId", "==", userId),
                where("eventId", "==", eventId)
            );
            const snap = await getDocs(q);
            const map: Record<string, string> = {};
            const idMap: Record<string, string> = {};
            snap.docs.forEach(d => {
                map[d.data().playerId] = d.data().status;
                idMap[d.data().playerId] = d.id;
            });
            setAttendance(prev => ({ ...prev, ...map }));
            setExistingAttendanceIds(idMap);
        } catch (e) { console.error("Fetch Attendance Error:", e); }
    };

    useEffect(() => {
        if (!watchCategory || !user) { setPlayers([]); return; }
        const fetchPlayers = async () => {
            setLoadingPlayers(true);
            try {
                const q = query(collection(db, "players"), where("userId", "==", user.uid), where("category", "==", watchCategory), where("status", "==", "Actif"));
                const snap = await getDocs(q);
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                setPlayers(data.sort((a,b) => a.name.localeCompare(b.name)));
                if (!isEditMode) {
                    const newMap: Record<string, string> = {};
                    data.forEach(p => newMap[p.id] = "NR");
                    setAttendance(newMap);
                }
            } catch (e) { console.error(e); } finally { setLoadingPlayers(false); }
        };
        fetchPlayers();
    }, [watchCategory, user, isEditMode]);

    const handleStatusChange = (playerId: string, status: string) => {
        if (existingAttendanceIds[playerId] && event?.status === 'Archivé') {
            toast({ variant: "destructive", title: "Action impossible", description: "Le registre est scellé car l'événement est archivé." });
            return;
        }
        setAttendance(prev => ({ ...prev, [playerId]: status }));
    };

    const handleBulkStatusChange = (status: string) => {
        const newMap = { ...attendance };
        let count = 0;
        players.forEach(p => { if (!existingAttendanceIds[p.id]) { newMap[p.id] = status; count++; } });
        if (count === 0) return;
        setAttendance(newMap);
        toast({ title: `Action appliquée à ${count} records.` });
    };

    const filteredPlayers = players.filter(p => `${p.firstName} ${p.name}`.toLowerCase().includes(searchQuery.toLowerCase()));

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user) return;
        setLoading(true);
        try {
            const [h, m] = values.time.split(':').map(Number);
            const combinedDate = new Date(values.date); 
            combinedDate.setHours(h, m, 0, 0);
            
            const batch = writeBatch(db);
            const eventRef = isEditMode ? doc(db, "events", event.id) : doc(collection(db, "events"));
            
            const eventData: any = { 
                userId: user.uid, 
                type: values.type, 
                date: combinedDate, 
                category: values.category, 
                status: values.status, 
                location: values.location || null,
                description: values.description || null,
                updatedAt: serverTimestamp()
            };
            if (!isEditMode) eventData.createdAt = serverTimestamp();
            if (isMatch) { eventData.teamHome = values.teamHome || null; eventData.teamAway = values.teamAway || null; }

            batch.set(eventRef, eventData, { merge: true });

            players.forEach(p => {
                const status = attendance[p.id] || "NR";
                if (!existingAttendanceIds[p.id]) {
                    const recRef = doc(collection(db, "attendanceRecords"));
                    batch.set(recRef, {
                        eventId: eventRef.id, 
                        playerId: p.id, 
                        userId: user.uid, 
                        status, 
                        date: combinedDate, 
                        category: values.category, 
                        type: values.type, 
                        gender: p.gender || (values.category.includes('F') ? 'Féminin' : 'Masculin'), 
                        createdAt: serverTimestamp()
                    });
                } else if (isEditMode) {
                    // Update existing attendance if needed
                    const recRef = doc(db, "attendanceRecords", existingAttendanceIds[p.id]);
                    batch.update(recRef, { status, updatedAt: serverTimestamp() });
                }
            });
            await batch.commit();
            toast({ title: isEditMode ? "Mise à jour effectuée" : "Événement créé", description: "Historique et registre synchronisés." }); 
            router.push("/dashboard/events"); 
        } catch (error) { console.error(error); toast({ variant: "destructive", title: "Erreur technique" }); } finally { setLoading(false); }
    }
    
    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-10 max-w-5xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div className="space-y-6">
                        <div className="bg-card p-6 md:p-8 rounded-3xl md:rounded-[40px] border border-border space-y-6 shadow-xl">
                            <h3 className="font-black text-primary uppercase text-[10px] tracking-widest flex items-center gap-3 italic pr-2">
                                <CalendarIcon className="h-4 w-4" /> Détails Séance
                            </h3>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <FormField control={form.control} name="type" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Nature</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value ?? ""}>
                                            <FormControl><SelectTrigger className="bg-background border-border h-11"><SelectValue /></SelectTrigger></FormControl>
                                            <SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="status" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Statut</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value ?? ""}>
                                            <FormControl><SelectTrigger className="bg-background border-border h-11"><SelectValue /></SelectTrigger></FormControl>
                                            <SelectContent>{eventStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </FormItem>
                                )} />
                            </div>

                            <FormField control={form.control} name="category" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Catégorie</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value ?? ""} disabled={isEditMode}>
                                        <FormControl><SelectTrigger className="bg-background border-border h-11"><SelectValue placeholder="Sélectionner..." /></SelectTrigger></FormControl>
                                        <SelectContent>{PLAYER_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <FormField control={form.control} name="date" render={({ field }) => <DateField label="Date" field={field} />} />
                                <FormField control={form.control} name="time" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Heure</FormLabel>
                                        <Input type="time" {...field} value={field.value ?? ""} className="bg-background border-border h-11 font-bold" />
                                    </FormItem>
                                )} />
                            </div>

                            <FormField control={form.control} name="location" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Lieu</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                            <Input {...field} value={field.value ?? ""} placeholder="Ex: Stade Municipal" className="pl-10 bg-background border-border h-11" />
                                        </div>
                                    </FormControl>
                                </FormItem>
                            )} />
                        </div>

                        <div className="bg-card p-6 md:p-8 rounded-3xl md:rounded-[40px] border border-border space-y-4 shadow-xl">
                            <h3 className="font-black text-slate-500 uppercase text-[10px] tracking-widest flex items-center gap-3 italic pr-2">
                                <MessageSquare className="h-4 w-4" /> Description & Compte rendu
                            </h3>
                            <FormField control={form.control} name="description" render={({ field }) => (
                                <FormItem>
                                    <FormControl>
                                        <Textarea 
                                            {...field} 
                                            value={field.value ?? ""}
                                            placeholder="Notes sur la séance, consignes ou bilan technique..."
                                            className="min-h-[120px] bg-background border-border"
                                        />
                                    </FormControl>
                                </FormItem>
                            )} />
                        </div>

                        {isMatch && (
                            <div className="p-6 md:p-8 border border-primary/20 rounded-3xl md:rounded-[40px] bg-primary/5 space-y-6 shadow-inner">
                                <h3 className="font-black text-primary uppercase text-[10px] tracking-widest flex items-center gap-3 italic pr-2"><Trophy className="h-4 w-4" /> Match</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <FormField control={form.control} name="teamHome" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black text-[10px] uppercase text-slate-500">Domicile</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value ?? ""}>
                                                <FormControl><SelectTrigger className="bg-background border-border h-11"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                                <SelectContent><SelectItem value={clubName}>{clubName}</SelectItem>{opponents.filter(opp => opp !== watchAway).map(opp => <SelectItem key={opp} value={opp}>{opp}</SelectItem>)}</SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="teamAway" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black text-[10px] uppercase text-slate-500">Extérieur</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value ?? ""}>
                                                <FormControl><SelectTrigger className="bg-background border-border h-11"><SelectValue placeholder="Choisir..." /></SelectTrigger></FormControl>
                                                <SelectContent><SelectItem value={clubName}>{clubName}</SelectItem>{opponents.filter(opp => opp !== watchHome).map(opp => <SelectItem key={opp} value={opp}>{opp}</SelectItem>)}</SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="space-y-6">
                        {!watchCategory ? (
                            <div className="h-full min-h-[300px] flex flex-col items-center justify-center bg-card rounded-3xl md:rounded-[48px] border-4 border-dashed border-border opacity-40 p-10 text-center">
                                <Users className="h-16 w-16 text-muted-foreground mb-4" />
                                <p className="text-base font-black uppercase italic tracking-tight text-muted-foreground pr-2">Sélectionnez une catégorie pour l'appel</p>
                            </div>
                        ) : (
                            <div className="bg-card rounded-3xl md:rounded-[48px] border border-border flex flex-col h-full shadow-2xl overflow-hidden">
                                <div className="p-6 md:p-8 border-b border-border flex flex-col gap-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-black text-foreground uppercase text-xs md:text-sm tracking-tight flex items-center gap-2 md:gap-3 pr-2">
                                                <CheckSquare className="h-4 w-4 md:h-5 md:w-5 text-primary" /> Présences Scellées
                                            </h3>
                                        </div>
                                        <Badge className="bg-primary/10 text-primary border-none text-[8px] md:text-[10px] font-black h-5 md:h-6">{players.length} JOUEURS</Badge>
                                    </div>
                                    <div className="flex items-center gap-2 p-3 bg-amber-500/10 rounded-xl border border-amber-500/20">
                                        <ShieldAlert className="h-3 w-3 text-amber-500 shrink-0" />
                                        <p className="text-[7px] md:text-[9px] font-bold text-amber-500 uppercase leading-tight">Records définitifs après validation.</p>
                                    </div>
                                </div>

                                {players.length > 0 && (
                                    <div className="p-4 bg-muted/30 border-b border-border flex flex-col gap-3">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input placeholder="Filtrer..." value={searchQuery ?? ""} onChange={(e) => setSearchQuery(e.target.value)} className="h-9 pl-9 bg-background border-border text-[10px] font-bold" />
                                        </div>
                                        <Button type="button" variant="ghost" size="sm" onClick={() => handleBulkStatusChange('P')} className="w-full h-8 text-[8px] md:text-[9px] font-black uppercase text-emerald-500 bg-emerald-500/5 hover:bg-emerald-500/10 rounded-lg">MARQUER PRÉSENTS</Button>
                                    </div>
                                )}

                                {loadingPlayers ? (
                                    <div className="flex-1 flex flex-col items-center justify-center p-10"><Loader2 className="h-8 w-8 animate-spin text-primary mb-3" /></div>
                                ) : (
                                    <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[400px] scrollbar-premium">
                                        {filteredPlayers.map((player) => {
                                            const isSaved = !!existingAttendanceIds[player.id] && event?.status === 'Archivé';
                                            return (
                                                <div key={player.id} className={cn("p-3 rounded-xl border flex items-center justify-between transition-all", isSaved ? "bg-muted/50 border-border/50 opacity-80" : "bg-background border-border hover:border-primary/20")}>
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <Avatar className="h-8 w-8 border-2 border-border shadow-sm"><AvatarImage src={player.photoUrl} className="object-cover" /><AvatarFallback className="bg-primary/10 text-primary font-black italic text-[8px]">{player.name.charAt(0)}</AvatarFallback></Avatar>
                                                        <div className="min-w-0">
                                                            <h4 className="text-[10px] font-black text-foreground uppercase italic tracking-tight truncate pr-2">{player.firstName} {player.name}</h4>
                                                            {existingAttendanceIds[player.id] && <span className="text-[6px] font-black text-emerald-500 uppercase">Enregistré</span>}
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-0.5">
                                                        {ATTENDANCE_STATUSES.map((s) => (
                                                            <button key={s.code} type="button" disabled={isSaved} onClick={() => handleStatusChange(player.id, s.code)} className={cn("w-6 h-6 md:w-8 md:h-8 rounded-md flex items-center justify-center text-[7px] md:text-[9px] font-black transition-all border", attendance[player.id] === s.code ? s.activeColor : "bg-muted/50 border-transparent text-slate-500", isSaved && "cursor-not-allowed")}>{s.code}</button>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className="pt-6">
                    <Button type="submit" disabled={loading} className="w-full h-14 md:h-20 bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-2xl md:rounded-[32px] font-black uppercase text-base md:text-xl italic tracking-tight shadow-2xl transition-all flex items-center justify-center gap-4">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <><ShieldCheck className="h-6 w-6 md:h-8 md:w-8" /> VALIDER & ENREGISTRER</>}
                    </Button>
                </div>
            </form>
        </Form>
    );
}
