
"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Wallet, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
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
        month: initialData?.monthFee?.month || "",
        year: initialData?.monthFee?.year || "",
        method: initialData?.monthFee?.method || "Espèces"
    });

    useEffect(() => {
        if (!monthFee.month) {
            setMonthFee(prev => ({
                ...prev,
                month: format(new Date(), "MMMM", { locale: fr }),
                year: new Date().getFullYear().toString()
            }));
        }
    }, [monthFee.month]);

    const getStatus = (total: number, paid: number) => {
        const t = parseFloat(total.toString());
        const p = parseFloat(paid.toString());
        if (t === 0) return "Payé";
        if (p >= t) return "Payé";
        if (p > 0) return "Partiel";
        return "Non payé";
    };

    const handleContinue = () => {
        onNext({
            regFee: { ...regFee, status: getStatus(regFee.total, regFee.paid) },
            monthFee: { ...monthFee, status: getStatus(monthFee.total, monthFee.paid) }
        });
    };

    const totalExpected = parseFloat(regFee.total || 0) + parseFloat(monthFee.total || 0);
    const totalPaid = parseFloat(regFee.paid || 0) + parseFloat(monthFee.paid || 0);
    const totalRemaining = Math.max(0, totalExpected - totalPaid);

    return (
        <div className="space-y-10">
            {/* Section 01 - FRAIS D'INSCRIPTION */}
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <span className="text-4xl font-black text-primary/20 italic tracking-tighter">01</span>
                    <h3 className="text-2xl font-black uppercase tracking-tighter italic text-white leading-none">Frais d'Inscription</h3>
                </div>

                <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] overflow-hidden">
                    <CardContent className="p-8">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Tarif Saisonnier (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={regFee.total} 
                                    onChange={(e) => setRegFee({...regFee, total: e.target.value})}
                                    className="elite-input font-black text-xl h-14"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Montant versé (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={regFee.paid} 
                                    onChange={(e) => setRegFee({...regFee, paid: e.target.value})}
                                    className="elite-input font-black text-xl h-14 border-primary/30"
                                />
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
                        </div>
                        <div className="mt-8 pt-6 border-t border-white/5 flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <Badge className={cn(
                                    "px-4 py-1 font-black uppercase text-[10px]",
                                    getStatus(regFee.total, regFee.paid) === 'Payé' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                                )}>
                                    {getStatus(regFee.total, regFee.paid)}
                                </Badge>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black uppercase text-slate-500 mb-1">Reste à percevoir</p>
                                <p className="text-2xl font-black text-white italic">{(parseFloat(regFee.total || 0) - parseFloat(regFee.paid || 0)).toFixed(2)} DH</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Section 02 - COTISATION MENSUELLE */}
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <span className="text-4xl font-black text-[#B8F34A]/20 italic tracking-tighter">02</span>
                    <h3 className="text-2xl font-black uppercase tracking-tighter italic text-white leading-none">Cotisation Mensuelle</h3>
                </div>

                <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] overflow-hidden">
                    <CardContent className="p-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                             <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Mois concerné</Label>
                                <div className="grid grid-cols-2 gap-4">
                                    <Select value={monthFee.month} onValueChange={(v) => setMonthFee({...monthFee, month: v})}>
                                        <SelectTrigger className="elite-input font-bold h-14">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {months.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <Input 
                                        type="number" 
                                        value={monthFee.year} 
                                        onChange={(e) => setMonthFee({...monthFee, year: e.target.value})}
                                        className="elite-input font-bold h-14"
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
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Tarif Mensuel (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={monthFee.total} 
                                    onChange={(e) => setMonthFee({...monthFee, total: e.target.value})}
                                    className="elite-input font-black text-xl h-14"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Montant versé (DH)</Label>
                                <Input 
                                    type="number" 
                                    value={monthFee.paid} 
                                    onChange={(e) => setMonthFee({...monthFee, paid: e.target.value})}
                                    className="elite-input font-black text-xl h-14 border-[#B8F34A]/30"
                                />
                            </div>
                        </div>

                        <div className="mt-8 pt-6 border-t border-white/5 flex justify-between items-center">
                            <Badge className={cn(
                                "px-4 py-1 font-black uppercase text-[10px]",
                                getStatus(monthFee.total, monthFee.paid) === 'Payé' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                            )}>
                                {getStatus(monthFee.total, monthFee.paid)}
                            </Badge>
                            <div className="text-right">
                                <p className="text-[10px] font-black uppercase text-slate-500 mb-1">Reste à percevoir</p>
                                <p className="text-2xl font-black text-white italic">{(parseFloat(monthFee.total || 0) - parseFloat(monthFee.paid || 0)).toFixed(2)} DH</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Recapitulatif Global */}
            <div className="bg-[#B8F34A] p-10 rounded-[48px] shadow-2xl flex flex-col md:flex-row items-center justify-between gap-10 text-[#0B1220]">
                <div className="space-y-4 text-center md:text-left">
                    <h3 className="text-sm font-black uppercase tracking-[0.3em] opacity-60">BILAN DE L'INSCRIPTION</h3>
                    <div className="flex flex-wrap gap-8 justify-center md:justify-start">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest">Total Attendu</span>
                            <span className="text-4xl font-black italic leading-none tabular-nums">{totalExpected.toFixed(2)} DH</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest">Encaissé ce jour</span>
                            <span className="text-4xl font-black italic leading-none tabular-nums text-emerald-700">{totalPaid.toFixed(2)} DH</span>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col md:items-end gap-6 w-full md:w-auto">
                    <div className="bg-[#0B1220]/10 p-4 rounded-3xl border border-black/5 w-full md:w-64 text-center md:text-right">
                        <span className="text-[10px] font-black uppercase tracking-widest block mb-1">Créance Restante</span>
                        <span className={cn("text-2xl font-black italic", totalRemaining > 0 ? "text-red-600" : "text-emerald-700")}>
                            {totalRemaining.toFixed(2)} DH
                        </span>
                    </div>
                    <div className="flex gap-4 w-full">
                        <Button variant="ghost" onClick={onBack} className="flex-1 h-16 rounded-[24px] border-2 border-black/10 font-black uppercase tracking-widest text-[10px]">
                            <ArrowLeft className="mr-3 h-5 w-5" /> Retour
                        </Button>
                        <Button onClick={handleContinue} className="flex-[2] h-16 rounded-[24px] bg-[#0B1220] hover:bg-[#1B2A41] text-white font-black uppercase tracking-widest text-[10px] shadow-2xl">
                            Valider le bilan financier <ArrowRight className="ml-3 h-5 w-5" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
