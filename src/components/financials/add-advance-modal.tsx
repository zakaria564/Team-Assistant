
"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, User, Wallet, Info } from "lucide-react";

export function AddAdvanceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);

    const [form, setForm] = useState({
        beneficiaryId: "",
        amount: "",
        reason: "",
        method: "Espèces",
        date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        if (!isOpen || !user) return;
        const fetchBeneficiaries = async () => {
            setLoadingData(true);
            const [pSnap, cSnap] = await Promise.all([
                getDocs(query(collection(db, "players"), where("userId", "==", user.uid))),
                getDocs(query(collection(db, "coaches"), where("userId", "==", user.uid)))
            ]);
            
            const players = pSnap.docs.map(d => ({ id: d.id, name: `${d.data().firstName} ${d.data().name}`, type: 'player' }));
            const coaches = cSnap.docs.map(d => ({ id: d.id, name: d.data().name, type: 'coach' }));
            
            setBeneficiaries([...players, ...coaches].sort((a,b) => a.name.localeCompare(b.name)));
            setLoadingData(false);
        };
        fetchBeneficiaries();
    }, [isOpen, user]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !form.beneficiaryId || !form.amount) return;
        
        setLoading(true);
        const beneficiary = beneficiaries.find(b => b.id === form.beneficiaryId);
        
        try {
            await addDoc(collection(db, "advances"), {
                userId: user.uid,
                beneficiaryId: form.beneficiaryId,
                beneficiaryName: beneficiary.name,
                beneficiaryType: beneficiary.type,
                amount: parseFloat(form.amount),
                repaidAmount: 0,
                reason: form.reason,
                method: form.method,
                date: new Date(form.date),
                status: "En attente de validation",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            toast({ title: "Demande enregistrée" });
            onClose();
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
        finally { setLoading(false); }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-2xl">
                <div className="bg-primary p-10 text-[#0B1220]">
                    <DialogHeader>
                        <DialogTitle className="text-3xl font-black uppercase italic tracking-tighter">Octroyer une Avance</DialogTitle>
                        <DialogDescription className="text-[#0B122080] font-bold">Enregistrement d'un débours financier ponctuel.</DialogDescription>
                    </DialogHeader>
                </div>
                <form onSubmit={handleSubmit} className="p-10 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Bénéficiaire</Label>
                            <Select onValueChange={(v) => setForm({...form, beneficiaryId: v})} value={form.beneficiaryId}>
                                <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                    <SelectValue placeholder={loadingData ? "Chargement..." : "Choisir..."} />
                                </SelectTrigger>
                                <SelectContent>
                                    {beneficiaries.map(b => <SelectItem key={b.id} value={b.id}>{b.name} ({b.type})</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Montant (DH)</Label>
                            <Input 
                                type="number" 
                                required
                                className="h-12 bg-background border-border rounded-xl font-black text-lg"
                                value={form.amount}
                                onChange={(e) => setForm({...form, amount: e.target.value})}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif de l'avance</Label>
                        <Input 
                            required
                            className="h-12 bg-background border-border rounded-xl font-bold"
                            value={form.reason}
                            onChange={(e) => setForm({...form, reason: e.target.value})}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Date d'attribution</Label>
                            <Input 
                                type="date"
                                className="h-12 bg-background border-border rounded-xl font-bold"
                                value={form.date}
                                onChange={(e) => setForm({...form, date: e.target.value})}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Mode de versement</Label>
                            <Select onValueChange={(v) => setForm({...form, method: v})} value={form.method}>
                                <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {["Espèces", "Virement", "Chèque", "Autre"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-4 bg-muted/30 rounded-2xl border border-border">
                        <Info className="h-5 w-5 text-primary" />
                        <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">
                            L'avance sera soumise à validation avant d'apparaître comme accordée dans le bilan financier.
                        </p>
                    </div>

                    <div className="flex gap-4">
                        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px]">Annuler</Button>
                        <Button type="submit" disabled={loading} className="flex-[2] bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 font-black uppercase text-[10px] shadow-xl">
                            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : "Enregistrer la Demande"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
