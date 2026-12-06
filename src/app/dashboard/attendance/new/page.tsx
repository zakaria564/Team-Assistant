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
    Flag
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, addDoc, serverTimestamp, doc, getDoc, writeBatch, Timestamp } from "firebase/firestore";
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
    { code: 'P', label: 'Présent', color: 'bg-emerald-500', activeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
    { code: 'A', label: 'Absent', color: 'bg-red-500', activeColor: 'bg-red-500/10 text-red-500 border-red-500/20' },
    { code: 'AJ', label: 'Justifié', color: 'bg-blue-500', activeColor: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
    { code: 'R', label: 'Retard', color: 'bg-orange-500', activeColor: 'bg-orange-500/10 text-orange-500 border-orange-500/20' }
];

export default function NewAttendancePage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    
    // Config
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedType, setSelectedType] = useState("Entraînement");
    const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
    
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
                
                // Reset attendance map
                const newMap: Record<string, string> = {};
                data.forEach(p => newMap[p.id] = "");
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
            // Check for duplicate with strict time range
            const dateObj = new Date(selectedDate);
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
            if (!snapDup.empty) {
                toast({ variant: "destructive", title: "Doublon détecté", description: "Une feuille d'appel existe déjà pour ce groupe et ce type aujourd'hui." });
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
            toast({ variant: "destructive", title: "Erreur technique" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10 text-white">
                        <ArrowLeft className="h-6 w-6" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">Nouvel Appel</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mt-2">Registre d'assiduité technique protégé</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                {/* Configuration Panel */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-8 shadow-2xl">
                        <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                            <CheckSquare className="h-5 w-5" /> Séance
                        </h3>
                        
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Catégorie</label>
                                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                    <SelectTrigger className="h-12 bg-[#0B1220] border-white/5 text-white rounded-xl font-bold">
                                        <SelectValue placeholder="Sélectionner..." />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                        {PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Type d'activité</label>
                                <Select value={selectedType} onValueChange={setSelectedType}>
                                    <SelectTrigger className="h-12 bg-[#0B1220] border-white/5 text-white rounded-xl font-bold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[#111C2E] border-white/10 text-white">
                                        {ATTENDANCE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Date de la séance</label>
                                <Input 
                                    type="date" 
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="h-12 bg-[#0B1220] border-white/5 text-white rounded-xl font-bold"
                                />
                            </div>
                        </div>
                    </div>

                    {selectedCategory && players.length > 0 && (
                        <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-4 shadow-xl">
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Résumé d'appel</p>
                            <div className="flex justify-between items-center text-white">
                                <span className="text-xs font-bold">Effectif convoqué</span>
                                <span className="text-xl font-black italic">{players.length}</span>
                            </div>
                            <div className="flex justify-between items-center text-primary">
                                <span className="text-xs font-bold">Présents</span>
                                <span className="text-xl font-black italic">{Object.values(attendance).filter(s => s === 'P' || s === 'R').length}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Main List */}
                <div className="lg:col-span-3">
                    {!selectedCategory ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[48px] border-4 border-dashed border-white/5 opacity-40">
                            <Users className="h-20 w-20 text-slate-700 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500">Veuillez sélectionner une catégorie</p>
                        </div>
                    ) : loadingPlayers ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center">
                            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Chargement de l'effectif...</p>
                        </div>
                    ) : players.length === 0 ? (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[48px] border-4 border-dashed border-red-500/10">
                            <AlertTriangle className="h-16 w-16 text-red-500/40 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500">Aucun joueur actif dans cette catégorie</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {players.map((player) => (
                                    <div key={player.id} className="bg-[#111C2E] p-6 rounded-[32px] border border-white/5 flex items-center justify-between group transition-all hover:border-primary/20">
                                        <div className="flex items-center gap-6">
                                            <Avatar className="h-14 w-14 border-4 border-white/5 shadow-2xl">
                                                <AvatarImage src={player.photoUrl} className="object-cover" />
                                                <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">{player.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <h4 className="text-sm font-black text-white uppercase italic tracking-tighter truncate">{player.firstName} {player.name}</h4>
                                                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mt-1 flex items-center gap-2">
                                                    <Flag className="h-2 w-2" /> LICENCE: {player.licenseNumber || '---'}
                                                </p>
                                            </div>
                                        </div>
                                        
                                        <div className="flex gap-1.5">
                                            {STATUSES.map((s) => (
                                                <button
                                                    key={s.code}
                                                    onClick={() => handleStatusChange(player.id, s.code)}
                                                    className={cn(
                                                        "w-10 h-10 rounded-xl flex items-center justify-center text-[11px] font-black transition-all border-2",
                                                        attendance[player.id] === s.code 
                                                            ? s.activeColor
                                                            : "bg-white/5 border-transparent text-slate-600 hover:bg-white/10"
                                                    )}
                                                    title={s.label}
                                                >
                                                    {s.code}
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
                                    className="w-full h-20 bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-[32px] font-black uppercase text-xl italic tracking-tighter shadow-2xl transition-all flex items-center justify-center gap-4"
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