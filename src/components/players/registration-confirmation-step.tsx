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
    const totalPaid = parseFloat(financialData.regFee.paid) + parseFloat(financialData.monthFee.paid);
    const totalRemaining = (parseFloat(financialData.regFee.total) + parseFloat(financialData.monthFee.total)) - totalPaid;

    return (
        <div className="space-y-10 max-w-4xl mx-auto">
            <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[48px] overflow-visible relative">
                <div className="absolute top-0 right-0 p-12 opacity-5">
                    <ShieldCheck className="h-64 w-64 text-primary" />
                </div>

                <CardHeader className="p-12 pb-0">
                    <div className="flex flex-col md:flex-row items-center gap-10">
                        <div className="relative">
                            <div className="h-40 w-40 border-8 border-[#17263A] rounded-[48px] overflow-hidden bg-[#0B1220] shadow-2xl">
                                {playerData.photoUrl ? (
                                    <img src={playerData.photoUrl} className="h-full w-full object-cover" alt="Joueur" />
                                ) : (
                                    <div className="h-full w-full flex items-center justify-center text-4xl font-black text-slate-800">{playerData.name.charAt(0)}</div>
                                )}
                            </div>
                            <div className="absolute -bottom-4 -right-4 bg-primary text-[#0B1220] h-12 w-12 rounded-full flex items-center justify-center font-black text-xl italic shadow-2xl border-4 border-[#111C2E]">
                                #{playerData.number || '--'}
                            </div>
                        </div>
                        <div className="text-center md:text-left space-y-3">
                            <h2 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">
                                {playerData.firstName} {playerData.name}
                            </h2>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                                <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black uppercase tracking-widest px-4 py-1.5">
                                    CATÉGORIE: {playerData.category}
                                </Badge>
                                <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest text-slate-500 border-white/10 px-4 py-1.5">
                                    POSTE: {playerData.positionMain}
                                </Badge>
                            </div>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="p-12 space-y-12">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        {/* Reg Fee Summary */}
                        <div className="space-y-6 bg-white/5 p-8 rounded-[32px] border border-white/5">
                            <h4 className="font-black text-primary uppercase text-xs tracking-widest flex items-center gap-3">
                                <CreditCard className="h-5 w-5" /> Adhésion Club
                            </h4>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Tarif officiel</span>
                                    <span className="text-xl font-bold text-white">{financialData.regFee.total} DH</span>
                                </div>
                                <div className="flex justify-between items-end pb-2 border-b border-white/5">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Versé à l'inscription</span>
                                    <span className="text-xl font-black text-emerald-400">{financialData.regFee.paid} DH</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <Badge className={cn(
                                        "text-[9px] font-black uppercase px-3",
                                        financialData.regFee.status === 'Payé' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
                                    )}>
                                        {financialData.regFee.status}
                                    </Badge>
                                    <span className="text-xs font-bold text-slate-400 italic">via {financialData.regFee.method}</span>
                                </div>
                            </div>
                        </div>

                        {/* Monthly Fee Summary */}
                        <div className="space-y-6 bg-white/5 p-8 rounded-[32px] border border-white/5">
                            <h4 className="font-black text-accent uppercase text-xs tracking-widest flex items-center gap-3">
                                <Wallet className="h-5 w-5" /> Cotisation {financialData.monthFee.month}
                            </h4>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Montant dû</span>
                                    <span className="text-xl font-bold text-white">{financialData.monthFee.total} DH</span>
                                </div>
                                <div className="flex justify-between items-end pb-2 border-b border-white/5">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Versé immédiatement</span>
                                    <span className="text-xl font-black text-emerald-400">{financialData.monthFee.paid} DH</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <Badge className={cn(
                                        "text-[9px] font-black uppercase px-3",
                                        financialData.monthFee.status === 'Payé' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
                                    )}>
                                        {financialData.monthFee.status}
                                    </Badge>
                                    <span className="text-xs font-bold text-slate-400 italic">via {financialData.monthFee.method}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Final Action Bar */}
                    <div className="pt-10 border-t border-white/5 flex flex-col items-center gap-8">
                        <div className="text-center space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500">Total Encaissé ce jour</p>
                            <h3 className="text-6xl font-black italic tracking-tighter text-primary">{totalPaid.toFixed(2)} DH</h3>
                            {totalRemaining > 0 && (
                                <p className="text-red-500 font-bold text-sm">Reliquat de {totalRemaining.toFixed(2)} DH à régulariser.</p>
                            )}
                        </div>

                        <div className="flex gap-4 w-full">
                            <Button 
                                variant="outline" 
                                onClick={onBack} 
                                disabled={loading}
                                className="flex-1 h-20 rounded-[32px] border-2 border-white/5 bg-white/5 text-white font-black uppercase text-[12px] tracking-widest hover:bg-white/10"
                            >
                                <ArrowLeft className="mr-3 h-6 w-6" /> Retour Modifier
                            </Button>
                            <Button 
                                onClick={onConfirm} 
                                disabled={loading}
                                className="flex-[2] h-20 rounded-[32px] bg-primary hover:bg-[#A7E635] text-[#0B1220] font-black uppercase text-[14px] tracking-widest shadow-2xl shadow-primary/20"
                            >
                                {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : "Confirmer & Enregistrer le Joueur"}
                            </Button>
                        </div>
                        
                        <div className="flex items-center gap-3 text-slate-500 p-6 bg-white/5 rounded-3xl border border-white/5 w-full">
                            <Info className="h-5 w-5 text-primary shrink-0" />
                            <p className="text-[10px] font-bold uppercase leading-relaxed text-center">
                                En cliquant sur confirmer, le dossier sportif sera activé et les documents financiers (reçus et transactions) seront générés automatiquement.
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}