"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, User, CreditCard, Wallet, ArrowLeft, Loader2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConfirmationStepProps {
    playerData: any;
    financialData: any;
    onBack: () => void;
    onConfirm: () => void;
    loading: boolean;
}

export function RegistrationConfirmationStep({ playerData, financialData, onBack, onConfirm, loading }: ConfirmationStepProps) {
    const totalPaid = parseFloat(financialData.regFee.paid || "0") + parseFloat(financialData.monthFee.paid || "0");
    const totalRemaining = (parseFloat(financialData.regFee.total || "0") + parseFloat(financialData.monthFee.total || "0")) - totalPaid;

    return (
        <div className="space-y-6 md:space-y-10 max-w-4xl mx-auto w-full">
            <Card className="border-none shadow-2xl bg-[#111C2E] rounded-3xl md:rounded-[48px] overflow-visible relative">
                <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none hidden md:block">
                    <ShieldCheck className="h-64 w-64 text-primary" />
                </div>

                <CardHeader className="p-6 md:p-12 pb-0">
                    <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
                        <div className="relative">
                            <div className="h-32 w-32 md:h-40 md:w-40 border-4 md:border-8 border-[#17263A] rounded-[32px] md:rounded-[48px] overflow-hidden bg-[#0B1220] shadow-2xl">
                                {playerData.photoUrl ? (
                                    <img src={playerData.photoUrl} className="h-full w-full object-cover" alt="Joueur" />
                                ) : (
                                    <div className="h-full w-full flex items-center justify-center text-4xl font-black text-slate-800">{playerData.name.charAt(0)}</div>
                                )}
                            </div>
                            <div className="absolute -bottom-2 md:-bottom-4 -right-2 md:-right-4 bg-primary text-[#0B1220] h-10 w-10 md:h-12 md:w-12 rounded-full flex items-center justify-center font-black text-lg md:text-xl italic shadow-2xl border-4 border-[#111C2E]">
                                #{playerData.number || '--'}
                            </div>
                        </div>
                        <div className="text-center md:text-left space-y-2 md:space-y-3 min-w-0">
                            <h2 className="text-2xl md:text-4xl font-black uppercase tracking-tighter italic text-white leading-tight truncate px-2 md:px-0">
                                {playerData.firstName} {playerData.name}
                            </h2>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 md:gap-3">
                                <Badge className="bg-primary/10 text-primary border-none text-[8px] md:text-[10px] font-black uppercase tracking-widest px-3 md:px-4 py-1 md:py-1.5 h-6 md:h-auto">
                                    {playerData.category}
                                </Badge>
                                <Badge variant="outline" className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-slate-500 border-white/10 px-3 md:px-4 py-1 md:py-1.5 h-6 md:h-auto">
                                    {playerData.positionMain}
                                </Badge>
                            </div>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="p-6 md:p-12 space-y-8 md:space-y-12">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
                        {/* Reg Fee Summary */}
                        <div className="space-y-4 md:space-y-6 bg-white/5 p-6 md:p-8 rounded-2xl md:rounded-[32px] border border-white/5">
                            <h4 className="font-black text-primary uppercase text-[10px] md:text-xs tracking-widest flex items-center gap-2 md:gap-3">
                                <CreditCard className="h-4 w-4 md:h-5 md:w-5" /> Adhésion Club
                            </h4>
                            <div className="space-y-3 md:space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500">Tarif officiel</span>
                                    <span className="text-lg md:text-xl font-bold text-white">{financialData.regFee.total} DH</span>
                                </div>
                                <div className="flex justify-between items-end pb-1.5 md:pb-2 border-b border-white/5">
                                    <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500">Versé à l'inscription</span>
                                    <span className="text-lg md:text-xl font-black text-emerald-400">{financialData.regFee.paid} DH</span>
                                </div>
                                <div className="flex justify-between items-center gap-2">
                                    <Badge className={cn(
                                        "text-[7px] md:text-[9px] font-black uppercase px-2 md:px-3 h-5",
                                        financialData.regFee.status === 'Payé' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
                                    )}>
                                        {financialData.regFee.status}
                                    </Badge>
                                    <span className="text-[8px] md:text-xs font-bold text-slate-400 italic truncate">via {financialData.regFee.method}</span>
                                </div>
                            </div>
                        </div>

                        {/* Monthly Fee Summary */}
                        <div className="space-y-4 md:space-y-6 bg-white/5 p-6 md:p-8 rounded-2xl md:rounded-[32px] border border-white/5">
                            <h4 className="font-black text-accent uppercase text-[10px] md:text-xs tracking-widest flex items-center gap-2 md:gap-3">
                                <Wallet className="h-4 w-4 md:h-5 md:w-5" /> Cotisation {financialData.monthFee.month}
                            </h4>
                            <div className="space-y-3 md:space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500">Montant dû</span>
                                    <span className="text-lg md:text-xl font-bold text-white">{financialData.monthFee.total} DH</span>
                                </div>
                                <div className="flex justify-between items-end pb-1.5 md:pb-2 border-b border-white/5">
                                    <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500">Versé immédiatement</span>
                                    <span className="text-lg md:text-xl font-black text-emerald-400">{financialData.monthFee.paid} DH</span>
                                </div>
                                <div className="flex justify-between items-center gap-2">
                                    <Badge className={cn(
                                        "text-[7px] md:text-[9px] font-black uppercase px-2 md:px-3 h-5",
                                        financialData.monthFee.status === 'Payé' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
                                    )}>
                                        {financialData.monthFee.status}
                                    </Badge>
                                    <span className="text-[8px] md:text-xs font-bold text-slate-400 italic truncate">via {financialData.monthFee.method}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Final Action Bar */}
                    <div className="pt-6 md:pt-10 border-t border-white/5 flex flex-col items-center gap-6 md:gap-8">
                        <div className="text-center space-y-1 md:space-y-2">
                            <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] md:tracking-[0.4em] text-slate-500">Total Encaissé ce jour</p>
                            <h3 className="text-3xl md:text-6xl font-black italic tracking-tighter text-primary tabular-nums">{totalPaid.toFixed(2)} DH</h3>
                            {totalRemaining > 0 && (
                                <p className="text-red-500 font-bold text-[10px] md:text-sm">Reliquat de {totalRemaining.toFixed(2)} DH à régulariser.</p>
                            )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 md:gap-4 w-full">
                            <Button 
                                variant="outline" 
                                onClick={onBack} 
                                disabled={loading}
                                className="w-full sm:flex-1 h-14 md:h-20 rounded-xl md:rounded-[32px] border-2 border-white/5 bg-white/5 text-white font-black uppercase text-[10px] md:text-[12px] tracking-widest hover:bg-white/10"
                            >
                                <ArrowLeft className="mr-2 md:mr-3 h-4 w-4 md:h-6 md:w-6" /> Retour Modifier
                            </Button>
                            <Button 
                                onClick={onConfirm} 
                                disabled={loading}
                                className="w-full sm:flex-[2] h-14 md:h-20 rounded-xl md:rounded-[32px] bg-primary hover:bg-[#A7E635] text-[#0B1220] font-black uppercase text-[10px] md:text-[14px] tracking-widest shadow-2xl shadow-primary/20"
                            >
                                {loading ? <Loader2 className="h-4 w-4 md:h-6 md:w-6 animate-spin" /> : "Confirmer & Enregistrer"}
                            </Button>
                        </div>
                        
                        <div className="flex items-start md:items-center gap-3 text-slate-500 p-4 md:p-6 bg-white/5 rounded-2xl md:rounded-3xl border border-white/5 w-full">
                            <Info className="h-4 w-4 md:h-5 md:w-5 text-primary shrink-0 mt-0.5 md:mt-0" />
                            <p className="text-[7px] md:text-[10px] font-bold uppercase leading-relaxed text-center md:text-left">
                                En cliquant sur confirmer, le dossier sportif sera activé et les documents financiers (reçus et transactions) seront générés automatiquement dans la base de données sécurisée.
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
