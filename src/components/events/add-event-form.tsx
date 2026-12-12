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
import { Loader2, Calendar as CalendarIcon, Trophy, MapPin, Users, CheckSquare, Flag, Info, ShieldCheck, Search, CheckCircle2, XCircle, ShieldAlert } from "lucide-react";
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
const eventStatuses = ["Prévu", "En cours", "Terminé", "Annulé", "Reporté"] as const;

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
  status: z.enum(eventStatuses).default("Prévu"),
  date: z.string({ required_error: "La date est requise." }),
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Format HH:mm."),
  location: z.string().optional(),
  teamHome: z.string().optional(),
  teamAway: z.string().optional(),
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
                            className="flex-1 h-11 bg-[#0B1220] border-white/5 text-white font-bold tracking-widest text-sm" 
                        />
                    </FormControl>
                    <PopoverTrigger asChild>
                        <Button type="button" variant="outline" size="icon" disabled={disabled} className="shrink-0 h-11 w-11 bg-[#0B1220] border-white/5 group hover:border-primary/50 transition-all">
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
    
    // Attendance State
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
            status: "Prévu", 
            date: "", 
            time: "", 
            location: "", 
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
        if(isEditMode && event) {
            form.reset({
                type: event.type, 
                category: event.category, 
                status: event.status || "Prévu",
                date: event.date ? format(event.date, "yyyy-MM-dd") : "",
                time: event.date ? format(event.date, "HH:mm") : "",
                location: event.location || "", 
                teamHome: event.teamHome || "", 
                teamAway: event.teamAway || "",
            });
            fetchExistingAttendance(event.id);
        }
    }, [event, isEditMode, form]);

    const fetchExistingAttendance = async (eventId: string) => {
        try {
            const q = query(collection(db, "attendanceRecords"), where("eventId", "==", eventId));
            const snap = await getDocs(q);
            const map: Record<string, string> = {};
            const idMap: Record<string, string> = {};
            snap.docs.forEach(d => {
                map[d.data().playerId] = d.data().status;
                idMap[d.data().playerId] = d.id;
            });
            setAttendance(prev => ({ ...prev, ...map }));
            setExistingAttendanceIds(idMap);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        if (!watchCategory || !user) {
            setPlayers([]);
            return;
        }
        
        const fetchPlayers = async () => {
            setLoadingPlayers(true);
            try {
                const q = query(
                    collection(db, "players"),
                    where("userId", "==", user.uid),
                    where("category", "==", watchCategory),
                    where("status", "==", "Actif")
                );
                const snap = await getDocs(q);
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                setPlayers(data.sort((a,b) => a.name.localeCompare(b.name)));
                
                if (!isEditMode) {
                    const newMap: Record<string, string> = {};
                    data.forEach(p => newMap[p.id] = "NR");
                    setAttendance(newMap);
                }
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingPlayers(false);
            }
        };
        fetchPlayers();
    }, [watchCategory, user, isEditMode]);

    const handleStatusChange = (playerId: string, status: string) => {
        if (existingAttendanceIds[playerId]) {
            toast({ 
                variant: "destructive", 
                title: "Enregistrement Scellé", 
                description: "Une présence enregistrée ne peut plus être modifiée." 
            });
            return;
        }
        setAttendance(prev => ({ ...prev, [playerId]: status }));
    };

    const handleBulkStatusChange = (status: string) => {
        const newMap = { ...attendance };
        let count = 0;
        players.forEach(p => {
            if (!existingAttendanceIds[p.id]) {
                newMap[p.id] = status;
                count++;
            }
        });
        if (count === 0) {
            toast({ variant: "destructive", title: "Action impossible", description: "Tous les records de cet effectif sont déjà définitifs." });
            return;
        }
        setAttendance(newMap);
        toast({ title: `Action groupée appliquée à ${count} nouveaux records.` });
    };

    const filteredPlayers = players.filter(p => 
        `${p.firstName} ${p.name}`.toLowerCase().includes(searchQuery.toLowerCase())
    );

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
                updatedAt: serverTimestamp()
            };

            if (!isEditMode) eventData.createdAt = serverTimestamp();
            if (isMatch) { 
                eventData.teamHome = values.teamHome || null; 
                eventData.teamAway = values.teamAway || null; 
            }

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
                }
            });

            await batch.commit();
            
            toast({ title: isEditMode ? "Événement mis à jour" : "Événement créé", description: "Les nouvelles présences ont été verrouillées." }); 
            router.push("/dashboard/events"); 
        } catch (error) { 
            console.error(error);
            toast({ variant: "destructive", title: "Erreur technique" }); 
        } finally { setLoading(false); }
    }
    
    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-10 max-w-5xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div className="space-y-6">
                        <div className="bg-[#111C2E] p-8 rounded-[32px] border border-white/5 space-y-6 shadow-xl">
                            <h3 className="font-black text-primary uppercase text-[10px] tracking-widest flex items-center gap-3 italic">
                                <CalendarIcon className="h-4 w-4" /> Informations Générales
                            </h3>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <FormField control={form.control} name="type" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Nature</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger className="bg-[#0B1220] border-white/5 h-11 text-white font-bold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                                {eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="status" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Statut</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger className="bg-[#0B1220] border-white/5 h-11 text-white font-bold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                                {eventStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </FormItem>
                                )} />
                            </div>

                            <FormField control={form.control} name="category" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Catégorie Concernée</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value} disabled={isEditMode}>
                                        <FormControl>
                                            <SelectTrigger className={cn("bg-[#0B1220] border-white/5 h-11 text-white font-bold", isEditMode && "opacity-50")}>
                                                <SelectValue placeholder="Sélectionner..." />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                            {PLAYER_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <FormField control={form.control} name="date" render={({ field }) => <DateField label="Date" field={field} />} />
                                <FormField control={form.control} name="time" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Coup d'envoi</FormLabel>
                                        <Input type="time" {...field} className="bg-[#0B1220] border-white/5 h-11 text-white font-bold" />
                                    </FormItem>
                                )} />
                            </div>

                            <FormField control={form.control} name="location" render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="font-bold text-[10px] uppercase text-slate-500">Lieu / Stade</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                            <Input {...field} placeholder="Ex: Stade Municipal" className="pl-10 bg-[#0B1220] border-white/5 h-11 text-white font-bold" />
                                        </div>
                                    </FormControl>
                                </FormItem>
                            )} />
                        </div>

                        {isMatch && (
                            <div className="p-8 border border-primary/10 rounded-[32px] bg-primary/5 space-y-6 shadow-inner">
                                <h3 className="font-black text-primary uppercase text-[10px] tracking-widest flex items-center gap-3 italic">
                                    <Trophy className="h-4 w-4" /> Détails Rencontre
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <FormField control={form.control} name="teamHome" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black text-[10px] uppercase text-slate-500">Domicile</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                                <FormControl>
                                                    <SelectTrigger className="bg-[#0B1220] border-white/5 h-11 text-white font-bold">
                                                        <SelectValue placeholder="Choisir..." />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                                    <SelectItem value={clubName}>{clubName}</SelectItem>
                                                    {opponents.filter(opp => opp !== watchAway).map(opp => <SelectItem key={opp} value={opp}>{opp}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="teamAway" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black text-[10px] uppercase text-slate-500">Extérieur</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                                <FormControl>
                                                    <SelectTrigger className="bg-[#0B1220] border-white/5 h-11 text-white font-bold">
                                                        <SelectValue placeholder="Choisir..." />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                                    <SelectItem value={clubName}>{clubName}</SelectItem>
                                                    {opponents.filter(opp => opp !== watchHome).map(opp => <SelectItem key={opp} value={opp}>{opp}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="space-y-6">
                        {!watchCategory ? (
                            <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[32px] border-4 border-dashed border-white/5 opacity-40 p-10 text-center">
                                <Users className="h-20 w-20 text-slate-700 mb-6" />
                                <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500">Sélectionnez une catégorie pour ouvrir la feuille de présence</p>
                            </div>
                        ) : (
                            <div className="bg-[#111C2E] rounded-[32px] border border-white/5 flex flex-col h-full shadow-2xl overflow-hidden">
                                <div className="p-8 border-b border-white/5 flex flex-col gap-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-black text-white uppercase text-sm tracking-widest flex items-center gap-3">
                                                <CheckSquare className="h-5 w-5 text-primary" /> Présences Scellées
                                            </h3>
                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mt-1">Immutabilité active pour {watchCategory}</p>
                                        </div>
                                        <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black">
                                            {players.length} JOUEURS
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-2 p-3 bg-amber-500/10 rounded-xl border border-amber-500/20">
                                        <ShieldAlert className="h-3 w-3 text-amber-500" />
                                        <p className="text-[8px] font-bold text-amber-500 uppercase">
                                            Les présences déjà enregistrées ne peuvent être modifiées.
                                        </p>
                                    </div>
                                </div>

                                {players.length > 0 && (
                                    <div className="p-4 bg-white/5 border-b border-white/5 flex flex-col gap-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                                            <Input 
                                                placeholder="Rechercher un joueur..." 
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                className="h-9 pl-9 bg-[#0B1220] border-white/5 text-[10px] font-bold"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <Button 
                                                type="button" 
                                                variant="ghost" 
                                                size="sm" 
                                                onClick={() => handleBulkStatusChange('P')}
                                                className="flex-1 h-8 text-[9px] font-black uppercase text-emerald-500 bg-emerald-500/5 hover:bg-emerald-500/10 rounded-xl"
                                            >
                                                <CheckCircle2 className="h-3 w-3 mr-1" /> MARQUER NOUVEAUX PRÉSENTS
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                {loadingPlayers ? (
                                    <div className="flex-1 flex flex-col items-center justify-center p-20">
                                        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
                                        <p className="text-[10px] font-black uppercase text-slate-500">Chargement de l'effectif...</p>
                                    </div>
                                ) : (
                                    <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[500px] scrollbar-premium">
                                        {filteredPlayers.map((player) => {
                                            const isSaved = !!existingAttendanceIds[player.id];
                                            return (
                                                <div key={player.id} className={cn(
                                                    "p-4 rounded-2xl border flex items-center justify-between transition-all",
                                                    isSaved ? "bg-[#17263A]/50 border-white/5 opacity-80" : "bg-[#0B1220] border-white/5 hover:border-primary/20"
                                                )}>
                                                    <div className="flex items-center gap-4">
                                                        <Avatar className="h-10 w-10 border-2 border-white/5">
                                                            <AvatarImage src={player.photoUrl} className="object-cover" />
                                                            <AvatarFallback className="bg-primary/10 text-primary font-black italic text-xs">{player.name.charAt(0)}</AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <h4 className="text-xs font-black text-white uppercase italic truncate">{player.firstName} {player.name}</h4>
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                <p className="text-[8px] font-black text-slate-500 uppercase">Licence: {player.licenseNumber || '---'}</p>
                                                                {isSaved && <Badge className="h-3 bg-emerald-500/20 text-emerald-500 border-none text-[6px] px-1 font-black">ENREGISTRÉ</Badge>}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="flex gap-1">
                                                        {ATTENDANCE_STATUSES.map((s) => (
                                                            <button
                                                                key={s.code}
                                                                type="button"
                                                                disabled={isSaved}
                                                                onClick={() => handleStatusChange(player.id, s.code)}
                                                                className={cn(
                                                                    "w-8 h-8 rounded-lg flex items-center justify-center text-[9px] font-black transition-all border",
                                                                    attendance[player.id] === s.code 
                                                                        ? s.activeColor
                                                                        : "bg-white/5 border-transparent text-slate-600 hover:bg-white/10",
                                                                    isSaved && "cursor-not-allowed"
                                                                )}
                                                                title={isSaved ? "Déjà enregistré - Immuable" : s.label}
                                                            >
                                                                {s.code}
                                                            </button>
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
                    <Button 
                        type="submit" 
                        disabled={loading} 
                        className="w-full h-20 bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[32px] font-black uppercase text-xl italic tracking-tighter shadow-2xl transition-all flex items-center justify-center gap-4"
                    >
                        {loading ? <Loader2 className="h-8 w-8 animate-spin" /> : <><ShieldCheck className="h-8 w-8" /> {isEditMode ? "METTRE À JOUR & SCELLER" : "VALIDER & SCELLER LE REGISTRE"}</>}
                    </Button>
                </div>
            </form>
        </Form>
    );
}
