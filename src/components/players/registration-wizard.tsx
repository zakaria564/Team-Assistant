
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
        // PROTECTION ANTI-DOUBLONS : Vérification Nom + Prénom + Date de Naissance
        if (!user) return;
        setLoading(true);
        try {
            // Uniquement si c'est une nouvelle inscription (pas une modification d'un brouillon local)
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
                // Un doublon potentiel a été trouvé (Même enfant, pas juste même famille)
                setDuplicateFound(data);
                setLoading(false);
                return;
            }
            
            // Aucun doublon -> passage à l'étape suivante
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
        // L'utilisateur confirme qu'il souhaite continuer malgré le doublon potentiel (cas rare d'homonymes parfaits)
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
            
            // TRANSACTION FIRESTORE : Garantit l'atomicité et l'unicité des numéros
            const result = await runTransaction(db, async (transaction) => {
                // 1. GESTION DES COMPTEURS (Numérotation Automatique)
                const countersRef = doc(db, "clubs", user.uid, "internal", "counters");
                const countersSnap = await transaction.get(countersRef);
                
                let playerSeq = 1;
                let regSeq = 1;
                
                if (countersSnap.exists()) {
                    const data = countersSnap.data();
                    playerSeq = (data.playerCount || 0) + 1;
                    regSeq = (data.regCount || 0) + 1;
                }
                
                // Mise à jour sécurisée des compteurs
                transaction.set(countersRef, { 
                    playerCount: playerSeq, 
                    regCount: regSeq,
                    lastUpdated: serverTimestamp() 
                }, { merge: true });

                const professionalId = `JOU-${playerSeq.toString().padStart(4, '0')}`;
                const registrationRef = `INS-${currentYear}-${regSeq.toString().padStart(4, '0')}`;

                // 2. GESTION DU TUTEUR (Multi-enfants autorisés)
                let finalGuardianId = playerData.guardianId;
                let finalGuardianPhone = "";
                
                if (!finalGuardianId) {
                    // Création d'un nouveau tuteur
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
                    // Utilisation d'un tuteur existant
                    finalGuardianPhone = playerData.guardianPhone || "";
                    // On met à jour les infos du tuteur au cas où elles auraient changé (téléphone, etc.)
                    const guardianRef = doc(db, "guardians", finalGuardianId);
                    transaction.update(guardianRef, {
                        phone: finalGuardianPhone,
                        whatsapp: playerData.guardianWhatsapp || "",
                        updatedAt: serverTimestamp()
                    });
                }

                // 3. CRÉATION DU JOUEUR (Dossier Sportif)
                const playerRef = doc(collection(db, "players"));
                const { 
                    guardianFirstName, guardianLastName, guardianCin, guardianPhone, 
                    guardianWhatsapp, guardianEmail, guardianAddress, ...sanitizedPlayerData 
                } = playerData;

                transaction.set(playerRef, {
                    ...sanitizedPlayerData,
                    userId: user.uid,
                    guardianId: finalGuardianId,
                    tutorPhone: finalGuardianPhone,
                    createdAt: serverTimestamp(),
                    status: "Actif",
                    professionalId: professionalId,
                    lastRegistrationRef: registrationRef,
                    registrationDate: sanitizedPlayerData.registrationDate || format(new Date(), "dd/MM/yyyy")
                });

                // 4. CRÉATION DES PAIEMENTS (Dossier Financier)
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

                // 5. NOTIFICATION D'INSCRIPTION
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
        } catch (e) {
            console.error("Transaction Error:", e);
            toast({ variant: "destructive", title: "Erreur de sécurité", description: "L'opération a été annulée. Vérifiez votre connexion." });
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
        <div className="max-w-6xl mx-auto space-y-10 pb-20">
            {/* Barre de progression Elite */}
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
                    <h2 className="text-2xl font-black uppercase tracking-tighter italic text-white text-center">Sécurisation du dossier...</h2>
                    <p className="text-[#64748B] font-bold text-xs uppercase tracking-widest mt-4">Vérification de l'intégrité et synchronisation</p>
                </div>
            )}

            {/* ALERTE DOUBLON JOUEUR */}
            <AlertDialog open={!!duplicateFound} onOpenChange={() => setDuplicateFound(null)}>
                <AlertDialogContent className="bg-[#111C2E] border-white/5 rounded-[32px] p-8 shadow-2xl">
                    <AlertDialogHeader>
                        <div className="flex items-center gap-4 text-orange-500 mb-4">
                            <AlertTriangle className="h-10 w-10" />
                            <AlertDialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-white leading-none">Doublon Détecté</AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-slate-400 font-bold leading-relaxed text-base">
                            Un athlète nommé <span className="text-white font-black">{duplicateFound?.firstName} {duplicateFound?.name}</span> avec la même date de naissance semble déjà exister.
                            <br /><br />
                            S'il s'agit bien d'une nouvelle inscription (homonyme parfait), cliquez sur **Continuer**. Sinon, annulez pour vérifier vos dossiers existants.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-10 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl px-8 font-black uppercase tracking-widest text-[10px] bg-white/5 text-white border-none hover:bg-white/10">Vérifier les dossiers</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmDuplicate} className="h-14 rounded-2xl px-10 font-black uppercase tracking-widest text-[10px] bg-orange-600 hover:bg-orange-700 text-white border-none shadow-xl shadow-orange-500/20">Continuer l'inscription</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
