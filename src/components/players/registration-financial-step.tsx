
"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Wallet, Calendar, ArrowLeft, ArrowRight, Info, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface FinancialStepProps {
    onNext: (data: any) => void;
    onBack: () => void;
    clubSettings: any;
    initialData?: any;
}

const paymentMethods = ["Espèces", "Virement", "Chèque", "Autre"];
const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export function RegistrationFinancialStep({ onNext, onBack, clubSettings, initialData }: FinancialStepProps) {
    const [regFee, setRegFee] = useState({
        total: initialData?.regFee?.total || clubSettings?.defaultRegistrationFee || 0,
        paid: initialData?.regFee?.paid || 0,
        method: initialData?.regFee?.method || "Espèces"
    });

    const [monthFee, setMonthFee] = useState({
        total: initialData?.monthFee?.total || clubSettings?.defaultMonthlyFee || 0,
        paid: initialData?.monthFee?.paid || 0,
        month: initialData?.monthFee?.month || format(new Date(), "MMMM", { locale: fr }),
        year: initialData?.monthFee?.year || new Date().getFullYear().toString(),
        method: initialData?.monthFee?.method || "Espèces"
    });

    const getStatus = (total: number, paid: number) => {
        if (total === 0) return "Payé";
        if (paid >= total) return "Payé";
        if (paid > 0) return "Partiel";
        return "En attente";
    };

    const handleContinue = () => {
        onNext({
            regFee: { ...regFee, status: getStatus(regFee.total, regFee.paid) },
            monthFee: { ...monthFee, status: getStatus(monthFee.total, monthFee.paid) }
        });
    };

    const totalExpected = parseFloat(regFee.total) + parseFloat(monthFee.total);
    const totalPaid = parseFloat(regFee.paid) + parseFloat(monthFee.paid);
    const totalRemaining = Math.max(0, totalExpected - totalPaid);

    return (
        <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Registration Fee */}
                <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] overflow-hidden">
                    <CardHeader className="bg-white/5 pb-8">
                        <div className="flex items-center gap-4">
                            <div className="h-12 w-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary border border-primary/20">
                                <CreditCard className="h-6 w-6" />
                            </div>
                            <div>
                                <CardTitle className="text-xl font-black uppercase tracking-tight italic">Frais d'Adhésion</CardTitle>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Paiement unique à l'inscription</p>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-8 space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Tarif Fixé (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={regFee.total} 
                                    onChange={(e) => setRegFee({...regFee, total: e.target.value})}
                                    className="elite-input font-black text-xl h-14"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Versé maintenant (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={regFee.paid} 
                                    onChange={(e) => setRegFee({...regFee, paid: e.target.value})}
                                    className="elite-input font-black text-xl h-14 border-primary/30"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Mode de règlement</Label>
                            <Select value={regFee.method} onValueChange={(v) => setRegFee({...regFee, method: v})}>
                                <SelectTrigger className="elite-input h-14 font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="pt-4 flex justify-between items-center border-t border-white/5">
                            <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Reste à payer</span>
                            <span className="text-2xl font-black text-red-500 italic">{(regFee.total - regFee.paid).toFixed(2)} DH</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Monthly Dues */}
                <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] overflow-hidden">
                    <CardHeader className="bg-white/5 pb-8">
                        <div className="flex items-center gap-4">
                            <div className="h-12 w-12 rounded-2xl bg-accent/20 flex items-center justify-center text-accent border border-accent/20">
                                <Wallet className="h-6 w-6" />
                            </div>
                            <div>
                                <CardTitle className="text-xl font-black uppercase tracking-tight italic">Cotisation Mensuelle</CardTitle>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Premier mois d'activité</p>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-8 space-y-6">
                        <div className="grid grid-cols-2 gap-4 mb-2">
                             <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Mois</Label>
                                <Select value={monthFee.month} onValueChange={(v) => setMonthFee({...monthFee, month: v})}>
                                    <SelectTrigger className="elite-input font-bold h-12">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {months.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Année</Label>
                                <Input 
                                    type="number" 
                                    value={monthFee.year} 
                                    onChange={(e) => setMonthFee({...monthFee, year: e.target.value})}
                                    className="elite-input font-bold h-12"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Montant Dû (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={monthFee.total} 
                                    onChange={(e) => setMonthFee({...monthFee, total: e.target.value})}
                                    className="elite-input font-black text-xl h-14"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Versé maintenant (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={monthFee.paid} 
                                    onChange={(e) => setMonthFee({...monthFee, paid: e.target.value})}
                                    className="elite-input font-black text-xl h-14 border-accent/30"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Mode de règlement</Label>
                            <Select value={monthFee.method} onValueChange={(v) => setMonthFee({...monthFee, method: v})}>
                                <SelectTrigger className="elite-input h-14 font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="pt-4 flex justify-between items-center border-t border-white/5">
                            <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Reste à payer</span>
                            <span className="text-2xl font-black text-red-500 italic">{(monthFee.total - monthFee.paid).toFixed(2)} DH</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Recap Summary */}
            <div className="bg-[#B8F34A] p-10 rounded-[48px] shadow-2xl flex flex-col md:flex-row items-center justify-between gap-10 text-[#0B1220]">
                <div className="space-y-4 text-center md:text-left">
                    <h3 className="text-sm font-black uppercase tracking-[0.3em] opacity-60">RÉSUMÉ DE LA TRANSACTION</h3>
                    <div className="flex flex-wrap gap-8 justify-center md:justify-start">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest">Total Attendu</span>
                            <span className="text-4xl font-black italic leading-none tabular-nums">{totalExpected.toFixed(2)} DH</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest">Encaissé Immédiat</span>
                            <span className="text-4xl font-black italic leading-none tabular-nums text-emerald-700">{totalPaid.toFixed(2)} DH</span>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col md:items-end gap-6 w-full md:w-auto">
                    <div className="bg-[#0B1220]/10 p-4 rounded-3xl border border-black/5 w-full md:w-64 text-center md:text-right">
                        <span className="text-[10px] font-black uppercase tracking-widest block mb-1">Reste Dû Global</span>
                        <span className={cn("text-2xl font-black italic", totalRemaining > 0 ? "text-red-600" : "text-emerald-700")}>
                            {totalRemaining.toFixed(2)} DH
                        </span>
                    </div>
                    <div className="flex gap-4 w-full">
                        <Button variant="ghost" onClick={onBack} className="flex-1 h-16 rounded-[24px] border-2 border-black/10 font-black uppercase tracking-widest text-[10px]">
                            <ArrowLeft className="mr-3 h-5 w-5" /> Retour
                        </Button>
                        <Button onClick={handleContinue} className="flex-[2] h-16 rounded-[24px] bg-[#0B1220] hover:bg-[#1B2A41] text-white font-black uppercase tracking-widest text-[10px] shadow-2xl">
                            Continuer vers la confirmation <ArrowRight className="ml-3 h-5 w-5" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
