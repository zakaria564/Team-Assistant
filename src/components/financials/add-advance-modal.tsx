"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, User, Wallet, Info, Users, ClipboardList, Search, CheckCircle2, HandCoins } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getNextSequence } from "@/lib/sequences";

export function AddAdvanceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [beneficiaryType, setBeneficiaryType] = useState<'player' | 'coach'>('player');
    const [players, setPlayers] = useState<any[]>([]);
    const [coaches, setCoaches] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [form, setForm] = useState({
        beneficiaryId: "",
        amount: "",
        reason: "",
        method: "Espèces",
        date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        if (!isOpen || !user) return;
        const fetchData = async () => {
            setLoadingData(true);
            try {
                const [pSnap, cSnap] = await Promise.all([
                    getDocs(query(collection(db, "players"), where("userId", "==", user.uid))),
                    getDocs(query(collection(db, "coaches"), where("userId", "==", user.uid)))
                ]);
                
                setPlayers(pSnap.docs.map(d => ({ 
                    id: d.id, 
                    name: `${d.data().firstName} ${d.data().name}`,
                    category: d.data().category,
                    type: 'player' 
                })).sort((a,b) => a.name.localeCompare(b.name)));
                
                setCoaches(cSnap.docs.map(d => ({ 
                    id: d.id, 
                    name: d.data().name, 
                    category: d.data().specialty || 'Staff',
                    type: 'coach' 
                })).sort((a,b) => a.name.localeCompare(b.name)));
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, [isOpen, user]);

    const currentBeneficiaries = beneficiaryType === 'player' ? players : coaches;
    
    const filteredBeneficiaries = useMemo(() => {
        return currentBeneficiaries.filter(m => 
            m.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [currentBeneficiaries, searchTerm]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !form.beneficiaryId || !form.amount) return;
        
        setLoading(true);
        const beneficiary = currentBeneficiaries.find(b => b.id === form.beneficiaryId);
        
        try {
            await runTransaction(db, async (transaction) => {
                const reference = await getNextSequence(transaction, user.uid, 'ADV');
                const advanceRef = doc(collection(db, "advances"));
                
                transaction.set(advanceRef, {
                    userId: user.uid,
                    beneficiaryId: form.beneficiaryId,
                    beneficiaryName: beneficiary.name,
                    beneficiaryType: beneficiaryType,
                    amount: parseFloat(form.amount),
                    repaidAmount: 0,
                    reason: form.reason,
                    method: form.method,
                    date: new Date(form.date),
                    status: "En attente de validation",
                    reference: reference,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            });

            toast({ title: "Demande d'avance enregistrée" });
            setForm({ beneficiaryId: "", amount: "", reason: "", method: "Espèces", date: new Date().toISOString().split('T')[0] });
            setSearchTerm("");
            onClose();
        } catch (e) { 
            console.error(e);
            toast({ variant: "destructive", title: "Erreur lors de l'enregistrement" }); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-5xl flex flex-col h-[90vh] max-h-[95vh]" hideCloseButton>
                <div className="bg-primary p-6 md:p-10 text-[#0B1220] shrink-0 border-b border-[#0B122020]">
                    <DialogHeader>
                        <div className="flex items-center gap-4 mb-2">
                            <div className="h-10 w-10 rounded-xl bg-black/10 flex items-center justify-center">
                                <HandCoins className="h-6 w-6 text-black" />
                            </div>
                            <DialogTitle className="text-xl md:text-3xl font-black uppercase italic tracking-tighter">Octroyer une Avance</DialogTitle>
                        </div>
                        <DialogDescription className="text-[#0B122080] font-bold">Enregistrement d'un débours financier technique.</DialogDescription>
                    </DialogHeader>
                </div>

                <ScrollArea className="flex-1">
                    <form id="advance-form" onSubmit={handleSubmit} className="p-6 md:p-10 space-y-8 md:space-y-10">
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Étape 01 : Type de Bénéficiaire</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBeneficiaryType('player');
                                        setForm(prev => ({ ...prev, beneficiaryId: "" }));
                                        setSearchTerm("");
                                    }}
                                    className={cn(
                                        "h-14 rounded-2xl flex items-center justify-center gap-3 border-2 transition-all font-black uppercase text-[10px] tracking-widest",
                                        beneficiaryType === 'player' ? "bg-primary border-primary text-black shadow-lg shadow-primary/20" : "bg-background border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <Users className="h-5 w-5" /> JOUEURS
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBeneficiaryType('coach');
                                        setForm(prev => ({ ...prev, beneficiaryId: "" }));
                                        setSearchTerm("");
                                    }}
                                    className={cn(
                                        "h-14 rounded-2xl flex items-center justify-center gap-3 border-2 transition-all font-black uppercase text-[10px] tracking-widest",
                                        beneficiaryType === 'coach' ? "bg-primary border-primary text-black shadow-lg shadow-primary/20" : "bg-background border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <ClipboardList className="h-5 w-5" /> ENTRAÎNEURS
                                </button>
                            </div>
                        </div>

                        <div className="space-y-8">
                             <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Étape 02 : Détails du débours</Label>
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Bénéficiaire au sein du club</Label>
                                        <div className="relative mb-2">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input 
                                                placeholder="Rechercher par nom..." 
                                                className="pl-9 h-11 text-xs bg-background border-border rounded-xl font-bold"
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                            />
                                        </div>
                                        <ScrollArea className="h-80 border-2 border-border rounded-[24px] p-2 bg-muted/20 shadow-inner">
                                            <div className="space-y-1">
                                                {loadingData ? (
                                                    <div className="flex items-center justify-center p-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                                                ) : filteredBeneficiaries.length > 0 ? (
                                                    filteredBeneficiaries.map(m => (
                                                        <div 
                                                            key={m.id} 
                                                            onClick={() => setForm({...form, beneficiaryId: m.id})}
                                                            className={cn(
                                                                "p-3.5 rounded-xl cursor-pointer transition-all flex items-center justify-between group",
                                                                form.beneficiaryId === m.id ? "bg-primary text-black shadow-md" : "hover:bg-background border border-transparent hover:border-border"
                                                            )}
                                                        >
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="text-xs font-black uppercase tracking-tight truncate pr-2">{m.name}</span>
                                                                <span className="text-[8px] font-bold opacity-60 uppercase tracking-widest">{m.category}</span>
                                                            </div>
                                                            {form.beneficiaryId === m.id && <CheckCircle2 className="h-4 w-4" />}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <p className="text-[10px] font-black text-center text-muted-foreground uppercase italic py-10 opacity-30 tracking-widest">Aucun membre trouvé</p>
                                                )}
                                            </div>
                                        </ScrollArea>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Montant de l'avance (DH)</Label>
                                        <Input 
                                            type="number" 
                                            required
                                            className="h-14 bg-background border-border rounded-xl font-black text-2xl text-foreground shadow-sm"
                                            value={form.amount}
                                            onChange={(e) => setForm({...form, amount: e.target.value})}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif de l'opération</Label>
                                        <Input 
                                            required
                                            placeholder="Ex: Frais de transport, équipement..."
                                            className="h-12 bg-background border-border rounded-xl font-bold"
                                            value={form.reason}
                                            onChange={(e) => setForm({...form, reason: e.target.value})}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                            <Input 
                                                type="date"
                                                className="h-12 bg-background border-border rounded-xl font-bold text-xs"
                                                value={form.date}
                                                onChange={(e) => setForm({...form, date: e.target.value})}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Mode</Label>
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

                                    <div className="flex items-start gap-3 p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20 mt-4">
                                        <Info className="h-5 w-5 text-amber-600 shrink-0" />
                                        <p className="text-[9px] md:text-[10px] font-bold text-amber-700 uppercase leading-relaxed">
                                            L'opération sera enregistrée comme "En attente" et devra être validée par la direction pour être comptabilisée.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </form>
                </ScrollArea>

                <div className="p-6 md:p-10 bg-muted/30 border-t border-border flex gap-4 shrink-0">
                    <Button type="button" variant="ghost" onClick={onClose} className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px] tracking-widest border-2">Annuler</Button>
                    <Button 
                        type="submit" 
                        form="advance-form"
                        disabled={loading || !form.beneficiaryId || !form.amount} 
                        className="flex-[2] bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 font-black uppercase text-[10px] tracking-widest shadow-xl active:scale-95 transition-all"
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5" /> : "Finaliser l'enregistrement"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
