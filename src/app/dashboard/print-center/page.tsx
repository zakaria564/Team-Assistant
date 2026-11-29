
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    Printer, 
    Search, 
    Trophy, 
    FileText, 
    Download, 
    Loader2, 
    User, 
    Users, 
    ArrowLeft, 
    CheckCircle2, 
    ChevronRight,
    Award,
    ShieldCheck,
    Calendar,
    Star,
    Sparkles,
    Eye,
    Layout
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc, getDoc, getDocs } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { DocumentPreview } from "@/components/print-center/document-preview";

// Types de documents
const DOCUMENT_CATEGORIES = [
    { id: 'admin', label: 'Administration', icon: FileText },
    { id: 'awards', label: 'Diplômes & Récompenses', icon: Trophy },
    { id: 'sports', label: 'Suivi Sportif', icon: Award },
    { id: 'collective', label: 'Documents Collectifs', icon: Users },
];

const DOCUMENTS_LIBRARY = [
    // Administration
    { id: 'id_sheet', category: 'admin', title: 'Fiche Individuelle', description: 'Dossier complet de l\'athlète.' },
    { id: 'membership', category: 'admin', title: 'Attestation d\'Appartenance', description: 'Certificat officiel d\'inscription.' },
    { id: 'license', category: 'admin', title: 'Licence Club', description: 'Document d\'identification interne.' },
    
    // Awards
    { id: 'top_scorer', category: 'awards', title: 'Diplôme Meilleur Buteur', description: 'Récompense pour l\'efficacité devant le but.' },
    { id: 'mvp', category: 'awards', title: 'Diplôme MVP', description: 'Meilleur joueur de la saison / tournoi.' },
    { id: 'best_passer', category: 'awards', title: 'Diplôme Meilleur Passeur', description: 'Récompense pour la vision de jeu.' },
    { id: 'fair_play', category: 'awards', title: 'Diplôme Fair-Play', description: 'Récompense pour l\'esprit sportif.' },
    { id: 'participation', category: 'awards', title: 'Certificat de Participation', description: 'Participation à un stage ou tournoi.' },
    { id: 'leadership', category: 'awards', title: 'Diplôme du Leadership', description: 'Pour le capitaine ou leader exemplaire.' },
    
    // Sports
    { id: 'performance', category: 'sports', title: 'Fiche de Performance', description: 'Bilan des buts et passes décisives.' },
    { id: 'evaluation', category: 'sports', title: 'Évaluation Technique', description: 'Bilan des compétences acquises.' },
];

