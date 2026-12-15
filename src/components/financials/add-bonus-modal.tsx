
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, serverTimestamp, runTransaction } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users, Trophy, Search, ClipboardList, CheckCircle2, Gift, CheckSquare, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { getNextSequence } from "@/lib/sequences";
import { Textarea } from "@/components/ui/textarea";

const BONUS_CATEGORIES = [
    { id: 'perf', label: 'Performance individuelle' },
    { id: 'goal', label: 'Buts marqués' },
    { id: 'victory', label: 'Victoire' },
    { id: 'motm', label: "Homme du match" },
    { id: 'att', label: 'Présence' },
    { id: 'extra', label: 'Exceptionnelle' }
];

const PLAYER_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

export function AddBonusModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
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
        name: "",
        categoryId: "",
        amount: "",
        description: "",
        date: new Date().toISOString().split('T')[0],
        beneficiaryIds: [] as string[]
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
                    ...d.data(),
                    fullName: `${d.data().firstName} ${d.data().name}`
                })).sort((a,b) => a.fullName.localeCompare(b.fullName)));
                
                setCoaches(cSnap.docs.map(d => ({ 
                    id: d.id, 
                    ...d.data(),
                    fullName: d.data().name
                })).sort((a,b) => a.fullName.localeCompare(b.fullName)));
            } catch (e) {} finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, [isOpen, user]);

    const currentList = beneficiaryType === 'player' ? players : coaches;

    const filteredMembers = useMemo(() => {
        return currentList.filter(m => {
            const nameMatch = m.fullName.toLowerCase().includes(searchTerm.toLowerCase());
            const catMatch = filterCategory === "all" || m.category === filterCategory;
            return nameMatch && catMatch;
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
        if (!user || form.beneficiaryIds.length === 0 || !form.amount || !form.categoryId) return;
        
        setLoading(true);
        const categoryLabel = BONUS_CATEGORIES.find(c => c.id === form.categoryId)?.label || "Prime";
        
        try {
            await runTransaction(db, async (transaction) => {
                for (const bid of form.beneficiaryIds) {
                    const reference = await getNextSequence(transaction, user.uid, 'PRI');
                    const bonusRef = doc(collection(db, "bonuses"));
                    
                    transaction.set(bonusRef, {
                        userId: user.uid,
                        name: form.name || `Prime ${categoryLabel}`,
                        beneficiaryType,
                        categoryId: form.categoryId,
                        categoryName: categoryLabel,
                        amount: parseFloat(form.amount),
                        paidAmount: 0,
                        description: form.description,
                        date: new Date(form.date),
                        beneficiaryIds: [bid],
                        status: "Validée",
                        reference: reference,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
            });
            toast({ title: "Primes enregistrées" });
            onClose();
        } catch (e) { 
            console.error(e); 
            toast({ variant: "destructive", title: "Erreur" }); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-5xl p-0 overflow-hidden border-none rounded-3xl shadow-2xl bg-card flex flex-col h-[85vh]" hideCloseButton>
                {/* Header Réduit */}
                <div className="bg-[#0B1220] p-3 md:p-4 text-white shrink-0 border-b border-white/5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Gift className="h-5 w-5 text-primary" />
                            <div>
                                <DialogTitle className="text-base md:text-lg font-black uppercase italic tracking-tighter">Attribuer une Prime</DialogTitle>
                                <DialogDescription className="text-slate-400 font-bold text-[9px] uppercase tracking-widest">Gratification technique ou sportive</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full h-8 w-8 hover:bg-white/10 text-white">
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <ScrollArea className="flex-1">
                    <form id="bonus-form" onSubmit={handleSubmit} className="p-6 md:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Section Bénéficiaire */}
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">01. CHOIX DU BÉNÉFICIAIRE</h4>
                                <Badge className="bg-primary text-black font-black text-[9px]">{form.beneficiaryIds.length} SÉLECTIONNÉ(S)</Badge>
                            </div>
                            
                            <div className="space-y-4">
                                <div className="flex gap-2 p-1 bg-muted rounded-xl border border-border">
                                    <button type="button" onClick={() => { setBeneficiaryType('player'); setForm(prev => ({...prev, beneficiaryIds: []})); }} className={cn("flex-1 h-9 rounded-lg font-black text-[9px] uppercase transition-all", beneficiaryType === 'player' ? "bg-primary text-black" : "text-muted-foreground")}>JOUEURS</button>
                                    <button type="button" onClick={() => { setBeneficiaryType('coach'); setForm(prev => ({...prev, beneficiaryIds: []})); }} className={cn("flex-1 h-9 rounded-lg font-black text-[9px] uppercase transition-all", beneficiaryType === 'coach' ? "bg-primary text-black" : "text-muted-foreground")}>STAFF</button>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                        <Input placeholder="Rechercher..." className="pl-9 h-10 text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                    </div>
                                    <Select value={filterCategory} onValueChange={setFilterCategory}>
                                        <SelectTrigger className="h-10 text-xs"><SelectValue placeholder="Catégorie" /></SelectTrigger>
                                        <SelectContent><SelectItem value="all">Toutes</SelectItem>{PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>

                                <ScrollArea className="h-[250px] bg-muted/30 rounded-2xl border border-border p-2">
                                    <div className="grid grid-cols-1 gap-1">
                                        {filteredMembers.map(m => (
                                            <div key={m.id} onClick={() => toggleMember(m.id)} className={cn("p-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between border-2", form.beneficiaryIds.includes(m.id) ? "bg-primary/10 border-primary/40" : "border-transparent hover:bg-muted")}>
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center font-black text-[10px]", form.beneficiaryIds.includes(m.id) ? "bg-primary text-black" : "bg-background text-muted-foreground")}>{m.fullName.charAt(0)}</div>
                                                    <div className="min-w-0"><p className="text-[11px] font-black uppercase truncate">{m.fullName}</p><p className="text-[8px] font-bold text-muted-foreground uppercase">{m.category}</p></div>
                                                </div>
                                                {form.beneficiaryIds.includes(m.id) && <CheckSquare className="h-4 w-4 text-primary" />}
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </div>
                        </div>

                        {/* Section Montant */}
                        <div className="space-y-6">
                            <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">02. DÉTAILS FINANCIERS</h4>
                            <div className="bg-muted/50 p-6 rounded-3xl border border-border space-y-5">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-500">Catégorie de Prime</Label>
                                    <Select onValueChange={v => setForm({...form, categoryId: v})} value={form.categoryId}>
                                        <SelectTrigger className="h-11 bg-background border-border rounded-xl font-bold text-xs"><SelectValue placeholder="Choisir..." /></SelectTrigger>
                                        <SelectContent>{BONUS_CATEGORIES.map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-500">Montant (DH)</Label>
                                    <Input type="number" required placeholder="0.00" className="h-12 bg-background border-border rounded-xl font-black text-xl text-primary text-center" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} />
                                </div>
                                <div className="grid grid-cols-1 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                        <Input type="date" className="h-11 bg-background border-border rounded-xl font-bold text-[10px]" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-500">Description</Label>
                                    <Textarea placeholder="Notes..." className="min-h-[60px] text-xs" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
                                </div>
                            </div>
                        </div>
                    </form>
                </ScrollArea>

                {/* Footer Réduit */}
                <div className="p-3 md:p-4 bg-muted border-t border-border flex items-center justify-end gap-3 shrink-0">
                    <Button variant="ghost" onClick={onClose} className="h-10 px-6 rounded-xl font-black uppercase text-[10px]">Annuler</Button>
                    <Button form="bonus-form" type="submit" disabled={loading || form.beneficiaryIds.length === 0 || !form.amount || !form.categoryId} className="h-11 px-10 bg-primary hover:bg-[#A7E635] text-black rounded-xl font-black uppercase text-[10px] shadow-xl">
                        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />} Attribuer
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
