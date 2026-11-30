
"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Download, Printer, Loader2, Sparkles, Eye, FileDown } from "lucide-react";
import html2canvas from "html2canvas";
import jspdf from "jspdf";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface DiplomaPreviewProps {
    player: any;
    type: any;
    template: any;
    stats: any;
    club: any;
}

export function DiplomaPreview({ player, type, template, stats, club }: DiplomaPreviewProps) {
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
                backgroundColor: null,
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

    const getFieldStyle = (key: string) => {
        const s = template.settings?.[key] || { x: 50, y: 50, fontSize: 20, color: '#000000', bold: false };
        return {
            position: 'absolute' as const,
            left: `${s.x}%`,
            top: `${s.y}%`,
            transform: 'translate(-50%, -50%)',
            fontSize: `${s.fontSize}pt`,
            color: s.color,
            fontWeight: s.bold ? '900' : 'normal',
            textTransform: 'uppercase' as const,
            textAlign: 'center' as const,
            whiteSpace: 'nowrap' as const,
            zIndex: 10
        };
    };

    return (
        <div className="space-y-8">
            <div className="flex justify-end gap-4">
                <Button 
                    variant="outline" 
                    onClick={handlePrint}
                    className="h-14 rounded-2xl bg-[#111C2E] border-white/5 text-white font-black uppercase text-[10px] tracking-widest px-8"
                >
                    <Printer className="mr-3 h-5 w-5 text-slate-500" /> IMPRIMER DIRECTEMENT
                </Button>
                <Button 
                    onClick={handleDownload}
                    disabled={generating}
                    className="h-14 rounded-2xl bg-primary hover:bg-[#A7E635] text-[#0B1220] font-black uppercase text-[10px] tracking-widest px-10 shadow-2xl shadow-primary/20"
                >
                    {generating ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <FileDown className="mr-3 h-5 w-5" />}
                    TÉLÉCHARGER LE PDF HAUTE QUALITÉ
                </Button>
            </div>

            <div className="w-full flex justify-center bg-[#0B1220] p-12 rounded-[48px] overflow-x-auto scrollbar-thin border-4 border-white/5 shadow-inner">
                <div 
                    ref={printRef}
                    id="diploma-canvas"
                    className="bg-white text-black shadow-2xl relative flex shrink-0 overflow-hidden"
                    style={{ width: '842pt', height: '595pt', minWidth: '842pt' }} // Format A4 paysage en PT
                >
                    <img src={template.imageUrl} className="absolute inset-0 w-full h-full object-fill" alt="Background" />
                    
                    {/* Zones de texte dynamiques */}
                    <div style={getFieldStyle('title')} className="tracking-tighter italic">
                        {type.label}
                    </div>

                    <div style={getFieldStyle('playerName')} className="tracking-tighter">
                        {player.firstName} {player.name}
                    </div>

                    <div style={getFieldStyle('clubName')} className="tracking-widest">
                        {club?.clubName || "VOTRE CLUB FC"}
                    </div>

                    <div style={getFieldStyle('stats')} className="italic">
                        SAISON {season} {statValue ? `• ${statValue}` : ''}
                    </div>

                    <div style={getFieldStyle('date')} className="font-bold">
                        LE {dateStr}
                    </div>

                    {/* Logo du club si positionné par défaut ou via réglages futurs */}
                    {club?.logoUrl && (
                        <div className="absolute top-10 left-10 h-20 w-20 opacity-80">
                            <img src={club.logoUrl} className="w-full h-full object-contain" alt="Club Logo" />
                        </div>
                    )}
                </div>
            </div>
            
            <div className="flex items-center gap-3 p-6 bg-[#111C2E] rounded-3xl border border-white/5 opacity-60">
                <Sparkles className="h-5 w-5 text-primary" />
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    Conseil : Pour un rendu parfait, utilisez des modèles d'images en haute résolution (300 DPI).
                </p>
            </div>
        </div>
    );
}
