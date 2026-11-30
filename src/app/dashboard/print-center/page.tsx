"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
    Trophy, 
    Search, 
    Upload, 
    Loader2, 
    CheckCircle2, 
    Star,
    Sparkles,
    Trash2,
    Award,
    ShieldAlert,
    Image as ImageIcon,
    X,
    Plus,
    AlertTriangle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, getDoc, getDocs } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { cn } from "@/lib/utils";
import { DiplomaPreview } from "@/components/print-center/diploma-preview";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const DIPLOMA_TYPES = [
    { id: 'best_player', label: 'DIPLÔME DU MEILLEUR JOUEUR', femaleLabel: 'DIPLÔME DE LA MEILLEURE JOUEUSE', icon: Trophy, color: 'text-yellow-500' },
    { id: 'top_scorer', label: 'DIPLÔME DU MEILLEUR BUTEUR', femaleLabel: 'DIPLÔME DE LA MEILLEURE BUTEUSE', icon: Star, color: 'text-primary' },
    { id: 'best_passer', label: 'DIPLÔME DU MEILLEUR PASSEUR', femaleLabel: 'DIPLÔME DE LA MEILLEURE PASSEUSE', icon: Award, color: 'text-blue-500' },
    { id: 'disciplined', label: 'JOUEUR LE PLUS DISCIPLINAIRE', femaleLabel: 'JOUEUSE LA PLUS DISCIPLINAIRE', icon: ShieldAlert, color: 'text-emerald-500' },
];

export default function AwardsCenterPage() {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    
    // Data States
    const [players, setPlayers] = useState<any[]>([]);
    const [clubInfo, setClubInfo] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Selection States
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
    const [selectedType, setSelectedType] = useState<any>(null);
    const [importedImage, setImportedImage] = useState<string | null>(null);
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
            setLoading(false);
        });

        return () => { unsubClub(); unsubPlayers(); };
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

    const handleImageImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            setImportedImage(event.target?.result as string);
            toast({ title: "Image importée", description: "L'image est prête à être utilisée sur le diplôme." });
        };
        reader.readAsDataURL(file);
    };

    const filteredPlayers = useMemo(() => {
        return players.filter(p => 
            `${p.firstName} ${p.name}`.toLowerCase().includes(searchTerm.toLowerCase()) || 
            p.number?.toString() === searchTerm
        );
    }, [players, searchTerm]);

    const awardTitle = useMemo(() => {
        if (!selectedType || !selectedPlayer) return "";
        return selectedPlayer.gender === 'Féminin' ? selectedType.femaleLabel : selectedType.label;
    }, [selectedType, selectedPlayer]);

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
                        <Award className="h-10 w-10 text-primary" /> AWARDS & DIPLOMAS
                    </h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Génération automatique de récompenses adaptées au genre.</span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleImageImport} 
                    />
                    <Button 
                        onClick={() => fileInputRef.current?.click()}
                        className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl"
                    >
                        <Upload className="mr-3 h-5 w-5" /> IMPORTER UNE IMAGE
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
                            <ScrollArea className="h-[250px] px-4">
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
                                                <div className="flex flex-col">
                                                    <span className="font-black uppercase tracking-tighter text-xs truncate">{p.firstName} {p.name}</span>
                                                    <span className="text-[8px] font-bold opacity-60 uppercase">{p.gender || 'Genre non défini'}</span>
                                                </div>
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
                            {selectedPlayer && !selectedPlayer.gender && (
                                <Alert variant="destructive" className="mb-4 rounded-2xl bg-red-500/10 border-red-500/20">
                                    <AlertTriangle className="h-4 w-4" />
                                    <AlertTitle className="text-[10px] font-black uppercase">Genre manquant</AlertTitle>
                                    <AlertDescription className="text-[9px] font-bold">Le genre est requis pour adapter l'intitulé du diplôme.</AlertDescription>
                                </Alert>
                            )}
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
                                    )}>
                                        {selectedPlayer?.gender === 'Féminin' ? type.femaleLabel : type.label}
                                    </span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    {/* Zone de l'image importée */}
                    {importedImage && (
                        <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden">
                            <CardHeader className="p-8 pb-0">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <ImageIcon className="h-5 w-5 text-primary" />
                                        <CardTitle className="text-lg font-black uppercase italic text-white">IMAGE IMPORTÉE</CardTitle>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => setImportedImage(null)} className="h-8 w-8 text-red-500 hover:bg-red-500/10">
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="aspect-[1.4/1] rounded-2xl overflow-hidden border-2 border-primary/30">
                                    <img src={importedImage} className="w-full h-full object-cover" alt="Imported" />
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* Main Action Area */}
                <div className="lg:col-span-8 space-y-10">
                    {!selectedPlayer || !selectedType ? (
                        <div className="h-full min-h-[600px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[48px] border-4 border-dashed border-white/5 opacity-40">
                            <Sparkles className="h-20 w-20 text-slate-700 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500 text-center px-10">
                                SÉLECTIONNEZ UN JOUEUR ET UN TYPE DE DIPLÔME POUR GÉNÉRER L'APERÇU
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
                                        <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">APERÇU FINAL</h2>
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Intitulé : {awardTitle}</p>
                                    </div>
                                </div>
                            </div>

                            <DiplomaPreview 
                                player={selectedPlayer}
                                type={{ ...selectedType, label: awardTitle }}
                                stats={playerStats}
                                club={clubInfo}
                                importedImage={importedImage}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}