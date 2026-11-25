
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AddPlayerForm } from "./add-player-form";
import { RegistrationFinancialStep } from "./registration-financial-step";
import { RegistrationConfirmationStep } from "./registration-confirmation-step";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, User, CreditCard, ShieldCheck, Loader2 } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, writeBatch, collection, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";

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
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleStep2Submit = (data: any) => {
        setFinancialData(data);
        setStep(3);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleFinalConfirm = async () => {
        if (!user || !playerData || !financialData) return;
        setLoading(true);
        try {
            const batch = writeBatch(db);
            
            // 1. Dossier Joueur
            const playerRef = doc(collection(db, "players"));
            const playerId = playerRef.id;
            
            const finalPlayerData = {
                ...playerData,
                id: playerId,
                userId: user.uid,
                createdAt: serverTimestamp(),
                status: "Actif",
                registrationDate: playerData.registrationDate || format(new Date(), "dd/MM/yyyy")
            };
            batch.set(playerRef, finalPlayerData);

            // 2. Frais d'Inscription (Type: registration)
            const regFeeRef = doc(collection(db, "payments"));
            const regTotal = parseFloat(financialData.regFee.total || 0);
            if (regTotal > 0) {
                const regTransactions = parseFloat(financialData.regFee.paid || 0) > 0 ? [{
                    amount: parseFloat(financialData.regFee.paid),
                    date: new Date(),
                    method: financialData.regFee.method
                }] : [];

                batch.set(regFeeRef, {
                    userId: user.uid,
                    playerId: playerId,
                    description: "Frais d'Adhésion Annuelle",
                    totalAmount: regTotal,
                    status: financialData.regFee.status,
                    transactions: regTransactions,
                    createdAt: serverTimestamp(),
                    type: "registration"
                });
            }

            // 3. Première Cotisation (Type: monthly)
            const monthFeeRef = doc(collection(db, "payments"));
            const monthTotal = parseFloat(financialData.monthFee.total || 0);
            if (monthTotal > 0) {
                const monthTransactions = parseFloat(financialData.monthFee.paid || 0) > 0 ? [{
                    amount: parseFloat(financialData.monthFee.paid),
                    date: new Date(),
                    method: financialData.monthFee.method
                }] : [];

                batch.set(monthFeeRef, {
                    userId: user.uid,
                    playerId: playerId,
                    description: `Cotisation ${financialData.monthFee.month} ${financialData.monthFee.year}`,
                    totalAmount: monthTotal,
                    status: financialData.monthFee.status,
                    transactions: monthTransactions,
                    createdAt: serverTimestamp(),
                    type: "monthly"
                });
            }

            // 4. Audit & Notification
            const notifRef = doc(collection(db, "notifications"));
            batch.set(notifRef, {
                userId: user.uid,
                title: "Validation Inscription",
                message: `${playerData.firstName} ${playerData.name} inscrit avec succès. Dossier comptable 01/02 initialisé.`,
                type: "success",
                category: "finance",
                link: `/dashboard/players/${playerId}`,
                read: false,
                createdAt: serverTimestamp()
            });

            await batch.commit();
            
            toast({ title: "Inscription Finalisée", description: "Le dossier sportif et comptable est maintenant actif." });
            router.push(`/dashboard/players/${playerId}`);
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Échec Enregistrement", description: "Une erreur est survenue lors de la validation finale." });
        } finally {
            setLoading(false);
        }
    };

    const steps = [
        { id: 1, label: "Dossier Sportif", icon: User },
        { id: 2, label: "Gestion Financière", icon: CreditCard },
        { id: 3, label: "Validation Finale", icon: ShieldCheck },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-10 pb-20">
            {/* Indicateur de Progression Elite */}
            <div className="flex items-center justify-between px-12 py-8 bg-[#111C2E] rounded-[40px] border border-white/5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-white/5" />
                <div 
                    className="absolute top-0 left-0 h-1.5 bg-primary transition-all duration-700 ease-in-out shadow-[0_0_15px_rgba(184,243,74,0.5)]" 
                    style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
                />
                
                {steps.map((s, idx) => (
                    <div key={s.id} className="flex flex-col items-center gap-4 z-10 relative">
                        <div className={cn(
                            "h-16 w-16 rounded-[22px] flex items-center justify-center transition-all duration-500 border-2",
                            step === s.id ? "bg-primary border-primary text-[#0B1220] shadow-[0_0_25px_rgba(184,243,74,0.4)] scale-110" : 
                            step > s.id ? "bg-[#B8F34A]/10 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-slate-500"
                        )}>
                            {step > s.id ? <Check className="h-7 w-7" /> : <s.icon className="h-7 w-7" />}
                        </div>
                        <div className="flex flex-col items-center">
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-[0.3em] mb-1">Étape 0{s.id}</span>
                            <span className={cn(
                                "text-[10px] font-black uppercase tracking-widest text-center",
                                step === s.id ? "text-white" : "text-slate-500"
                            )}>{s.label}</span>
                        </div>
                    </div>
                ))}
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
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
                <div className="fixed inset-0 bg-[#0B1220]/90 backdrop-blur-md z-[200] flex flex-col items-center justify-center">
                    <Loader2 className="h-20 w-20 animate-spin text-primary mb-8" />
                    <h2 className="text-2xl font-black uppercase tracking-tighter italic text-white">Sécurisation des données financières...</h2>
                    <p className="text-[#64748B] font-bold text-xs uppercase tracking-widest mt-4">Veuillez ne pas fermer cette fenêtre</p>
                </div>
            )}
        </div>
    );
}
