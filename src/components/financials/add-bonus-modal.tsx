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
import { Loader2, Users, Trophy, Info, X, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const BONUS_TYPES = [
    "Prime de victoire",
    "Prime de match nul",
    "Prime de performance",
    "Prime de meilleur joueur",
    "Prime de meilleure joueuse",
    "Prime de meilleur buteur",
    "Prime de meilleure buteuse",
    "Prime de qualification",
    "Prime de tournoi",
    "Prime exceptionnelle",
    "Prime collective",
    "Prime de participation"
];

export function AddBonusModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [members, setMembers] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [form, setForm] = useState({
        name: "",
        type: "Prime de victoire",
        amount: "",
        reason: "",
        date: new Date().toISOString().split('T')[0],
        beneficiaryIds: [] as string[]
    });

    useEffect(() => {
        if (!isOpen || !user) return;
        const fetchMembers = async () => {
            setLoadingData(true);
            const [pSnap, cSnap] = await Promise.all([
                getDocs(query(collection(db, "players"), where("userId", "==", user.uid))),
                getDocs(query(collection(db, "coaches"), where("userId", "==", user.uid)))
            ]);
            
            const players = pSnap.docs.map(d => ({ id: d.id, name: `${d.data().firstName} ${d.data().name}`, category: d.data().category, type: 'player' }));
            const coaches = cSnap.docs.map(d => ({ id: d.id, name: d.data().name, category: d.data().category, type: 'coach' }));
            
            setMembers([...players, ...coaches].sort((a,b) => a.name.localeCompare(b.name)));
            setLoadingData(false);
        };
        fetchMembers();
    }, [isOpen, user]);

    const toggleBeneficiary = (id: string) => {
        setForm(prev => {
            const ids = prev.beneficiaryIds.includes(id) 
                ? prev.beneficiaryIds.filter(i => i !== id) 
                : [...prev.beneficiaryIds, id];
            return { ...prev, beneficiaryIds: ids };
        });
    };

    const filteredMembers = members.filter(m => 
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.category?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || form.beneficiaryIds.length === 0 || !form.amount) return;
        
        setLoading(true);
        try {
            await addDoc(collection(db, "bonuses"), {
                userId: user.uid,
                name: form.name || form.type,
                type: form.type,
                amount: parseFloat(form.amount),
                paidAmount: 0,
                reason: form.reason,
                date: new Date(form.date),
                beneficiaryIds: form.beneficiaryIds,
                status: "En attente de validation",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            toast({ title: "Prime enregistrée" });
            onClose();
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); }
        finally { setLoading(false); }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-3xl">
                <div className="bg-primary p-10 text-[#0B1220]">
                    <DialogHeader>
                        <DialogTitle className="text-3xl font-black uppercase italic tracking-tighter">Attribuer une Prime</DialogTitle>
                        <DialogDescription className="text-[#0B122080] font-bold">Récompense de performance collective ou individuelle.</DialogDescription>
                    </DialogHeader>
                </div>
                <form onSubmit={handleSubmit} className="p-10 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Nature de la Prime</Label>
                                <Select onValueChange={(v) => setForm({...form, type: v})} value={form.type}>
                                    <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {BONUS_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Nom / Référence</Label>
                                <Input 
                                    placeholder="Ex: Victoire contre AS FAR"
                                    className="h-12 bg-background border-border rounded-xl font-bold"
                                    value={form.name}
                                    onChange={(e) => setForm({...form, name: e.target.value})}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-500">Montant Global (DH)</Label>
                                    <Input 
                                        type="number" 
                                        required
                                        className="h-12 bg-background border-border rounded-xl font-black"
                                        value={form.amount}
                                        onChange={(e) => setForm({...form, amount: e.target.value})}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                    <Input 
                                        type="date"
                                        className="h-12 bg-background border-border rounded-xl font-bold"
                                        value={form.date}
                                        onChange={(e) => setForm({...form, date: e.target.value})}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-slate-500 flex justify-between items-center">
                                Bénéficiaires ({form.beneficiaryIds.length})
                                {form.beneficiaryIds.length > 0 && <Button type="button" variant="link" onClick={() => setForm({...form, beneficiaryIds: []})} className="h-auto p-0 text-red-500 text-[9px] font-black uppercase">Vider</Button>}
                            </Label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input 
                                    placeholder="Filtrer effectif..." 
                                    className="pl-9 h-10 text-[10px] bg-background border-border rounded-xl"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <ScrollArea className="h-[200px] border border-border rounded-2xl bg-muted/20 p-2">
                                <div className="space-y-1">
                                    {filteredMembers.map(m => (
                                        <div 
                                            key={m.id} 
                                            onClick={() => toggleBeneficiary(m.id)}
                                            className={cn(
                                                "p-2 rounded-xl cursor-pointer transition-all flex items-center justify-between text-[10px] font-bold",
                                                form.beneficiaryIds.includes(m.id) ? "bg-primary text-black" : "hover:bg-muted"
                                            )}
                                        >
                                            <span className="truncate pr-2">{m.name}</span>
                                            <Badge variant="outline" className="text-[7px] border-black/10">{m.category}</Badge>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px]">Annuler</Button>
                        <Button type="submit" disabled={loading || form.beneficiaryIds.length === 0} className="flex-[2] bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 font-black uppercase text-[10px] shadow-xl">
                            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : `Enregistrer pour ${form.beneficiaryIds.length} membre(s)`}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}