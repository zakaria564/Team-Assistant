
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
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Ouverture du Centre des Diplômes...</p>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-700 pb-10 md:pb-20">
            {/* Header Elite */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
                <div className="space-y-2 min-w-0">
                    <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter italic text-foreground leading-none flex items-center gap-3 md:gap-4 truncate">
                        <Award className="h-8 w-8 md:h-10 md:w-10 text-primary shrink-0" /> AWARDS
                    </h1>
                    <div className="text-muted-foreground font-bold text-[8px] md:text-sm flex items-center gap-2 md:gap-3">
                        <div className="h-1.5 w-1.5 md:h-2 md:w-2 rounded-full bg-primary shrink-0" />
                        <span className="truncate">Génération automatique de récompenses adaptées.</span>
                    </div>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleImageImport} 
                    />
                    <Button 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-primary-foreground rounded-xl md:rounded-2xl h-11 md:h-14 px-4 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl"
                    >
                        <Upload className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5" /> IMPORTER IMAGE
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10">
                {/* Configuration Panel */}
                <div className="lg:col-span-4 space-y-6 md:space-y-8">
                    {/* Étape 1 : Joueur */}
                    <Card className="bg-card border-border shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
                        <CardHeader className="p-6 md:p-8 pb-0">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-7 w-7 md:h-8 md:w-8 rounded-lg md:rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-black italic text-xs">01</span>
                                <CardTitle className="text-base md:text-lg font-black uppercase italic text-foreground truncate">SÉLECTION JOUEUR</CardTitle>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input 
                                    placeholder="Rechercher athlète..." 
                                    className="pl-9 h-10 md:h-12 bg-background border-border rounded-xl md:rounded-2xl text-[10px] md:text-xs font-bold text-foreground"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="p-2 md:p-4">
                            <ScrollArea className="h-[200px] md:h-[250px] px-2 md:px-4">
                                <div className="space-y-1.5 md:space-y-2">
                                    {filteredPlayers.map(p => (
                                        <div 
                                            key={p.id} 
                                            onClick={() => setSelectedPlayer(p)}
                                            className={cn(
                                                "p-2 md:p-3 rounded-xl md:rounded-2xl cursor-pointer transition-all flex items-center justify-between",
                                                selectedPlayer?.id === p.id ? "bg-primary text-primary-foreground" : "bg-muted/50 hover:bg-muted text-muted-foreground"
                                            )}
                                        >
                                            <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                                <div className="h-7 w-7 md:h-8 md:w-8 rounded-lg bg-foreground/10 flex items-center justify-center font-black text-[10px] shrink-0">#{p.number || '--'}</div>
                                                <div className="flex flex-col min-w-0">
                                                    <span className="font-black uppercase tracking-tighter text-[10px] md:text-xs truncate">{p.firstName} {p.name}</span>
                                                    <span className="text-[7px] md:text-[8px] font-bold opacity-60 uppercase">{p.gender || '---'}</span>
                                                </div>
                                            </div>
                                            {selectedPlayer?.id === p.id && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 ml-2" />}
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    {/* Étape 2 : Type de Diplôme */}
                    <Card className={cn(
                        "bg-card border-border shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden transition-all duration-500",
                        !selectedPlayer && "opacity-40 grayscale pointer-events-none"
                    )}>
                        <CardHeader className="p-6 md:p-8 pb-0">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-7 w-7 md:h-8 md:w-8 rounded-lg md:rounded-xl bg-accent flex items-center justify-center text-accent-foreground font-black italic text-xs">02</span>
                                <CardTitle className="text-base md:text-lg font-black uppercase italic text-foreground truncate">TYPE DE DIPLÔME</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4 md:p-6 grid grid-cols-1 gap-2 md:gap-3">
                            {selectedPlayer && !selectedPlayer.gender && (
                                <Alert variant="destructive" className="mb-2 md:mb-4 rounded-xl md:rounded-2xl bg-red-500/10 border-red-500/20 p-3">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    <AlertTitle className="text-[8px] md:text-[10px] font-black uppercase">Genre manquant</AlertTitle>
                                    <AlertDescription className="text-[7px] md:text-[9px] font-bold">Requis pour l'intitulé.</AlertDescription>
                                </Alert>
                            )}
                            {DIPLOMA_TYPES.map(type => (
                                <div 
                                    key={type.id} 
                                    onClick={() => setSelectedType(type)}
                                    className={cn(
                                        "p-3 md:p-4 rounded-xl md:rounded-2xl cursor-pointer transition-all border flex items-center gap-3 md:gap-4",
                                        selectedType?.id === type.id 
                                            ? "bg-primary text-primary-foreground border-primary shadow-xl" 
                                            : "bg-background border-border hover:bg-muted"
                                    )}
                                >
                                    <type.icon className={cn("h-4 w-4 md:h-5 md:w-5 shrink-0", selectedType?.id === type.id ? "text-inherit" : type.color)} />
                                    <span className={cn(
                                        "text-[8px] md:text-[10px] font-black uppercase tracking-widest leading-tight truncate",
                                        selectedType?.id === type.id ? "text-inherit" : "text-muted-foreground"
                                    )}>
                                        {selectedPlayer?.gender === 'Féminin' ? type.femaleLabel : type.label}
                                    </span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    {/* Zone de l'image importée */}
                    {importedImage && (
                        <Card className="bg-card border-border shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
                            <CardHeader className="p-6 md:p-8 pb-0">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <ImageIcon className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                                        <CardTitle className="text-base md:text-lg font-black uppercase italic text-foreground">IMAGE</CardTitle>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => setImportedImage(null)} className="h-7 w-7 text-red-500 hover:bg-red-500/10">
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-4 md:p-6">
                                <div className="aspect-video rounded-xl md:rounded-2xl overflow-hidden border-2 border-primary/30">
                                    <img src={importedImage} className="w-full h-full object-cover" alt="Imported" />
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* Main Action Area */}
                <div className="lg:col-span-8 space-y-6 md:space-y-10">
                    {!selectedPlayer || !selectedType ? (
                        <div className="h-full min-h-[300px] md:min-h-[600px] flex flex-col items-center justify-center bg-card rounded-3xl md:rounded-[48px] border-4 border-dashed border-border opacity-40 p-10 text-center">
                            <Sparkles className="h-12 w-12 md:h-20 md:w-20 text-muted-foreground mb-4 md:mb-6" />
                            <p className="text-base md:text-xl font-black uppercase italic tracking-tighter text-muted-foreground px-4">
                                CONFIGURATION REQUISE POUR L'APERÇU
                            </p>
                        </div>
                    ) : (
                        <div className="animate-in slide-in-from-right-6 duration-700 space-y-6 md:space-y-10">
                             <div className="flex items-center justify-between p-4 md:p-6 bg-card rounded-2xl md:rounded-[32px] border border-border shadow-xl">
                                <div className="flex items-center gap-4 md:gap-6 min-w-0">
                                    <div className="h-12 w-12 md:h-16 md:w-16 rounded-xl md:rounded-[24px] bg-primary flex items-center justify-center text-primary-foreground font-black text-xl shrink-0">
                                        <Award className="h-6 w-6 md:h-8 md:w-8" />
                                    </div>
                                    <div className="min-w-0">
                                        <h2 className="text-lg md:text-2xl font-black uppercase italic tracking-tighter text-foreground truncate">APERÇU FINAL</h2>
                                        <p className="text-[7px] text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5 truncate">Intitulé : {awardTitle}</p>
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
