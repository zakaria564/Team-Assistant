
"use client";

import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, History, TrendingDown } from "lucide-react";
import { getNextSequence } from "@/lib/sequences";

export function RepaymentModal({ advance, isOpen, onClose }: { advance: any; isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [amount, setAmount] = useState("");
    const [method, setMethod] = useState("Espèces");

    const remaining = advance.amount - (advance.repaidAmount || 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const repaidVal = parseFloat(amount);
        if (!user || !repaidVal || repaidVal <= 0) return;
        if (repaidVal > remaining) {
            toast({ variant: "destructive", title: "Montant excessif", description: `Le solde restant est de ${remaining} DH.` });
            return;
        }

        setLoading(true);
        try {
            await runTransaction(db, async (transaction) => {
                const reference = await getNextSequence(transaction, user.uid, 'REM');
                const advanceRef = doc(db, "advances", advance.id);
                const movementRef = doc(collection(db, "financialMovements"));
                
                const newRepaidAmount = (advance.repaidAmount || 0) + repaidVal;
                const newStatus = newRepaidAmount >= advance.amount ? "Remboursée" : "Partiellement remboursée";

                transaction.update(advanceRef, {
                    repaidAmount: newRepaidAmount,
                    status: newStatus,
                    updatedAt: serverTimestamp()
                });

                transaction.set(movementRef, {
                    userId: user.uid,
                    relatedId: advance.id,
                    beneficiaryId: advance.beneficiaryId,
                    beneficiaryName: advance.beneficiaryName,
                    amount: repaidVal,
                    date: serverTimestamp(),
                    type: "repayment",
                    method: method,
                    reference: reference
                });
            });

            toast({ title: "Remboursement enregistré" });
            onClose();
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
        finally { setLoading(false); }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-lg">
                <div className="bg-accent p-8 text-white">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-black uppercase italic tracking-tighter">Enregistrer un Remboursement</DialogTitle>
                        <DialogDescription className="text-white/60 font-bold">Saisie de versement pour régularisation de l'avance.</DialogDescription>
                    </DialogHeader>
                </div>
                <form onSubmit={handleSubmit} className="p-8 space-y-8">
                    <div className="bg-muted/30 p-6 rounded-3xl border border-border space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-slate-500">Bénéficiaire</span>
                            <span className="text-sm font-black italic">{advance.beneficiaryName}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-slate-500">Solde restant</span>
                            <span className="text-xl font-black italic text-accent">{remaining} DH</span>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Montant remboursé (DH)</Label>
                            <Input 
                                type="number" 
                                required
                                autoFocus
                                className="h-14 bg-background border-2 border-accent/20 focus:border-accent rounded-2xl font-black text-2xl shadow-xl text-center"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Mode de paiement</Label>
                            <Select onValueChange={setMethod} value={method}>
                                <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {["Espèces", "Virement", "Chèque", "Autre"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px]">Fermer</Button>
                        <Button type="submit" disabled={loading} className="flex-[2] bg-accent hover:bg-[#17263A] text-white rounded-2xl h-14 font-black uppercase text-[10px] shadow-xl">
                            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : "Encaisser le versement"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
