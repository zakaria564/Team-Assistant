"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
    ArrowLeft, 
    CheckSquare, 
    Calendar as CalendarIcon, 
    Users, 
    Loader2, 
    Save, 
    ShieldCheck, 
    AlertTriangle,
    Flag,
    Search,
    Clock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, writeBatch, Timestamp, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { format, startOfDay, endOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const PLAYER_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const ATTENDANCE_TYPES = [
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
];

const STATUSES = [
    { code: 'P', label: 'Présent', color: 'bg-emerald-500', activeColor: 'bg-emerald-500 text-white border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]' },
    { code: 'A', label: 'Absent', color: 'bg-red-500', activeColor: 'bg-red-500 text-white border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]' },
    { code: 'AJ', label: 'Justifié', color: 'bg-blue-500', activeColor: 'bg-blue-500 text-white border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.4)]' },
    { code: 'R', label: 'Retard', color: 'bg-orange-500', activeColor: 'bg-orange-500 text-white border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)]' }
];

export default function NewAttendancePage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    
    // Config
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedType, setSelectedType] = useState("Entraînement");
    const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [selectedTime, setSelectedTime] = useState(format(new Date(), "HH:mm"));
    const [searchQuery, setSearchQuery] = useState("");
    
    // Data
    const [players, setPlayers] = useState<any[]>([]);
    const [attendance, setAttendance] = useState<Record<string, string>>({});
    const [loadingPlayers, setLoadingPlayers] = useState(false);
    const [saving, setSaving] = useState(false);

    // Load players when category changes
    useEffect(() => {
        if (!selectedCategory || !user) return;
        
        const fetchPlayers = async () => {
            setLoadingPlayers(true);
            try {
                const q = query(
                    collection(db, "players"),
                    where("userId", "==", user.uid),
                    where("category", "==", selectedCategory),
                    where("status", "==", "Actif")
                );
                const snap = await getDocs(q);
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                setPlayers(data.sort((a,b) => a.name.localeCompare(b.name)));
                
                // Reset attendance map to code "P" (Present) by default for faster input
                const newMap: Record<string, string> = {};
                data.forEach(p => newMap[p.id] = "P");
                setAttendance(newMap);
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingPlayers(false);
            }
        };
        fetchPlayers();
    }, [selectedCategory, user]);

    const handleStatusChange = (playerId: string, status: string) => {
        setAttendance(prev => ({ ...prev, [playerId]: status }));
    };

    const handleSave = async () => {
        if (!user || !selectedCategory || saving) return;

        // Validation: all players must have a status
        const missing = Object.values(attendance).some(v => v === "");
        if (missing) {
            toast({ variant: "destructive", title: "Appel incomplet", description: "Veuillez renseigner le statut de tous les joueurs." });
            return;
        }

        setSaving(true);
        try {
            // Fusion de la date et de l'heure
            const [hours, minutes] = selectedTime.split(':').map(Number);
            const dateObj = new Date(selectedDate);
            dateObj.setHours(hours, minutes, 0, 0);

            // PROTECTION ANTI-DOUBLONS : Un seul registre par jour/catégorie/type/heure
            // On vérifie sur la plage de la journée pour éviter les erreurs, mais on autorise si l'heure est différente si besoin
            const startDay = startOfDay(dateObj);
            const endDay = endOfDay(dateObj);

            const qDup = query(
                collection(db, "attendanceSheets"),
                where("userId", "==", user.uid),
                where("category", "==", selectedCategory),
                where("type", "==", selectedType),
                where("date", ">=", startDay),
                where("date", "<=", endDay)
            );
            const snapDup = await getDocs(qDup);
            
            // Si une feuille existe déjà pour le même type/catégorie à la même heure exacte
            const isExactDup = snapDup.docs.some(d => d.data().date?.toDate().getTime() === dateObj.getTime());
            if (isExactDup) {
                toast({ variant: "destructive", title: "Doublon détecté", description: "Une feuille d'appel existe déjà pour ce groupe à cette heure précise." });
                setSaving(false);
                return;
            }

            const batch = writeBatch(db);
            const sheetRef = doc(collection(db, "attendanceSheets"));
            
            const stats = {
                present: Object.values(attendance).filter(s => s === 'P' || s === 'R').length,
                total: players.length
            };

            // 1. Create Sheet metadata
            batch.set(sheetRef, {
                userId: user.uid,
                coachId: user.uid,
                category: selectedCategory,
                gender: selectedCategory.includes('F') ? 'Féminin' : 'Masculin',
                date: Timestamp.fromDate(dateObj),
                type: selectedType,
                presentCount: stats.present,
                totalCount: stats.total,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            // 2. Create individual records
            players.forEach(p => {
                const recordRef = doc(collection(db, "attendanceRecords"));
                batch.set(recordRef, {
                    sheetId: sheetRef.id,
                    playerId: p.id,
                    userId: user.uid,
                    status: attendance[p.id],
                    date: Timestamp.fromDate(dateObj),
                    category: selectedCategory,
                    gender: p.gender || (selectedCategory.includes('F') ? 'Féminin' : 'Masculin'),
                    createdAt: serverTimestamp()
                });
            });

            await batch.commit();
            toast({ title: "Feuille enregistrée", description: "L'appel a été clôturé avec succès." });
            router.push("/dashboard/attendance");
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur de protection des données" });
        } finally {
            setSaving(false);
        }
    };

    const filteredPlayers = players.filter(p => 
        `${p.firstName} ${p.name}`.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-secondary border border-border h-12 w-12 hover:bg-muted text-foreground">
                        <ArrowLeft className="h-6 w-6" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-foreground leading-none">Nouvel Appel</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Registre d'assiduité technique protégé</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                {/* Configuration Panel */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-card p-8 rounded-[40px] border border-border space-y-8 shadow-xl">
                        <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                            <CheckSquare className="h-5 w-5" /> Séance
                        </h3>
                        
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Catégorie</label>
                                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                    <SelectTrigger className="h-12 bg-background border-border text-foreground rounded-xl font-bold">
                                        <SelectValue placeholder="Sélectionner..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Type d'activité</label>
                                <Select value={selectedType} onValueChange={setSelectedType}>
                                    <SelectTrigger className="h-12 bg-background border-border text-foreground rounded-xl font-bold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {ATTENDANCE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid grid-cols-1 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2">
                                        <CalendarIcon className="h-3 w-3" /> Date
                                    </label>
                                    <Input 
                                        type="date" 
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="h-12 bg-background border-border text-foreground rounded-xl font-bold"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2">
                                        <Clock className="h-3 w-3" /> Heure
                                    </label>
                                    <Input 
                                        type="time" 
                                        value={selectedTime}
                                        onChange={(e) => setSelectedTime(e.target.value)}
                                        className="h-12 bg-background border-border text-foreground rounded-xl font-bold"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {selectedCategory && players.length > 0 && (
                        <div className="bg-card p-8 rounded-[40px] border border-border space-y-4 shadow-xl">
                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Résumé d'appel</p>
                            <div className="flex justify-between items-center text-foreground">
                                <span className="text-xs font-bold">Effectif convoqué</span>
                                <span className="text-xl font-black italic">{players.length}</span>
                            </div>
                            <div className="flex justify-between items-center text-primary">
                                <span className="text-xs font-bold">Présents estimés</span>
                                <span className="text-xl font-black italic">{Object.values(attendance).filter(s => s === 'P' || s === 'R').length}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Main List */}
                <div className="lg:col-span-3">
                    {!selectedCategory ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-card rounded-[48px] border-4 border-dashed border-border opacity-40">
                            <Users className="h-20 w-20 text-muted-foreground mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-muted-foreground">Veuillez sélectionner une catégorie</p>
                        </div>
                    ) : loadingPlayers ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center">
                            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Chargement de l'effectif...</p>
                        </div>
                    ) : players.length === 0 ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-card rounded-[48px] border-4 border-dashed border-red-500/10">
                            <AlertTriangle className="h-16 w-16 text-red-500/40 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-muted-foreground">Aucun joueur actif dans cette catégorie</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="bg-card p-4 rounded-[32px] border border-border mb-6">
                                <div className="relative">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                                    <Input 
                                        placeholder="Filtrer l'effectif par nom..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-12 h-14 bg-background border-border rounded-2xl text-foreground font-bold"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3">
                                {filteredPlayers.map((player) => (
                                    <div key={player.id} className="bg-card p-4 sm:p-6 rounded-[24px] border border-border flex flex-col sm:flex-row items-center justify-between transition-all hover:bg-muted/30 gap-6">
                                        <div className="flex items-center gap-6 w-full sm:w-auto">
                                            <Avatar className="h-14 w-14 border-4 border-background ring-2 ring-border shadow-xl">
                                                <AvatarImage src={player.photoUrl} className="object-cover" />
                                                <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">{player.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <h4 className="text-base font-black text-foreground uppercase italic tracking-tight truncate pr-2">{player.firstName} {player.name}</h4>
                                                <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mt-1 flex items-center gap-2">
                                                    <Flag className="h-2 w-2 text-primary" /> LICENCE : {player.licenseNumber || '---'}
                                                </p>
                                            </div>
                                        </div>
                                        
                                        <div className="flex bg-background p-1.5 rounded-2xl border border-border w-full sm:w-auto justify-center gap-1.5">
                                            {STATUSES.map((s) => (
                                                <button
                                                    key={s.code}
                                                    onClick={() => handleStatusChange(player.id, s.code)}
                                                    className={cn(
                                                        "flex-1 sm:flex-none h-11 min-w-[50px] px-3 rounded-xl flex flex-col items-center justify-center transition-all duration-300 border-2",
                                                        attendance[player.id] === s.code 
                                                            ? s.activeColor
                                                            : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
                                                    )}
                                                    title={s.label}
                                                >
                                                    <span className="text-[12px] font-black leading-none">{s.code}</span>
                                                    <span className="text-[6px] font-black uppercase tracking-tighter mt-0.5">{s.label}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="pt-10">
                                <Button 
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="w-full h-20 bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-[32px] font-black uppercase text-xs sm:text-base md:text-xl italic tracking-tight shadow-2xl transition-all flex items-center justify-center gap-4"
                                >
                                    {saving ? <Loader2 className="h-8 w-8 animate-spin" /> : <><ShieldCheck className="h-8 w-8" /> CLÔTURER L'APPEL</>}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
