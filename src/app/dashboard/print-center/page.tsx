
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    Trophy, 
    Search, 
    Upload, 
    Loader2, 
    ArrowLeft, 
    CheckCircle2, 
    Plus,
    Star,
    Sparkles,
    Trash2,
    Settings2,
    MonitorPlay,
    User,
    ChevronRight,
    Award,
    ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, getDoc, getDocs, addDoc, deleteDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { DiplomaPreview } from "@/components/print-center/diploma-preview";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const DIPLOMA_TYPES = [
    { id: 'best_player', label: 'DIPLÔME DU MEILLEUR JOUEUR', icon: Trophy, color: 'text-yellow-500' },
    { id: 'top_scorer', label: 'DIPLÔME DU MEILLEUR BUTEUR', icon: Star, color: 'text-primary' },
    { id: 'best_passer', label: 'DIPLÔME DU MEILLEUR PASSEUR', icon: Award, color: 'text-blue-500' },
    { id: 'disciplined', label: 'JOUEUR LE PLUS DISCIPLINAIRE', icon: ShieldAlert, color: 'text-emerald-500' },
];

export default function AwardsCenterPage() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const router = useRouter();
    
    // Data States
    const [players, setPlayers] = useState<any[]>([]);
    const [templates, setTemplates] = useState<any[]>([]);
    const [clubInfo, setClubInfo] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    // Selection States
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
    const [selectedType, setSelectedType] = useState<any>(null);
    const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
    const [playerStats, setPlayerStats] = useState({ goals: 0, assists: 0, matches: 0 });

    // Fetch Initial Data
    useEffect(() => {
        if (!user) return;
        
        const unsubClub = onSnapshot(doc(db, "clubs", user.uid), (snap) => {
            if (snap.exists()) setClubInfo(snap.data());
        });

        const qPlayers = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubPlayers = onSnapshot(qPlayers, (snap) => {
            setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.name.localeCompare(b.name)));
        });

        const qTemplates = query(collection(db, "diplomaTemplates"), where("userId", "==", user.uid));
        const unsubTemplates = onSnapshot(qTemplates, (snap) => {
            setTemplates(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            setLoading(false);
        });

        return () => { unsubClub(); unsubPlayers(); unsubTemplates(); };
    }, [user]);

    // Calculate Stats
    useEffect(() => {
        if (!selectedPlayer || !user) return;
        const fetchStats = async () => {
            const q = query(collection(db, "events"), where("userId", "==", user.uid), where("status", "==", "Terminé"));
            const snap = await getDocs(q);
            let goals = 0, assists = 0, matches = 0;
            snap.docs.forEach(d => {
                const data = d.data();
                if (data.category === selectedPlayer.category) {
                    matches++;
                    (data.scorers || []).forEach((s: any) => { if (s.playerId === selectedPlayer.id) goals++; });
                    (data.assisters || []).forEach((a: any) => { if (a.playerId === selectedPlayer.id) assists++; });
                }
            });
            setPlayerStats({ goals, assists, matches });
        };
        fetchStats();
    }, [selectedPlayer, user]);

    const handleImportTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        setUploading(true);
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const base64Image = event.target?.result as string;
                await addDoc(collection(db, "diplomaTemplates"), {
                    userId: user.uid,
                    name: file.name.split('.')[0],
                    imageUrl: base64Image,
                    createdAt: serverTimestamp(),
                    settings: {
                        playerName: { x: 50, y: 40, fontSize: 32, color: '#000000', bold: true },
                        title: { x: 50, y: 25, fontSize: 24, color: '#D4AF37', bold: true },
                        clubName: { x: 50, y: 15, fontSize: 18, color: '#000000', bold: false },
                        stats: { x: 50, y: 55, fontSize: 16, color: '#000000', bold: true },
                        date: { x: 80, y: 85, fontSize: 12, color: '#666666', bold: false }
                    }
                });
                toast({ title: "Modèle importé avec succès" });
            } catch (err) {
                toast({ variant: "destructive", title: "Erreur lors de l'importation" });
            } finally {
                setUploading(false);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleDeleteTemplate = async (id: string) => {
        try {
            await deleteDoc(doc(db, "diplomaTemplates", id));
            if (selectedTemplate?.id === id) setSelectedTemplate(null);
            toast({ title: "Modèle supprimé" });
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
    };

    const filteredPlayers = useMemo(() => {
        return players.filter(p => 
            `${p.firstName} ${p.name}`.toLowerCase().includes(searchTerm.toLowerCase()) || 
            p.number?.toString() === searchTerm
        );
    }, [players, searchTerm]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Ouverture du Centre des Diplômes...</p>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-20">
            {/* Header Elite */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none flex items-center gap-4">
                        <Trophy className="h-10 w-10 text-primary" /> AWARDS & DIPLOMA CENTER
                    </h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Création et impression de distinctions sportives officielles.</span>
                    </div>
                </div>
                <div className="relative">
                    <input type="file" id="import-tpl" className="hidden" accept="image/*" onChange={handleImportTemplate} />
                    <Button asChild className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl">
                        <label htmlFor="import-tpl" className="cursor-pointer flex items-center gap-3">
                            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                            IMPORTER UN MODÈLE DE DIPLÔME
                        </label>
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Configuration Panel */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Étape 1 : Joueur */}
                    <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardHeader className="p-8 pb-0">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center text-[#0B1220] font-black italic">01</span>
                                <CardTitle className="text-lg font-black uppercase italic text-white">SÉLECTION JOUEUR</CardTitle>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                <Input 
                                    placeholder="Rechercher athlète..." 
                                    className="pl-10 h-12 bg-[#0B1220] border-white/5 rounded-2xl text-xs font-bold text-white"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <ScrollArea className="h-[200px] px-4">
                                <div className="space-y-2">
                                    {filteredPlayers.map(p => (
                                        <div 
                                            key={p.id} 
                                            onClick={() => setSelectedPlayer(p)}
                                            className={cn(
                                                "p-3 rounded-2xl cursor-pointer transition-all flex items-center justify-between",
                                                selectedPlayer?.id === p.id ? "bg-primary text-[#0B1220]" : "bg-white/5 hover:bg-white/10 text-slate-400"
                                            )}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="h-8 w-8 rounded-lg bg-black/20 flex items-center justify-center font-black text-xs">#{p.number || '--'}</div>
                                                <span className="font-black uppercase tracking-tighter text-xs truncate">{p.firstName} {p.name}</span>
                                            </div>
                                            {selectedPlayer?.id === p.id && <CheckCircle2 className="h-4 w-4" />}
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    {/* Étape 2 : Type de Diplôme */}
                    <Card className={cn(
                        "bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden transition-all duration-500",
                        !selectedPlayer && "opacity-40 grayscale pointer-events-none"
                    )}>
                        <CardHeader className="p-8 pb-0">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center text-[#0B1220] font-black italic">02</span>
                                <CardTitle className="text-lg font-black uppercase italic text-white">TYPE DE DIPLÔME</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6 grid grid-cols-1 gap-3">
                            {DIPLOMA_TYPES.map(type => (
                                <div 
                                    key={type.id} 
                                    onClick={() => setSelectedType(type)}
                                    className={cn(
                                        "p-4 rounded-2xl cursor-pointer transition-all border-2 flex items-center gap-4",
                                        selectedType?.id === type.id 
                                            ? "bg-white border-primary shadow-xl" 
                                            : "bg-[#0B1220] border-white/5 hover:border-white/10"
                                    )}
                                >
                                    <type.icon className={cn("h-5 w-5", selectedType?.id === type.id ? type.color : "text-slate-500")} />
                                    <span className={cn(
                                        "text-[10px] font-black uppercase tracking-widest",
                                        selectedType?.id === type.id ? "text-[#0B1220]" : "text-slate-400"
                                    )}>{type.label}</span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    {/* Étape 3 : Mes Modèles */}
                    <Card className={cn(
                        "bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden transition-all duration-500",
                        (!selectedPlayer || !selectedType) && "opacity-40 grayscale pointer-events-none"
                    )}>
                        <CardHeader className="p-8 pb-0">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-8 w-8 rounded-xl bg-white flex items-center justify-center text-[#0B1220] font-black italic">03</span>
                                <CardTitle className="text-lg font-black uppercase italic text-white">MODÈLE D'IMAGE</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <ScrollArea className="h-[200px] px-4">
                                <div className="grid grid-cols-2 gap-3">
                                    {templates.length === 0 ? (
                                        <div className="col-span-2 py-10 text-center border-2 border-dashed border-white/10 rounded-2xl">
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Aucun modèle importé</p>
                                        </div>
                                    ) : templates.map(tpl => (
                                        <div 
                                            key={tpl.id} 
                                            onClick={() => setSelectedTemplate(tpl)}
                                            className={cn(
                                                "relative aspect-[1.4/1] rounded-xl overflow-hidden border-2 cursor-pointer group transition-all",
                                                selectedTemplate?.id === tpl.id ? "border-primary scale-[0.98]" : "border-white/5"
                                            )}
                                        >
                                            <img src={tpl.imageUrl} className="w-full h-full object-cover" alt="Template" />
                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-8 w-8 text-red-500 hover:bg-red-500/20"
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(tpl.id); }}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                            {selectedTemplate?.id === tpl.id && (
                                                <div className="absolute top-2 right-2 h-6 w-6 bg-primary rounded-full flex items-center justify-center shadow-lg">
                                                    <CheckCircle2 className="h-4 w-4 text-[#0B1220]" />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </div>

                {/* Main Action Area */}
                <div className="lg:col-span-8 space-y-10">
                    {!selectedTemplate ? (
                        <div className="h-full min-h-[600px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[48px] border-4 border-dashed border-white/5 opacity-40">
                            <Sparkles className="h-20 w-20 text-slate-700 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500 text-center px-10">
                                SÉLECTIONNEZ UN JOUEUR, UN TITRE ET UN MODÈLE POUR GÉNÉRER LE DIPLÔME
                            </p>
                        </div>
                    ) : (
                        <div className="animate-in slide-in-from-right-6 duration-700">
                             <div className="flex items-center justify-between mb-8 p-6 bg-[#111C2E] rounded-[32px] border border-white/5 shadow-xl">
                                <div className="flex items-center gap-6">
                                    <div className="h-16 w-16 rounded-[24px] bg-primary flex items-center justify-center text-[#0B1220] font-black text-2xl italic">
                                        <Award className="h-8 w-8" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">STUDIO D'ÉDITION</h2>
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Personnalisation du rendu final</p>
                                    </div>
                                </div>
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" className="h-12 rounded-xl bg-white/5 border-white/5 text-white font-black uppercase text-[10px] tracking-widest gap-2">
                                            <Settings2 className="h-4 w-4" /> AJUSTER LES ZONES DE TEXTE
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-2xl bg-[#111C2E] text-white border-none rounded-[40px]">
                                        <DialogHeader><DialogTitle className="text-white">CONFIGURATION DU MODÈLE</DialogTitle></DialogHeader>
                                        <div className="p-6 space-y-6">
                                            <p className="text-xs text-slate-400">Réglez la position (en %) et la taille des éléments sur votre image.</p>
                                            <ScrollArea className="h-[400px] pr-4">
                                                {Object.entries(selectedTemplate.settings || {}).map(([key, setting]: [string, any]) => (
                                                    <div key={key} className="p-4 bg-white/5 rounded-2xl mb-4 space-y-4">
                                                        <h4 className="text-[10px] font-black uppercase text-primary tracking-widest">{key}</h4>
                                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                                            <div><label className="text-[8px] uppercase font-bold text-slate-500">Pos X (%)</label><Input type="number" value={setting.x} onChange={(e) => {
                                                                const newSettings = {...selectedTemplate.settings, [key]: {...setting, x: parseInt(e.target.value)}};
                                                                updateDoc(doc(db, "diplomaTemplates", selectedTemplate.id), { settings: newSettings });
                                                            }} className="h-8 bg-black/20" /></div>
                                                            <div><label className="text-[8px] uppercase font-bold text-slate-500">Pos Y (%)</label><Input type="number" value={setting.y} onChange={(e) => {
                                                                const newSettings = {...selectedTemplate.settings, [key]: {...setting, y: parseInt(e.target.value)}};
                                                                updateDoc(doc(db, "diplomaTemplates", selectedTemplate.id), { settings: newSettings });
                                                            }} className="h-8 bg-black/20" /></div>
                                                            <div><label className="text-[8px] uppercase font-bold text-slate-500">Taille</label><Input type="number" value={setting.fontSize} onChange={(e) => {
                                                                const newSettings = {...selectedTemplate.settings, [key]: {...setting, fontSize: parseInt(e.target.value)}};
                                                                updateDoc(doc(db, "diplomaTemplates", selectedTemplate.id), { settings: newSettings });
                                                            }} className="h-8 bg-black/20" /></div>
                                                            <div><label className="text-[8px] uppercase font-bold text-slate-500">Couleur</label><Input type="color" value={setting.color} onChange={(e) => {
                                                                const newSettings = {...selectedTemplate.settings, [key]: {...setting, color: e.target.value}};
                                                                updateDoc(doc(db, "diplomaTemplates", selectedTemplate.id), { settings: newSettings });
                                                            }} className="h-8 w-full p-0 border-none rounded bg-transparent" /></div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </ScrollArea>
                                        </div>
                                    </DialogContent>
                                </Dialog>
                            </div>

                            <DiplomaPreview 
                                player={selectedPlayer}
                                type={selectedType}
                                template={selectedTemplate}
                                stats={playerStats}
                                club={clubInfo}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
