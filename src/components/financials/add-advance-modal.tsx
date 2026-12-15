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
import { Loader2, Search, CheckCircle2, HandCoins, Users, ClipboardList, CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getNextSequence } from "@/lib/sequences";
import { Badge } from "@/components/ui/badge";

const PLAYER_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

export function AddAdvanceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [beneficiaryType, setBeneficiaryType] = useState<'player' | 'coach'>('player');
    const [players, setPlayers] = useState<any[]>([]);
    const [coaches, setCoaches] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");

    const [form, setForm] = useState({
        beneficiaryIds: [] as string[],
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
                    number: d.data().number
                })).sort((a,b) => a.name.localeCompare(b.name)));
                
                setCoaches(cSnap.docs.map(d => ({ 
                    id: d.id, 
                    name: d.data().name, 
                    category: d.data().specialty || 'Staff'
                })).sort((a,b) => a.name.localeCompare(b.name)));
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, [isOpen, user]);

    const currentList = beneficiaryType === 'player' ? players : coaches;
    
    const filteredMembers = useMemo(() => {
        return currentList.filter(m => {
            const matchesSearch = m.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = filterCategory === "all" || m.category === filterCategory;
            return matchesSearch && matchesCategory;
        });
    }, [currentList, searchTerm, filterCategory]);

    const toggleMember = (id: string) => {
        setForm(prev => ({
            ...prev,
            beneficiaryIds: prev.beneficiaryIds.includes(id) 
                ? prev.beneficiaryIds.filter(i => i !== id) 
                : [...prev.beneficiaryIds, id]
        }));
    };

    const handleSelectAll = () => {
        const filteredIds = filteredMembers.map(m => m.id);
        setForm(prev => ({
            ...prev,
            beneficiaryIds: Array.from(new Set([...prev.beneficiaryIds, ...filteredIds]))
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || form.beneficiaryIds.length === 0 || !form.amount) return;
        
        setLoading(true);
        try {
            await runTransaction(db, async (transaction) => {
                for (const bid of form.beneficiaryIds) {
                    const beneficiary = currentList.find(b => b.id === bid);
                    if (!beneficiary) continue;

                    const reference = await getNextSequence(transaction, user.uid, 'ADV');
                    const advanceRef = doc(collection(db, "advances"));
                    
                    transaction.set(advanceRef, {
                        userId: user.uid,
                        beneficiaryId: bid,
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
                }
            });

            toast({ title: "Opération réussie", description: "Les avances ont été enregistrées." });
            setForm({ beneficiaryIds: [], amount: "", reason: "", method: "Espèces", date: new Date().toISOString().split('T')[0] });
            onClose();
        } catch (e) { 
            console.error(e);
            toast({ variant: "destructive", title: "Erreur technique" }); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-5xl p-0 overflow-hidden border-none rounded-[32px] shadow-2xl bg-card flex flex-col h-[90vh]" hideCloseButton>
                {/* Header Professionnel */}
                <div className="bg-[#0B1220] p-6 md:p-8 text-white shrink-0 border-b border-primary/20">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/30">
                                <HandCoins className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <DialogTitle className="text-xl md:text-2xl font-black uppercase italic tracking-tighter">Octroyer une Avance</DialogTitle>
                                <DialogDescription className="text-slate-400 font-medium text-xs">Enregistrement des débours financiers pour le staff ou les joueurs.</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/10 text-white">
                            <Search className="h-5 w-5 rotate-45" />
                        </Button>
                    </div>
                </div>

                <ScrollArea className="flex-1">
                    <form id="advance-form" onSubmit={handleSubmit} className="p-6 md:p-10">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                            {/* Colonne 1 : Sélection des membres */}
                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                        <Users className="h-4 w-4" /> Sélection des Bénéficiaires
                                    </h4>
                                    <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">{form.beneficiaryIds.length} sélectionné(s)</Badge>
                                </div>

                                <div className="flex flex-col gap-4 bg-muted/30 p-6 rounded-[24px] border border-border">
                                    <div className="flex gap-2 p-1 bg-background rounded-xl border border-border">
                                        <button
                                            type="button"
                                            onClick={() => { setBeneficiaryType('player'); setForm(prev => ({...prev, beneficiaryIds: []})); }}
                                            className={cn("flex-1 h-10 rounded-lg font-black text-[10px] uppercase transition-all", beneficiaryType === 'player' ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted")}
                                        >JOUEURS</button>
                                        <button
                                            type="button"
                                            onClick={() => { setBeneficiaryType('coach'); setForm(prev => ({...prev, beneficiaryIds: []})); }}
                                            className={cn("flex-1 h-10 rounded-lg font-black text-[10px] uppercase transition-all", beneficiaryType === 'coach' ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted")}
                                        >STAFF</button>
                                    </div>

                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input placeholder="Rechercher..." className="pl-9 h-10 text-xs bg-background" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                        </div>
                                        {beneficiaryType === 'player' && (
                                            <Select value={filterCategory} onValueChange={setFilterCategory}>
                                                <SelectTrigger className="w-[140px] h-10 text-xs font-bold bg-background">
                                                    <SelectValue placeholder="Équipe" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">Toutes</SelectItem>
                                                    {PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    </div>

                                    <div className="flex justify-between items-center">
                                        <Button type="button" variant="link" onClick={handleSelectAll} className="h-auto p-0 text-[10px] font-black uppercase text-primary">Tout sélectionner ({filteredMembers.length})</Button>
                                        <Button type="button" variant="link" onClick={() => setForm(p => ({...p, beneficiaryIds: []}))} className="h-auto p-0 text-[10px] font-black uppercase text-red-500">Vider</Button>
                                    </div>

                                    <ScrollArea className="h-[350px] bg-background rounded-xl border border-border p-2">
                                        {loadingData ? (
                                            <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                                        ) : (
                                            <div className="space-y-1">
                                                {filteredMembers.map(m => (
                                                    <div 
                                                        key={m.id} 
                                                        onClick={() => toggleMember(m.id)}
                                                        className={cn(
                                                            "p-3 rounded-lg cursor-pointer transition-all flex items-center justify-between group",
                                                            form.beneficiaryIds.includes(m.id) ? "bg-primary/10 border border-primary/30" : "hover:bg-muted border border-transparent"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center font-black text-[10px] text-muted-foreground shrink-0 group-hover:bg-background transition-colors">
                                                                {m.number ? `#${m.number}` : m.name.charAt(0)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-black uppercase truncate">{m.name}</p>
                                                                <p className="text-[8px] font-bold text-muted-foreground uppercase">{m.category}</p>
                                                            </div>
                                                        </div>
                                                        {form.beneficiaryIds.includes(m.id) && <CheckSquare className="h-4 w-4 text-primary" />}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </ScrollArea>
                                </div>
                            </div>

                            {/* Colonne 2 : Détails Financiers */}
                            <div className="space-y-6">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                    <ClipboardList className="h-4 w-4" /> Paramètres de l'Opération
                                </h4>

                                <div className="bg-muted/30 p-8 rounded-[32px] border border-border space-y-8 shadow-inner">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Montant de l'avance (MAD)</Label>
                                        <div className="relative">
                                            <Input 
                                                type="number" 
                                                required
                                                placeholder="0.00"
                                                className="h-16 bg-background border-border rounded-2xl font-black text-3xl text-center text-primary shadow-lg"
                                                value={form.amount}
                                                onChange={e => setForm({...form, amount: e.target.value})}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif du débours</Label>
                                        <Input 
                                            required
                                            placeholder="Ex: Frais de déplacement..."
                                            className="h-12 bg-background border-border rounded-xl font-bold"
                                            value={form.reason}
                                            onChange={e => setForm({...form, reason: e.target.value})}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                            <Input 
                                                type="date"
                                                className="h-12 bg-background border-border rounded-xl font-bold text-xs"
                                                value={form.date}
                                                onChange={e => setForm({...form, date: e.target.value})}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Mode</Label>
                                            <Select onValueChange={v => setForm({...form, method: v})} value={form.method}>
                                                <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {["Espèces", "Virement", "Chèque", "Autre"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-6 bg-primary/5 rounded-[24px] border border-primary/20 flex gap-4">
                                    <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                                        <Badge className="bg-primary text-black h-6 w-6 p-0 flex items-center justify-center rounded-full text-[10px]">!</Badge>
                                    </div>
                                    <p className="text-[10px] font-medium text-slate-500 leading-relaxed uppercase">
                                        Une référence unique sera générée pour chaque bénéficiaire. L'opération nécessite une validation directionnelle.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </form>
                </ScrollArea>

                {/* Footer Fixe */}
                <div className="p-6 md:p-8 bg-muted/50 border-t border-border flex items-center justify-end gap-4 shrink-0">
                    <Button variant="ghost" onClick={onClose} className="h-12 px-8 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-background">Annuler</Button>
                    <Button 
                        form="advance-form"
                        type="submit" 
                        disabled={loading || form.beneficiaryIds.length === 0 || !form.amount}
                        className="h-14 px-12 bg-primary hover:bg-[#A7E635] text-black rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl transition-all hover:scale-[1.02] active:scale-95"
                    >
                        {loading ? <Loader2 className="h-5 w-5 animate-spin mr-3" /> : <CheckCircle2 className="h-5 w-5 mr-3" />}
                        Valider {form.beneficiaryIds.length} dossier(s)
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
