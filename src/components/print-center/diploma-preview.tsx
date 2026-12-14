"use client";

import React, { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Printer, Loader2, FileDown, Trophy, Star, Award, ShieldCheck, Sparkles, User } from "lucide-react";
import html2canvas from "html2canvas";
import jspdf from "jspdf";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface DiplomaPreviewProps {
    player: any;
    type: any;
    stats: any;
    club: any;
    importedImage?: string | null;
}

export function DiplomaPreview({ player, type, stats, club, importedImage }: DiplomaPreviewProps) {
    const [generating, setGenerating] = useState(false);
    const printRef = useRef<HTMLDivElement>(null);
    const { toast } = useToast();

    const handleDownload = async () => {
        if (!printRef.current) return;
        setGenerating(true);
        try {
            // Utilisation d'un scale élevé pour la netteté du texte
            const canvas = await html2canvas(printRef.current, {
                scale: 4, 
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
                allowTaint: true
            });

            const imgData = canvas.toDataURL('image/png', 1.0);
            const pdf = new jspdf({
                orientation: 'landscape',
                unit: 'pt',
                format: 'a4'
            });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`diplome_${player.name.replace(/ /g, "_")}.pdf`);
            
            toast({ title: "Diplôme prêt !", description: "Le fichier PDF a été généré en haute résolution." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Échec de la génération" });
        } finally {
            setGenerating(false);
        }
    };

    const handlePrint = () => {
        const win = window.open('', '_blank');
        if (win && printRef.current) {
            win.document.write(`
                <html>
                    <head>
                        <title>Impression Diplôme - ${player.name}</title>
                        <style>
                            @page { size: landscape; margin: 0; }
                            body { margin: 0; display: flex; align-items: center; justify-content: center; background: white; }
                            .print-container { width: 100vw; height: 100vh; position: relative; }
                        </style>
                    </head>
                    <body>
                        <div class="print-container">${printRef.current.innerHTML}</div>
                        <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
                    </body>
                </html>
            `);
        }
    };

    // Calcul de la saison en temps réel
    const currentSeason = useMemo(() => {
        if (club?.currentSeason) return club.currentSeason;
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth(); // 0-11
        // Si on est après Juillet (7), la saison est Année/Année+1
        return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
    }, [club]);

    const dateStr = format(new Date(), 'dd MMMM yyyy', { locale: fr });
    const isFemale = player.gender === 'Féminin';
    
    // Extraire uniquement l'intitulé sans le mot "DIPLÔME" pour le sous-titre
    const awardSubTitle = type.label
        .replace(/^DIPLÔME (DU |DE LA |DES |D')?/i, '')
        .toUpperCase();
    
    let statValue = "";
    if (type.id === 'top_scorer') statValue = `${stats.goals} ${isFemale ? 'BUTS MARQUÉS' : 'BUTS MARQUÉS'}`;
    if (type.id === 'best_passer') statValue = `${stats.assists} ${isFemale ? 'PASSES DÉCISIVES' : 'PASSES DÉCISIVES'}`;

    return (
        <div className="space-y-6 md:space-y-8">
            <div className="flex flex-col sm:flex-row justify-end gap-3 print:hidden">
                <Button 
                    variant="outline" 
                    onClick={handlePrint}
                    className="h-11 md:h-14 rounded-xl md:rounded-2xl bg-secondary border-border text-foreground font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6"
                >
                    <Printer className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5 text-muted-foreground" /> IMPRIMER
                </Button>
                <Button 
                    onClick={handleDownload}
                    disabled={generating}
                    className="h-11 md:h-14 rounded-xl md:rounded-2xl bg-primary hover:bg-[#A7E635] text-primary-foreground font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 shadow-2xl"
                >
                    {generating ? <Loader2 className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5 animate-spin" /> : <FileDown className="mr-2 md:mr-3 h-4 w-4 md:h-5 md:w-5" />}
                    TÉLÉCHARGER PDF
                </Button>
            </div>

            <div className="w-full flex justify-center bg-muted/30 p-4 md:p-12 rounded-3xl md:rounded-[48px] overflow-x-auto scrollbar-thin border-2 md:border-4 border-border shadow-inner">
                <div 
                    ref={printRef}
                    id="diploma-canvas"
                    className="bg-white text-black shadow-2xl relative flex shrink-0 overflow-hidden"
                    style={{ width: '842pt', height: '595pt', minWidth: '842pt' }} 
                >
                    {/* Fond personnalisé ou Design par défaut */}
                    {importedImage ? (
                        <img src={importedImage} className="absolute inset-0 w-full h-full object-fill" alt="Background" />
                    ) : (
                        <div className="absolute inset-0 bg-[#FDFBF7] border-[40px] border-double border-[#D4AF37] flex flex-col items-center justify-center">
                            {/* Texture de fond subtile */}
                            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#D4AF37 1px, transparent 0)', backgroundSize: '20px 20px' }}></div>
                            
                            {/* Ornements : Trophée au milieu en haut */}
                            <div className="absolute top-4 left-1/2 -translate-x-1/2 p-4 opacity-15">
                                <Trophy className="h-40 w-40 text-[#D4AF37]" />
                            </div>
                            
                            {/* Badge de fond en bas à droite */}
                            <div className="absolute bottom-4 right-4 p-8 opacity-20"><Award className="h-40 w-40 text-[#D4AF37]" /></div>
                        </div>
                    )}
                    
                    {/* Contenu du Diplôme */}
                    <div className="absolute inset-0 flex flex-col items-center p-20 z-10">
                        {/* Header avec Logo Club Agrandi et Logo Admin à droite */}
                        <header className="w-full flex justify-between items-center mb-6">
                            <div className="flex items-center gap-6">
                                <div className="h-32 w-32 bg-white rounded-[32px] p-2.5 border-4 border-[#D4AF37] shadow-xl overflow-hidden flex items-center justify-center rotate-3">
                                    {club?.logoUrl ? <img src={club.logoUrl} className="h-full w-full object-contain" alt="Club Logo" /> : <span className="text-4xl font-black text-[#0B1220]">{club?.clubName?.charAt(0) || 'C'}</span>}
                                </div>
                                <div className="text-left">
                                    <h1 className="text-xl font-black uppercase tracking-[0.2em] text-[#0B1220] leading-none mb-1">{club?.clubName || "VOTRE CLUB FC"}</h1>
                                    <p className="text-[9px] font-bold text-[#D4AF37] uppercase tracking-[0.4em]">Académie de Football d'Excellence</p>
                                </div>
                            </div>
                            
                            {/* Deuxième logo (Admin) en haut à droite */}
                            <div className="flex items-center gap-6">
                                <div className="text-right">
                                    <div className="bg-[#0B1220] text-white px-6 py-2 rounded-xl font-black italic tracking-tighter shadow-lg mb-2">
                                        SAISON {currentSeason}
                                    </div>
                                    <p className="text-[7px] font-black uppercase text-slate-400 tracking-widest">Certification Élite</p>
                                </div>
                                <div className="h-28 w-28 bg-white rounded-2xl p-2 border-4 border-[#D4AF37] shadow-xl overflow-hidden flex items-center justify-center -rotate-3">
                                    {club?.adminPhotoUrl ? (
                                        <img src={club.adminPhotoUrl} className="h-full w-full object-cover" alt="Admin Photo" />
                                    ) : (
                                        <div className="h-full w-full bg-slate-100 flex items-center justify-center text-slate-300">
                                            <ShieldCheck className="h-10 w-10" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </header>

                        {/* Titre Principal */}
                        <main className="flex-grow flex flex-col items-center text-center w-full">
                            <div className="flex flex-col items-center mb-6">
                                <h2 className="text-8xl font-black uppercase tracking-[0.1em] text-[#0B1220] leading-[1.1]">
                                    DIPLÔME
                                </h2>
                                
                                <div className="h-1.5 w-64 bg-[#D4AF37] rounded-full mt-12 mb-6"></div>
                                
                                <p className="text-4xl font-black uppercase italic tracking-tighter text-[#D4AF37]">
                                    {awardSubTitle}
                                </p>
                            </div>

                            {/* Section Joueur avec Photo */}
                            <div className="flex items-center justify-center gap-16 py-8 w-full max-w-4xl bg-white/50 backdrop-blur-sm rounded-[60px] border-2 border-[#D4AF37]/20 shadow-inner">
                                <div className="relative">
                                    <div className="h-48 w-48 border-8 border-white rounded-[40px] overflow-hidden bg-slate-100 shadow-2xl rotate-[-3deg]">
                                        {player.photoUrl ? (
                                            <img src={player.photoUrl} className="h-full w-full object-cover" alt={player.name} />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-slate-200 text-slate-400">
                                                <User className="h-24 w-24" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="absolute -bottom-4 -right-4 bg-[#0B1220] text-white h-16 w-16 rounded-2xl flex items-center justify-center font-black text-2xl italic border-4 border-[#D4AF37] shadow-xl rotate-[10deg]">
                                        #{player.number || '--'}
                                    </div>
                                </div>

                                <div className="text-left space-y-4">
                                    <div className="space-y-1">
                                        <p className="text-sm font-black italic text-slate-500 uppercase tracking-[0.2em] mb-1">
                                            {isFemale ? 'Le club félicite Madame' : 'Le club félicite Monsieur'}
                                        </p>
                                        <p className="text-xl font-medium text-[#D4AF37] uppercase tracking-widest">Décerné à l'athlète :</p>
                                        <h3 className="text-6xl font-black uppercase tracking-tight text-[#0B1220] italic leading-tight">{player.firstName} {player.name}</h3>
                                    </div>
                                    
                                    <div className="flex items-center gap-6">
                                        <span className="px-8 py-3 bg-[#0B1220] text-white font-black uppercase tracking-[0.2em] rounded-2xl text-xs shadow-xl">
                                            CATÉGORIE {player.category}
                                        </span>
                                        {statValue && (
                                            <div className="flex items-center gap-3 text-[#D4AF37]">
                                                <Sparkles className="h-6 w-6" />
                                                <span className="text-2xl font-black uppercase italic tracking-tighter">{statValue}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <p className="mt-8 text-lg font-bold text-slate-400 max-w-3xl leading-relaxed italic">
                                « En reconnaissance de son talent exceptionnel, de sa détermination sans faille et de son esprit sportif exemplaire ayant contribué au rayonnement du club. »
                            </p>
                        </main>

                        {/* Footer avec Signatures et Certification */}
                        <footer className="mt-auto w-full flex justify-between items-end border-t-2 border-slate-100 pt-6">
                            <div className="text-left space-y-4">
                                <div className="flex items-center gap-2 text-[#D4AF37]">
                                    <ShieldCheck className="h-6 w-6" />
                                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">Certification Team Assistant Pro</span>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none">Date de délivrance</p>
                                    <p className="text-xl font-black uppercase italic text-[#0B1220]">{dateStr}</p>
                                </div>
                            </div>

                            <div className="text-center min-w-[280px] space-y-6">
                                <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400 italic mb-8">Cachet & Signature de la Direction</p>
                                <div className="w-full border-b-4 border-[#D4AF37] opacity-30"></div>
                            </div>
                        </footer>
                    </div>
                </div>
            </div>
        </div>
    );
}