export default function PrintCenterPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    
    // States
    const [players, setPlayers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
    const [selectedDoc, setSelectedDoc] = useState<any>(null);
    const [clubInfo, setClubInfo] = useState<any>(null);
    const [playerStats, setPlayerStats] = useState({ goals: 0, assists: 0, matches: 0 });
    const [activeCategory, setActiveCategory] = useState("admin");

    // Fetch Initial Data
    useEffect(() => {
        if (!user) return;
        
        // Club Info
        const unsubClub = onSnapshot(doc(db, "clubs", user.uid), (snap) => {
            if (snap.exists()) setClubInfo(snap.data());
        });

        // Players
        const qPlayers = query(collection(db, "players"), where("userId", "==", user.uid));
        const unsubPlayers = onSnapshot(qPlayers, (snap) => {
            setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.name.localeCompare(b.name)));
            setLoading(false);
        });

        return () => { unsubClub(); unsubPlayers(); };
    }, [user]);

    // Calculate Stats when player is selected
    useEffect(() => {
        if (!selectedPlayer || !user) return;

        const fetchStats = async () => {
            const q = query(collection(db, "events"), where("userId", "==", user.uid), where("status", "==", "Terminé"));
            const snap = await getDocs(q);
            
            let goals = 0;
            let assists = 0;
            let matches = 0;

            snap.docs.forEach(d => {
                const data = d.data();
                if (data.category === selectedPlayer.category) {
                    matches++;
                    (data.scorers || []).forEach((s: any) => {
                        if (s.playerId === selectedPlayer.id) goals++;
                    });
                    (data.assisters || []).forEach((a: any) => {
                        if (a.playerId === selectedPlayer.id) assists++;
                    });
                }
            });

            setPlayerStats({ goals, assists, matches });
        };

        fetchStats();
    }, [selectedPlayer, user]);

    const filteredPlayers = useMemo(() => {
        return players.filter(p => 
            p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            p.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.number?.toString() === searchTerm
        );
    }, [players, searchTerm]);

    const filteredDocs = useMemo(() => {
        return DOCUMENTS_LIBRARY.filter(d => d.category === activeCategory);
    }, [activeCategory]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Initialisation du Centre d'Impression...</p>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div className="space-y-2">
                    <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none flex items-center gap-4">
                        <Printer className="h-10 w-10 text-primary" /> CENTRE D'IMPRESSION
                    </h1>
                    <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <span>Automatisation et génération de documents officiels.</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Panel Gauche: Sélection */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Étape 1: Joueur */}
                    <Card className="bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden">
                        <CardHeader className="p-8 pb-0">
                            <div className="flex items-center gap-3 mb-2">
                                <span className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center text-[#0B1220] font-black italic">01</span>
                                <CardTitle className="text-lg font-black uppercase italic text-white">SÉLECTION JOUEUR</CardTitle>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                <Input 
                                    placeholder="Nom, Prénom ou N°..." 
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
                                                "p-3 rounded-2xl cursor-pointer transition-all flex items-center justify-between group",
                                                selectedPlayer?.id === p.id ? "bg-primary text-[#0B1220]" : "bg-white/5 hover:bg-white/10 text-slate-400"
                                            )}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="h-8 w-8 rounded-lg bg-black/20 flex items-center justify-center font-black text-xs">
                                                    {p.number || '--'}
                                                </div>
                                                <span className="font-black uppercase tracking-tighter text-xs truncate max-w-[150px]">
                                                    {p.firstName} {p.name}
                                                </span>
                                            </div>
                                            {selectedPlayer?.id === p.id && <CheckCircle2 className="h-4 w-4" />}
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    {/* Étape 2: Document */}
                    <Card className={cn(
                        "bg-[#111C2E] border-none shadow-2xl rounded-[40px] overflow-hidden transition-all duration-500",
                        !selectedPlayer && "opacity-40 grayscale pointer-events-none"
                    )}>
                        <CardHeader className="p-8 pb-0">
                            <div className="flex items-center gap-3 mb-6">
                                <span className="h-8 w-8 rounded-xl bg-accent flex items-center justify-center text-[#0B1220] font-black italic">02</span>
                                <CardTitle className="text-lg font-black uppercase italic text-white">CHOIX DU DOCUMENT</CardTitle>
                            </div>
                            <Tabs value={activeCategory} onValueChange={setActiveCategory} className="w-full">
                                <TabsList className="bg-[#0B1220] border-white/5 p-1 rounded-2xl grid grid-cols-4 h-12">
                                    {DOCUMENT_CATEGORIES.map(cat => (
                                        <TabsTrigger 
                                            key={cat.id} 
                                            value={cat.id}
                                            className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-[#0B1220] p-0"
                                            title={cat.label}
                                        >
                                            <cat.icon className="h-4 w-4" />
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                            </Tabs>
                        </CardHeader>
                        <CardContent className="p-4 pt-6">
                            <ScrollArea className="h-[300px] px-4">
                                <div className="space-y-3">
                                    {filteredDocs.map(d => (
                                        <div 
                                            key={d.id} 
                                            onClick={() => setSelectedDoc(d)}
                                            className={cn(
                                                "p-4 rounded-2xl cursor-pointer transition-all border-2",
                                                selectedDoc?.id === d.id 
                                                    ? "bg-white border-primary shadow-lg" 
                                                    : "bg-white/5 border-transparent hover:border-white/10"
                                            )}
                                        >
                                            <div className="flex items-start gap-4">
                                                <div className={cn(
                                                    "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                                                    selectedDoc?.id === d.id ? "bg-primary/10 text-primary" : "bg-white/5 text-slate-500"
                                                )}>
                                                    <Layout className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className={cn(
                                                        "text-xs font-black uppercase tracking-tight",
                                                        selectedDoc?.id === d.id ? "text-[#0B1220]" : "text-white"
                                                    )}>{d.title}</p>
                                                    <p className="text-[9px] font-medium text-slate-500 uppercase mt-1 leading-tight">{d.description}</p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </div>

                {/* Panel Droite: Aperçu & Action */}
                <div className="lg:col-span-8 space-y-10">
                    {!selectedDoc ? (
                        <div className="h-full min-h-[600px] flex flex-col items-center justify-center bg-[#111C2E] rounded-[48px] border-4 border-dashed border-white/5 opacity-40">
                            <Sparkles className="h-20 w-20 text-slate-700 mb-6" />
                            <p className="text-xl font-black uppercase italic tracking-tighter text-slate-500">En attente de sélection</p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600 mt-2">Choisissez un joueur et un document pour générer l'aperçu</p>
                        </div>
                    ) : (
                        <div className="animate-in slide-in-from-right-6 duration-700">
                             <div className="flex items-center justify-between mb-8 p-6 bg-[#111C2E] rounded-[32px] border border-white/5 shadow-xl">
                                <div className="flex items-center gap-6">
                                    <div className="h-16 w-16 rounded-[24px] bg-primary flex items-center justify-center text-[#0B1220] font-black text-2xl italic">
                                        <Eye className="h-8 w-8" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">APERÇU RÉEL</h2>
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Génération automatique des données terminées</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <Badge className="bg-[#B8F34A]/10 text-primary border-none font-black text-[10px] uppercase py-1.5 px-4">TEMPLATE: ROYAL FOOTBALL</Badge>
                                </div>
                            </div>

                            {/* Moteur de Prévisualisation */}
                            <DocumentPreview 
                                player={selectedPlayer}
                                docType={selectedDoc}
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
