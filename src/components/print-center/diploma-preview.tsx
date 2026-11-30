
"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Printer, Loader2, Sparkles, FileDown, Trophy, Star, Award, ShieldAlert } from "lucide-react";
import html2canvas from "html2canvas";
import jspdf from "jspdf";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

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
            const canvas = await html2canvas(printRef.current, {
                scale: 4, // Ultra-haute qualité
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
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
            pdf.save(`diplome_${type.id}_${player.name.replace(/ /g, "_")}.pdf`);
            
            toast({ title: "Diplôme prêt !", description: "Le fichier PDF a été généré." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Échec de la génération" });
        } finally {
            setGenerating(false);
        }
    };

    const handlePrint = () => {
        const content = printRef.current?.innerHTML;
        const win = window.open('', '_blank');
        if (win) {
            win.document.write(`
                <html>
                    <head>
                        <title>Impression Diplôme</title>
                        <style>
                            @page { size: landscape; margin: 0; }
                            body { margin: 0; display: flex; align-items: center; justify-content: center; background: white; }
                            .print-container { width: 100vw; height: 100vh; position: relative; }
                            img { width: 100%; height: 100%; object-fit: contain; }
                            .text-overlay { position: absolute; font-family: sans-serif; white-space: nowrap; }
                        </style>
                    </head>
                    <body>
                        <div class="print-container">${printRef.current?.innerHTML}</div>
                        <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
                    </body>
                </html>
            `);
        }
    };

    const season = club?.currentSeason || "2024-2025";
    const dateStr = format(new Date(), 'dd MMMM yyyy', { locale: fr });
    
    // Valeur de stat selon le type
    let statValue = "";
    if (type.id === 'top_scorer') statValue = `${stats.goals} BUTS`;
    if (type.id === 'best_passer') statValue = `${stats.assists} PASSES DÉCISIVES`;
    if (type.id === 'disciplined') statValue = `COMPORTEMENT EXEMPLAIRE`;

    return (
        <div className="space-y-8">
            <div className="flex justify-end gap-4">
                <Button 
                    variant="outline" 
                    onClick={handlePrint}
                    className="h-14 rounded-2xl bg-[#111C2E] border-white/5 text-white font-black uppercase text-[10px] tracking-widest px-8"
                >
                    <Printer className="mr-3 h-5 w-5 text-slate-500" /> IMPRIMER
                </Button>
                <Button 
                    onClick={handleDownload}
                    disabled={generating}
                    className="h-14 rounded-2xl bg-primary hover:bg-[#A7E635] text-[#0B1220] font-black uppercase text-[10px] tracking-widest px-10 shadow-2xl shadow-primary/20"
                >
                    {generating ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <FileDown className="mr-3 h-5 w-5" />}
                    TÉLÉCHARGER LE PDF
                </Button>
            </div>

            <div className="w-full flex justify-center bg-[#0B1220] p-12 rounded-[48px] overflow-x-auto scrollbar-thin border-4 border-white/5 shadow-inner">
                <div 
                    ref={printRef}
                    id="diploma-canvas"
                    className="bg-white text-black shadow-2xl relative flex shrink-0 overflow-hidden"
                    style={{ width: '842pt', height: '595pt', minWidth: '842pt' }} // Format A4 paysage
                >
                    {/* Background: Image importée ou Design par défaut */}
                    {importedImage ? (
                        <img src={importedImage} className="absolute inset-0 w-full h-full object-fill" alt="Background" />
                    ) : (
                        <div className="absolute inset-0 bg-slate-50 border-[30px] border-double border-primary/20 flex flex-col items-center justify-center">
                            <div className="absolute top-10 left-10 opacity-10"><Trophy className="h-40 w-40" /></div>
                            <div className="absolute bottom-10 right-10 opacity-10"><Award className="h-40 w-40" /></div>
                        </div>
                    )}
                    
                    {/* Contenu textuel universel */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-20 z-10">
                        <header className="mb-12">
                            <div className="h-24 w-24 mx-auto mb-6 bg-white rounded-full p-2 border-4 border-primary shadow-xl overflow-hidden flex items-center justify-center">
                                {club?.logoUrl ? <img src={club.logoUrl} className="h-full w-full object-contain" alt="Club Logo" /> : <span className="text-4xl font-black">{club?.clubName?.charAt(0) || 'C'}</span>}
                            </div>
                            <h1 className="text-xl font-black uppercase tracking-[0.4em] text-slate-800">{club?.clubName || "VOTRE CLUB FC"}</h1>
                        </header>

                        <main className="space-y-10">
                            <div className="space-y-4">
                                <p className="text-2xl font-bold italic text-primary uppercase tracking-widest">Le club décerne officiellement le</p>
                                <h2 className="text-6xl font-black uppercase italic tracking-tighter text-slate-900 drop-shadow-sm">{type.label}</h2>
                            </div>

                            <div className="pt-10">
                                <p className="text-xl font-medium text-slate-500 uppercase tracking-widest mb-4">À l'athlète émérite :</p>
                                <h3 className="text-7xl font-black uppercase tracking-tight text-slate-900 italic">{player.firstName} {player.name}</h3>
                                <div className="flex items-center justify-center gap-6 pt-6">
                                    <span className="px-6 py-2 bg-slate-900 text-white font-black italic rounded-xl">#{player.number || '--'}</span>
                                    <span className="px-6 py-2 border-2 border-slate-200 text-slate-500 font-black uppercase tracking-widest rounded-xl">{player.category}</span>
                                </div>
                            </div>

                            <p className="text-2xl font-black text-primary italic pt-6">
                                SAISON {season} {statValue ? `• ${statValue}` : ''}
                            </p>
                        </main>

                        <footer className="mt-auto w-full flex justify-between items-end">
                            <div className="text-left space-y-1">
                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Délivré le</p>
                                <p className="text-lg font-black uppercase italic">{dateStr}</p>
                            </div>
                            <div className="text-center min-w-[200px]">
                                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 mb-8 italic">Signature de la Direction</p>
                                <div className="w-full border-b-2 border-slate-200"></div>
                            </div>
                        </footer>
                    </div>
                </div>
            </div>
            
            <div className="flex items-center gap-3 p-6 bg-[#111C2E] rounded-3xl border border-white/5 opacity-60">
                <Sparkles className="h-5 w-5 text-primary" />
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    L'image importée sera utilisée comme arrière-plan. Assurez-vous d'utiliser une image de haute qualité (300 DPI) pour un meilleur rendu à l'impression.
                </p>
            </div>
        </div>
    );
}
