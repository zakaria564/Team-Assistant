"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AddPlayerForm } from "./add-player-form";
import { RegistrationFinancialStep } from "./registration-financial-step";
import { RegistrationConfirmationStep } from "./registration-confirmation-step";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, User, CreditCard, ShieldCheck, Loader2, AlertTriangle } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { doc, getDoc, collection, serverTimestamp, runTransaction, query, where, getDocs, limit } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { uploadBase64Image } from "@/lib/storage-utils";

type Step = 1 | 2 | 3;

export function RegistrationWizard() {
    const [user] = useAuthState(auth);
    const [step, setStep] = useState<Step>(1);
    const [playerData, setPlayerData] = useState<any>(null);
    const [financialData, setFinancialData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [clubSettings, setClubSettings] = useState<any>(null);
    const [duplicateFound, setDuplicateFound] = useState<any>(null);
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

    const handleStep1Submit = async (data: any) => {
        if (!user) return;
        setLoading(true);
        try {
            const q = query(
                collection(db, "players"),
                where("userId", "==", user.uid),
                where("name", "==", data.name),
                where("firstName", "==", data.firstName),
                where("birthDate", "==", data.birthDate),
                limit(1)
            );
            const snap = await getDocs(q);
            
            if (!snap.empty) {
                setDuplicateFound(data);
                setLoading(false);
                return;
            }
            
            setPlayerData(data);
            setStep(2);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur de vérification", description: "Le système de sécurité n'a pas pu vérifier les doublons." });
        } finally {
            setLoading(false);
        }
    };

    const handleConfirmDuplicate = () => {
        setPlayerData(duplicateFound);
        setDuplicateFound(null);
        setStep(2);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleStep2Submit = (data: any) => {
        setFinancialData(data);
        setStep(3);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleFinalConfirm = async () => {
        if (!user || !playerData || !financialData || loading) return;
        setLoading(true);
        try {
            const currentYear = new Date().getFullYear().toString();
            
            // 1. First, upload the photo to Storage if it's a data URL
            let finalPhotoUrl = playerData.photoUrl;
            if (finalPhotoUrl && finalPhotoUrl.startsWith('data:image')) {
                const tempId = Math.random().toString(36).substring(7);
                const path = `users/${user.uid}/players/new_${tempId}_${Date.now()}.jpg`;
                finalPhotoUrl = await uploadBase64Image(playerData.photoUrl, path);
            }

            // 2. Start Firestore transaction
            const result = await runTransaction(db, async (transaction) => {
                const countersRef = doc(db, "clubs", user.uid, "internal", "counters");
                const countersSnap = await transaction.get(countersRef);
                
                let playerSeq = 1;
                let regSeq = 1;
                
                if (countersSnap.exists()) {
                    const data = countersSnap.data();
                    playerSeq = (data.playerCount || 0) + 1;
                    regSeq = (data.regCount || 0) + 1;
                }
                
                transaction.set(countersRef, { 
                    playerCount: playerSeq, 
                    regCount: regSeq,
                    lastUpdated: serverTimestamp() 
                }, { merge: true });

                const professionalId = `JOU-${playerSeq.toString().padStart(4, '0')}`;
                const registrationRef = `INS-${currentYear}-${regSeq.toString().padStart(4, '0')}`;

                let finalGuardianId = playerData.guardianId;
                let finalGuardianPhone = "";
                
                if (!finalGuardianId) {
                    const guardianRef = doc(collection(db, "guardians"));
                    finalGuardianId = guardianRef.id;
                    finalGuardianPhone = playerData.guardianPhone || "";
                    transaction.set(guardianRef, {
                        userId: user.uid,
                        firstName: playerData.guardianFirstName || "",
                        lastName: playerData.guardianLastName || "",
                        cin: playerData.guardianCin || "",
                        phone: finalGuardianPhone,
                        whatsapp: playerData.guardianWhatsapp || "",
                        email: playerData.guardianEmail || "",
                        address: playerData.guardianAddress || "",
                        createdAt: serverTimestamp(),
                    });
                } else {
                    finalGuardianPhone = playerData.guardianPhone || "";
                    const guardianRef = doc(db, "guardians", finalGuardianId);
                    transaction.update(guardianRef, {
                        phone: finalGuardianPhone,
                        whatsapp: playerData.guardianWhatsapp || "",
                        updatedAt: serverTimestamp()
                    });
                }

                const playerRef = doc(collection(db, "players"));
                const { 
                    guardianFirstName, guardianLastName, guardianCin, guardianPhone, 
                    guardianWhatsapp, guardianEmail, guardianAddress, ...sanitizedPlayerData 
                } = playerData;

                transaction.set(playerRef, {
                    ...sanitizedPlayerData,
                    photoUrl: finalPhotoUrl, // Store the uploaded URL, not the base64
                    userId: user.uid,
                    guardianId: finalGuardianId,
                    tutorPhone: finalGuardianPhone,
                    createdAt: serverTimestamp(),
                    status: "Actif",
                    professionalId: professionalId,
                    lastRegistrationRef: registrationRef,
                    registrationDate: sanitizedPlayerData.registrationDate || format(new Date(), "dd/MM/yyyy")
                });

                const createPayment = (type: 'registration' | 'monthly', data: any, desc: string) => {
                    const total = parseFloat(data.total || 0);
                    if (total > 0) {
                        const payRef = doc(collection(db, "payments"));
                        const transId = Math.random().toString(36).substring(7);
                        const trans = parseFloat(data.paid || 0) > 0 ? [{
                            id: transId,
                            amount: parseFloat(data.paid),
                            date: new Date(),
                            method: data.method
                        }] : [];

                        transaction.set(payRef, {
                            userId: user.uid,
                            playerId: playerRef.id,
                            description: desc,
                            registrationRef: registrationRef,
                            totalAmount: total,
                            status: data.status,
                            transactions: trans,
                            createdAt: serverTimestamp(),
                            updatedAt: serverTimestamp(),
                            type: type
                        });
                    }
                };

                createPayment('registration', financialData.regFee, "Frais d'Adhésion Annuelle");
                createPayment('monthly', financialData.monthFee, `Cotisation ${financialData.monthFee.month} ${financialData.monthFee.year}`);

                const notifRef = doc(collection(db, "notifications"));
                transaction.set(notifRef, {
                    userId: user.uid,
                    title: "Nouvel Athlète Enregistré",
                    message: `${playerData.firstName} ${playerData.name} est maintenant actif. ID : ${professionalId}`,
                    type: "success",
                    category: "player",
                    link: `/dashboard/players/${playerRef.id}`,
                    read: false,
                    createdAt: serverTimestamp()
                });

                return { finalGuardianId };
            });
            
            toast({ title: "Inscription validée", description: "L'athlète et son dossier financier sont créés." });
            router.push(`/dashboard/families/${result.finalGuardianId}`);
        } catch (e: any) {
            console.error("Transaction Error:", e);
            toast({ variant: "destructive", title: "Erreur d'inscription", description: e.message || "L'opération a été annulée par le système." });
        } finally {
            setLoading(false);
        }
    };

    const steps = [
        { id: 1, label: "Athlète & Tuteur", icon: User },
        { id: 2, label: "Gestion Financière", icon: CreditCard },
        { id: 3, label: "Validation Finale", icon: ShieldCheck },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-6 md:space-y-10 pb-10">
            {/* Barre de progression adaptative */}
            <div className="flex items-center justify-between px-6 md:px-12 py-6 md:py-8 bg-card rounded-2xl md:rounded-[40px] border border-border shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-muted" />
                <div 
                    className="absolute top-0 left-0 h-1 bg-primary transition-all duration-700 ease-in-out shadow-[0_0_15px_rgba(184,243,74,0.5)]" 
                    style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
                />
                
                {steps.map((s, idx) => (
                    <div key={s.id} className="flex flex-col items-center gap-2 md:gap-4 z-10 relative">
                        <div className={cn(
                            "h-10 w-10 md:h-16 md:w-16 rounded-xl md:rounded-[22px] flex items-center justify-center transition-all duration-500 border-2",
                            step === s.id ? "bg-primary border-primary text-primary-foreground shadow-lg scale-110" : 
                            step > s.id ? "bg-primary/10 border-primary/40 text-primary" : "bg-muted border-border text-muted-foreground"
                        )}>
                            {step > s.id ? <Check className="h-5 w-5 md:h-7 md:w-7" /> : <s.icon className="h-5 w-5 md:h-7 md:w-7" />}
                        </div>
                        <div className="flex flex-col items-center">
                            <span className="text-[6px] md:text-[8px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-0.5">Étape 0{s.id}</span>
                            <span className={cn(
                                "text-[7px] md:text-[10px] font-black uppercase tracking-widest text-center",
                                step === s.id ? "text-foreground" : "text-muted-foreground"
                            )}>{s.label}</span>
                        </div>
                    </div>
                ))}
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
                {step === 1 && (
                    <Card className="border-none shadow-2xl bg-card rounded-3xl md:rounded-[48px] overflow-hidden">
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
                <div className="fixed inset-0 bg-background/90 backdrop-blur-md z-[200] flex flex-col items-center justify-center">
                    <Loader2 className="h-16 w-16 animate-spin text-primary mb-6" />
                    <h2 className="text-xl md:text-2xl font-black uppercase tracking-tighter italic text-foreground text-center">Sécurisation du dossier...</h2>
                </div>
            )}

            <AlertDialog open={!!duplicateFound} onOpenChange={() => setDuplicateFound(null)}>
                <AlertDialogContent className="bg-card border-border rounded-3xl p-6 md:p-8 shadow-2xl">
                    <AlertDialogHeader>
                        <div className="flex items-center gap-3 text-orange-500 mb-2">
                            <AlertTriangle className="h-8 w-8" />
                            <AlertDialogTitle className="text-xl md:text-2xl font-black uppercase italic tracking-tighter text-foreground leading-none">Doublon Détecté</AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-muted-foreground font-bold leading-relaxed text-sm md:text-base">
                            Un athlète nommé <span className="text-foreground font-black">{duplicateFound?.firstName} {duplicateFound?.name}</span> avec la même date de naissance semble déjà exister.
                            <br /><br />
                            S'il s'agit bien d'une nouvelle inscription, cliquez sur **Continuer**.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-6 md:mt-10 gap-2 md:gap-4">
                        <AlertDialogCancel className="h-12 md:h-14 rounded-xl md:rounded-2xl px-6 md:px-8 font-black uppercase tracking-widest text-[10px] bg-secondary text-foreground border-none">Vérifier</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmDuplicate} className="h-12 md:h-14 rounded-xl md:rounded-2xl px-8 md:px-10 font-black uppercase tracking-widest text-[10px] bg-orange-600 hover:bg-orange-700 text-white border-none">Continuer</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}