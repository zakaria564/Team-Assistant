
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AddPlayerForm } from "./add-player-form";
import { RegistrationFinancialStep } from "./registration-financial-step";
import { RegistrationConfirmationStep } from "./registration-confirmation-step";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, User, CreditCard, ShieldCheck, Loader2 } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, writeBatch, collection, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { createNotification } from "@/lib/notifications";

type Step = 1 | 2 | 3;

export function RegistrationWizard() {
    const [user] = useAuthState(auth);
    const [step, setStep] = useState<Step>(1);
    const [playerData, setPlayerData] = useState<any>(null);
    const [financialData, setFinancialData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [clubSettings, setClubSettings] = useState<any>(null);
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        if (!user) return;
        const fetchSettings = async () => {
            const snap = await getDoc(doc(db, "clubs", user.uid));
            if (snap.exists()) setClubSettings(snap.data());
        };
        fetchSettings();
    }, [user]);

    const handleStep1Submit = (data: any) => {
        setPlayerData(data);
        setStep(2);
        window.scrollTo(0, 0);
    };

    const handleStep2Submit = (data: any) => {
        setFinancialData(data);
        setStep(3);
        window.scrollTo(0, 0);
    };

    const handleFinalConfirm = async () => {
        if (!user || !playerData || !financialData) return;
        setLoading(true);
        try {
            const batch = writeBatch(db);
            
            // 1. Create Player Document
            const playerRef = doc(collection(db, "players"));
            const playerId = playerRef.id;
            
            const finalPlayerData = {
                ...playerData,
                id: playerId,
                userId: user.uid,
                createdAt: serverTimestamp(),
                status: "Actif",
            };
            batch.set(playerRef, finalPlayerData);

            // 2. Create Registration Fee Payment
            if (financialData.regFee.total > 0) {
                const regFeeRef = doc(collection(db, "payments"));
                const regTransactions = financialData.regFee.paid > 0 ? [{
                    amount: financialData.regFee.paid,
                    date: new Date(),
                    method: financialData.regFee.method
                }] : [];

                batch.set(regFeeRef, {
                    userId: user.uid,
                    playerId: playerId,
                    description: "Frais d'inscription",
                    totalAmount: financialData.regFee.total,
                    status: financialData.regFee.status,
                    transactions: regTransactions,
                    createdAt: serverTimestamp(),
                    type: "registration"
                });
            }

            // 3. Create First Monthly Payment
            if (financialData.monthFee.total > 0) {
                const monthFeeRef = doc(collection(db, "payments"));
                const monthTransactions = financialData.monthFee.paid > 0 ? [{
                    amount: financialData.monthFee.paid,
                    date: new Date(),
                    method: financialData.monthFee.method
                }] : [];

                batch.set(monthFeeRef, {
                    userId: user.uid,
                    playerId: playerId,
                    description: `Cotisation ${financialData.monthFee.month} ${financialData.monthFee.year}`,
                    totalAmount: financialData.monthFee.total,
                    status: financialData.monthFee.status,
                    transactions: monthTransactions,
                    createdAt: serverTimestamp(),
                    type: "monthly"
                });
            }

            // 4. Notifications
            const notifRef = doc(collection(db, "notifications"));
            batch.set(notifRef, {
                userId: user.uid,
                title: "Nouveau Joueur Inscrit",
                message: `${playerData.firstName} ${playerData.name} a rejoint le club. Dossier financier créé.`,
                type: "success",
                category: "player",
                link: `/dashboard/players/${playerId}`,
                read: false,
                createdAt: serverTimestamp()
            });

            await batch.commit();
            
            toast({ title: "Inscription réussie !", description: "Le joueur et ses paiements ont été enregistrés." });
            router.push(`/dashboard/players/${playerId}`);
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur d'inscription", description: "Une erreur technique est survenue." });
        } finally {
            setLoading(false);
        }
    };

    const steps = [
        { id: 1, label: "Dossier Sportif", icon: User },
        { id: 2, label: "Paiements", icon: CreditCard },
        { id: 3, label: "Confirmation", icon: ShieldCheck },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-10 pb-20">
            {/* Step Indicator */}
            <div className="flex items-center justify-between px-8 py-6 bg-[#111C2E] rounded-[32px] border border-white/5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-white/5" />
                <div 
                    className="absolute top-0 left-0 h-1 bg-primary transition-all duration-500 ease-out" 
                    style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
                />
                
                {steps.map((s, idx) => (
                    <div key={s.id} className="flex flex-col items-center gap-3 z-10">
                        <div className={cn(
                            "h-14 w-14 rounded-2xl flex items-center justify-center transition-all duration-300 border-2",
                            step === s.id ? "bg-primary border-primary text-[#0B1220] shadow-[0_0_20px_rgba(184,243,74,0.3)] scale-110" : 
                            step > s.id ? "bg-[#B8F34A]/10 border-primary/30 text-primary" : "bg-white/5 border-white/10 text-slate-500"
                        )}>
                            {step > s.id ? <Check className="h-6 w-6" /> : <s.icon className="h-6 w-6" />}
                        </div>
                        <span className={cn(
                            "text-[10px] font-black uppercase tracking-widest",
                            step === s.id ? "text-white" : "text-slate-500"
                        )}>{s.label}</span>
                    </div>
                ))}
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                {step === 1 && (
                    <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[48px] overflow-hidden">
                        <AddPlayerForm 
                            onNext={handleStep1Submit} 
                            initialData={playerData} 
                            isWizard 
                        />
                    </Card>
                )}

                {step === 2 && (
                    <RegistrationFinancialStep 
                        onNext={handleStep2Submit} 
                        onBack={() => setStep(1)} 
                        clubSettings={clubSettings}
                        initialData={financialData}
                    />
                )}

                {step === 3 && (
                    <RegistrationConfirmationStep 
                        playerData={playerData} 
                        financialData={financialData}
                        onBack={() => setStep(2)} 
                        onConfirm={handleFinalConfirm}
                        loading={loading}
                    />
                )}
            </div>

            {loading && (
                <div className="fixed inset-0 bg-[#0B1220]/80 backdrop-blur-sm z-[200] flex flex-col items-center justify-center">
                    <Loader2 className="h-16 w-16 animate-spin text-primary mb-6" />
                    <p className="text-xl font-black uppercase tracking-tighter italic text-white">Finalisation de l'inscription...</p>
                </div>
            )}
        </div>
    );
}
