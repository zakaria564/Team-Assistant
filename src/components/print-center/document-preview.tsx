
"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Download, Printer, Loader2, Award, ShieldCheck, Star, Sparkles } from "lucide-react";
import html2canvas from "html2canvas";
import jspdf from "jspdf";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";

interface DocumentPreviewProps {
    player: any;
    docType: any;
    stats: any;
    club: any;
}

export function DocumentPreview({ player, docType, stats, club }: DocumentPreviewProps) {
    const [generating, setGenerating] = useState(false);
    const printRef = useRef<HTMLDivElement>(null);
    const { toast } = useToast();

    const handleDownload = async () => {
        if (!printRef.current) return;
        setGenerating(true);
        try {
            const canvas = await html2canvas(printRef.current, {
                scale: 3,
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
            });

            const imgData = canvas.toDataURL('image/png', 1.0);
            const pdf = new jspdf('p', 'pt', 'a4');
            const imgWidth = pdf.internal.pageSize.getWidth();
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
            pdf.save(`${docType.id}_${player.name.replace(/ /g, "_")}.pdf`);
            
            toast({ title: "Document généré", description: "Le PDF a été téléchargé avec succès." });
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Erreur", description: "La génération du PDF a échoué." });
        } finally {
            setGenerating(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    // Helper: Numéro de certificat unique
    const certNumber = `CERT-${format(new Date(), 'yyyyMM')}-${player.id.substring(0, 4).toUpperCase()}`;

    return (
        <div className="space-y-8">
            {/* Toolbar */}
            <div className="flex justify-end gap-4">
                <Button 
                    variant="outline" 
                    onClick={handlePrint}
                    className="h-14 rounded-2xl bg-[#111C2E] border-white/5 text-white font-black uppercase text-[10px] tracking-widest px-8 hover:bg-[#17263A]"
                >
                    <Printer className="mr-3 h-5 w-5 text-slate-500" /> IMPRIMER
                </Button>
                <Button 
                    onClick={handleDownload}
                    disabled={generating}
                    className="h-14 rounded-2xl bg-primary hover:bg-[#A7E635] text-[#0B1220] font-black uppercase text-[10px] tracking-widest px-10 shadow-2xl shadow-primary/20"
                >
                    {generating ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Download className="mr-3 h-5 w-5" />}
                    TÉLÉCHARGER LE PDF (A4)
                </Button>
            </div>

            {/* Zone de rendu (simule une feuille A4) */}
            <div className="w-full flex justify-center bg-muted/20 p-8 rounded-[48px] overflow-x-auto scrollbar-thin">
                <div 
                    ref={printRef}
                    id="printable-document"
                    className="bg-white text-[#0B1220] shadow-2xl flex flex-col shrink-0 overflow-hidden print:shadow-none"
                    style={{ width: '595pt', height: '842pt', minWidth: '595pt' }}
                >
                    {/* Render different templates based on docType.id */}
                    {docType.category === 'awards' ? (
                        <AwardTemplate player={player} docType={docType} stats={stats} club={club} certNumber={certNumber} />
                    ) : (
                        <AdminTemplate player={player} docType={docType} stats={stats} club={club} certNumber={certNumber} />
                    )}
                </div>
            </div>
        </div>
    );
}

// TEMPLATE: DIPLÔMES ET RÉCOMPENSES (STYLE ROYAL GOLD)
function AwardTemplate({ player, docType, stats, club, certNumber }: any) {
    const clubInitial = club?.clubName?.charAt(0) || 'C';
    const awardTitle = docType.title.replace('Diplôme ', '').toUpperCase();
    
    return (
        <div className="h-full w-full p-12 flex flex-col relative border-[20px] border-double border-[#D4AF37]">
            {/* Corners Decor */}
            <div className="absolute top-0 left-0 p-4 opacity-20"><Star className="h-20 w-20 text-[#D4AF37]" /></div>
            <div className="absolute top-0 right-0 p-4 opacity-20"><Star className="h-20 w-20 text-[#D4AF37]" /></div>
            <div className="absolute bottom-0 left-0 p-4 opacity-20"><Star className="h-20 w-20 text-[#D4AF37]" /></div>
            <div className="absolute bottom-0 right-0 p-4 opacity-20"><Star className="h-20 w-20 text-[#D4AF37]" /></div>

            {/* Header */}
            <header className="text-center space-y-4 mb-16 pt-10">
                <div className="h-24 w-24 mx-auto border-4 border-[#D4AF37] rounded-full p-2 bg-white shadow-xl overflow-hidden mb-6 flex items-center justify-center">
                    {club?.logoUrl ? <img src={club.logoUrl} className="h-full w-full object-contain" alt="Logo" /> : <span className="text-4xl font-black">{clubInitial}</span>}
                </div>
                <h1 className="text-xl font-black tracking-[0.3em] uppercase text-[#0B1220]">{club?.clubName || "VOTRE CLUB FC"}</h1>
                <div className="h-1 w-32 bg-[#D4AF37] mx-auto rounded-full" />
            </header>

            {/* Main Content */}
            <main className="flex-1 flex flex-col items-center text-center space-y-10">
                <div className="space-y-4">
                    <p className="text-lg font-bold italic text-slate-500 uppercase tracking-widest">Le club décerne officiellement ce</p>
                    <h2 className="text-6xl font-black uppercase tracking-tighter italic text-[#0B1220] bg-gradient-to-r from-[#B8860B] to-[#D4AF37] bg-clip-text">DIPLÔME D'HONNEUR</h2>
                    <p className="text-2xl font-black tracking-widest text-[#D4AF37] uppercase">TITRE : {awardTitle}</p>
                </div>

                <div className="pt-8 space-y-6">
                    <p className="text-lg font-medium text-slate-600">Attribué à l'athlète de haut niveau :</p>
                    <h3 className="text-5xl font-black uppercase italic tracking-tight text-[#0B1220]">{player.firstName} {player.name}</h3>
                    <div className="flex items-center justify-center gap-6 pt-4">
                        <Badge variant="outline" className="text-sm font-black border-2 border-[#D4AF37] px-6 py-2 rounded-xl">#{player.number || '--'}</Badge>
                        <Badge variant="outline" className="text-sm font-black border-2 border-[#D4AF37] px-6 py-2 rounded-xl">{player.category}</Badge>
                    </div>
                </div>

                <div className="pt-10 max-w-2xl mx-auto leading-relaxed">
                    <p className="text-xl font-bold italic text-slate-600">
                        « En reconnaissance de ses performances sportives exceptionnelles, de son engagement exemplaire et de sa contribution déterminante à l'excellence du club durant la saison en cours. »
                    </p>
                </div>

                {/* Specific Stats for certain awards */}
                {(docType.id === 'top_scorer' || docType.id === 'best_passer') && (
                    <div className="bg-[#D4AF37]/5 border-2 border-dashed border-[#D4AF37]/30 p-6 rounded-[32px] flex items-center gap-8">
                        <div className="text-center">
                            <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Buts Inscrits</p>
                            <p className="text-4xl font-black text-[#0B1220] italic">{stats.goals}</p>
                        </div>
                        <div className="h-10 w-px bg-[#D4AF37]/30" />
                        <div className="text-center">
                            <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Passes D.</p>
                            <p className="text-4xl font-black text-[#0B1220] italic">{stats.assists}</p>
                        </div>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="pt-20 flex justify-between items-end">
                <div className="space-y-4 text-left">
                    <div className="space-y-1">
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Certification Authentique</p>
                        <p className="text-xs font-mono font-bold text-[#0B1220]">{certNumber}</p>
                    </div>
                    <div className="flex items-center gap-2 text-[#D4AF37]">
                        <ShieldCheck className="h-5 w-5" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Team Assistant Pro Verify</span>
                    </div>
                </div>

                <div className="space-y-8 text-center min-w-[200px]">
                    <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 italic">Signature de la Direction</p>
                    <div className="h-1 w-full bg-[#D4AF37]/30" />
                    <p className="text-xs font-black uppercase italic">{format(new Date(), 'dd MMMM yyyy', { locale: fr })}</p>
                </div>
            </footer>
        </div>
    );
}

// TEMPLATE: ADMINISTRATION (STYLE MODERN ACADEMY)
function AdminTemplate({ player, docType, club, certNumber }: any) {
    const clubInitial = club?.clubName?.charAt(0) || 'C';
    
    return (
        <div className="h-full w-full flex flex-col">
            {/* Header Cobalt */}
            <header className="p-10 bg-[#0B1220] text-white flex justify-between items-center border-b-8 border-primary">
                <div className="flex items-center gap-6">
                    <div className="h-20 w-20 bg-white rounded-2xl p-2 flex items-center justify-center shrink-0 shadow-2xl">
                         {club?.logoUrl ? <img src={club.logoUrl} className="h-full w-full object-contain" alt="Logo" /> : <span className="text-4xl font-black text-[#0B1220]">{clubInitial}</span>}
                    </div>
                    <div className="space-y-1">
                        <h1 className="text-2xl font-black uppercase tracking-tighter italic">{club?.clubName || "VOTRE CLUB"}</h1>
                        <p className="text-xs font-bold text-primary uppercase tracking-[0.2em]">DOCUMENT ADMINISTRATIF OFFICIEL</p>
                    </div>
                </div>
                <div className="text-right">
                    <h2 className="text-4xl font-black uppercase italic tracking-tighter opacity-20">CERTIFICATE</h2>
                </div>
            </header>

            <main className="flex-1 p-12 space-y-12">
                <div className="flex justify-between items-start">
                    <div className="space-y-2">
                        <h3 className="text-4xl font-black uppercase tracking-tighter text-[#0B1220] italic">{docType.title}</h3>
                        <div className="h-1.5 w-24 bg-primary rounded-full" />
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Date d'édition</p>
                        <p className="text-sm font-bold text-[#0B1220]">{format(new Date(), 'dd/MM/yyyy')}</p>
                    </div>
                </div>

                {/* Content Block */}
                <div className="bg-slate-50 p-10 rounded-[40px] border-2 border-slate-100 space-y-10">
                    <div className="flex items-center gap-10">
                        <div className="h-32 w-32 rounded-[24px] border-4 border-white shadow-xl overflow-hidden bg-slate-200 shrink-0">
                             {player.photoUrl ? <img src={player.photoUrl} className="h-full w-full object-cover" alt="Joueur" /> : <div className="h-full w-full flex items-center justify-center text-4xl font-black text-slate-400">{player.name.charAt(0)}</div>}
                        </div>
                        <div className="space-y-4 flex-1">
                            <div className="grid grid-cols-2 gap-8">
                                <div>
                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Identité du Joueur</p>
                                    <p className="text-xl font-black text-[#0B1220] uppercase italic">{player.firstName} {player.name}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">N° de Licence / ID</p>
                                    <p className="text-xl font-black text-[#0B1220] italic">{player.licenseNumber || certNumber.split('-').pop()}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-6 pt-2">
                                <div><p className="text-[9px] font-bold text-slate-500 uppercase">Catégorie</p><p className="text-sm font-black text-[#0B1220]">{player.category}</p></div>
                                <div><p className="text-[9px] font-bold text-slate-500 uppercase">Poste</p><p className="text-sm font-black text-[#0B1220]">{player.positionMain}</p></div>
                                <div><p className="text-[9px] font-bold text-slate-500 uppercase">Nationalité</p><p className="text-sm font-black text-[#0B1220]">{player.nationality || 'Marocaine'}</p></div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-8 space-y-6 border-t border-slate-200">
                        <p className="text-lg font-medium leading-relaxed text-slate-700">
                            Par la présente, la direction du club <span className="font-black text-[#0B1220]">{club?.clubName || "le club"}</span> certifie que l'athlète cité ci-dessus est régulièrement inscrit et enregistré dans nos effectifs officiels pour la saison sportive en cours.
                        </p>
                        <p className="text-lg font-medium leading-relaxed text-slate-700">
                            Ce document est délivré à la demande de l'intéressé(e) pour servir et valoir ce que de droit.
                        </p>
                    </div>
                </div>

                {/* Footer Info */}
                <div className="grid grid-cols-2 gap-20 pt-10">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 p-4 bg-primary/5 rounded-2xl border border-primary/20">
                            <ShieldCheck className="h-6 w-6 text-primary" />
                            <div className="min-w-0">
                                <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Authentification</p>
                                <p className="text-[10px] font-mono font-bold text-[#0B1220] truncate">{certNumber}</p>
                            </div>
                        </div>
                    </div>
                    <div className="text-center space-y-12">
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Cachet & Signature</p>
                        <div className="h-20" /> {/* Space for physical stamp/signature */}
                    </div>
                </div>
            </main>

            <footer className="p-8 bg-[#0B1220] text-white flex justify-between items-center mt-auto">
                <p className="text-[8px] font-black uppercase tracking-widest opacity-50">© {new Date().getFullYear()} {club?.clubName} - Team Assistant Management System</p>
                <div className="flex items-center gap-2 text-primary">
                    <Sparkles className="h-3 w-3" />
                    <span className="text-[8px] font-black uppercase tracking-widest">Généré numériquement le {format(new Date(), 'dd/MM/yyyy HH:mm')}</span>
                </div>
            </footer>
        </div>
    );
}
