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

const BONUS_PLAYER_CATEGORIES = [
    { id: 'perf', label: 'Prime de performance individuelle' },
    { id: 'goal', label: 'Prime de buts marqués' },
    { id: 'assist', label: 'Prime de passes décisives' },
    { id: 'victory', label: 'Prime de victoire' },
    { id: 'motm', label: "Prime d'homme du match" },
    { id: 'att', label: 'Prime de présence aux entraînements' },
    { id: 'fairplay', label: 'Prime de discipline et fair-play' },
    { id: 'prog', label: 'Prime de progression' },
    { id: 'comp', label: 'Prime de compétition et tournoi' },
    { id: 'extra', label: 'Prime exceptionnelle' }
];

const BONUS_COACH_CATEGORIES = [
    { id: 'victory', label: 'Prime de victoire' },
    { id: 'perf', label: 'Prime de performance sportive' },
    { id: 'obj', label: "Prime d'objectifs atteints" },
    { id: 'dev', label: 'Prime de développement des joueurs' },
    { id: 'train', label: 'Prime de formation' },
    { id: 'att', label: 'Prime de présence et d\'assiduité' },
    { id: 'comp', label: 'Prime de compétition' },
    { id: 'extra', label: 'Prime exceptionnelle' }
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

    const bonusCategories = beneficiaryType === 'player' ? BONUS_PLAYER_CATEGORIES : BONUS_COACH_CATEGORIES;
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
        const categoryName = bonusCategories.find(c => c.id === form.categoryId)?.label || "Prime";
        
        try {
            await runTransaction(db, async (transaction) => {
                for (const bid of form.beneficiaryIds) {
                    const reference = await getNextSequence(transaction, user.uid, 'PRI');
                    const bonusRef = doc(collection(db, "bonuses"));
                    
                    transaction.set(bonusRef, {
                        userId: user.uid,
                        name: form.name || categoryName,
                        beneficiaryType,
                        categoryId: form.categoryId,
                        categoryName,
                        amount: parseFloat(form.amount),
                        paidAmount: 0,
                        description: form.description,
                        date: new Date(form.date),
                        beneficiaryIds: [bid], // Individual bonus for each selected member
                        status: "En attente de validation",
                        reference: reference,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
            });
            toast({ title: "Prime attribuée", description: "Les dossiers sont en attente de validation." });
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
            <DialogContent className="max-w-7xl p-0 overflow-hidden border-none rounded-[32px] shadow-2xl bg-card flex flex-col h-[90vh] max-h-[95vh]" hideCloseButton>
                {/* Header Compact */}
                <div className="bg-[#0B1220] p-4 md:p-5 text-white shrink-0 border-b border-primary/20">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/30">
                                <Gift className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg md:text-xl font-black uppercase italic tracking-tighter">Attribuer une Prime</DialogTitle>
                                <DialogDescription className="text-slate-400 font-medium text-[10px]">Gratification pour performance exceptionnelle ou objectifs atteints.</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full h-8 w-8 hover:bg-white/10 text-white">
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <ScrollArea className="flex-1">
                    <form id="bonus-form" onSubmit={handleSubmit} className="p-6 md:p-8">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
                            {/* Configuration (Gauche) */}
                            <div className="lg:col-span-4 space-y-6">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                    <Trophy className="h-4 w-4" /> Détails de la Gratification
                                </h4>

                                <div className="bg-muted/30 p-6 rounded-[32px] border border-border space-y-6 shadow-inner">
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Nature du Bénéficiaire</Label>
                                        <div className="flex gap-2 p-1 bg-background rounded-xl border border-border">
                                            <button
                                                type="button"
                                                onClick={() => { setBeneficiaryType('player'); setForm(prev => ({...prev, beneficiaryIds: []})); }}
                                                className={cn("flex-1 h-9 rounded-lg font-black text-[9px] uppercase transition-all", beneficiaryType === 'player' ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted")}
                                            >ATHLÈTES</button>
                                            <button
                                                type="button"
                                                onClick={() => { setBeneficiaryType('coach'); setForm(prev => ({...prev, beneficiaryIds: []})); }}
                                                className={cn("flex-1 h-9 rounded-lg font-black text-[9px] uppercase transition-all", beneficiaryType === 'coach' ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted")}
                                            >STAFF</button>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Catégorie de Prime</Label>
                                        <Select onValueChange={v => setForm({...form, categoryId: v})} value={form.categoryId}>
                                            <SelectTrigger className="h-11 bg-background border-border rounded-xl font-bold text-xs"><SelectValue placeholder="Choisir la nature..." /></SelectTrigger>
                                            <SelectContent>{bonusCategories.map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Montant individuel (DH)</Label>
                                        <Input 
                                            type="number" 
                                            required
                                            placeholder="0.00"
                                            className="h-14 bg-background border-border rounded-2xl font-black text-2xl text-center text-primary shadow-lg"
                                            value={form.amount}
                                            onChange={e => setForm({...form, amount: e.target.value})}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Date d'attribution</Label>
                                            <Input type="date" className="h-11 bg-background border-border rounded-xl font-bold text-[10px]" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif / Description</Label>
                                        <Textarea 
                                            placeholder="Détails sur la performance..."
                                            className="min-h-[80px] bg-background border-border rounded-xl font-medium text-[11px]"
                                            value={form.description}
                                            onChange={e => setForm({...form, description: e.target.value})}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Sélection des membres (Droite) */}
                            <div className="lg:col-span-8 space-y-6">
                                <div className="flex items-center justify-between gap-4">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                        <Users className="h-4 w-4" /> Sélection des Bénéficiaires
                                    </h4>
                                    <Badge className="bg-primary text-black font-black text-[9px]">{form.beneficiaryIds.length} SÉLECTIONNÉ(S)</Badge>
                                </div>

                                <div className="bg-muted/30 p-6 rounded-[32px] border border-border space-y-4 shadow-inner h-full flex flex-col">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="relative col-span-1">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input placeholder="Rechercher nom..." className="pl-9 h-10 text-xs bg-background" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                        </div>
                                        <Select value={filterCategory} onValueChange={setFilterCategory}>
                                            <SelectTrigger className="h-10 text-xs font-bold bg-background"><SelectValue placeholder="Toutes les équipes" /></SelectTrigger>
                                            <SelectContent><SelectItem value="all">Toutes les équipes</SelectItem>{PLAYER_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>

                                    <div className="flex justify-between items-center px-1">
                                        <Button type="button" variant="link" onClick={handleSelectAll} className="h-auto p-0 text-[10px] font-black uppercase text-primary">Tout sélectionner ({filteredMembers.length})</Button>
                                        <Button type="button" variant="link" onClick={() => setForm(p => ({...p, beneficiaryIds: []}))} className="h-auto p-0 text-[10px] font-black uppercase text-red-500">Réinitialiser</Button>
                                    </div>

                                    <ScrollArea className="flex-1 min-h-[400px] bg-background rounded-2xl border border-border p-2">
                                        {loadingData ? (
                                            <div className="flex items-center justify-center h-[400px]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {filteredMembers.map(m => (
                                                    <div 
                                                        key={m.id} 
                                                        onClick={() => toggleMember(m.id)}
                                                        className={cn(
                                                            "p-3 rounded-xl cursor-pointer transition-all flex items-center justify-between group border-2",
                                                            form.beneficiaryIds.includes(m.id) ? "bg-primary/5 border-primary/20 shadow-md" : "border-transparent hover:bg-muted hover:border-border/50"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className={cn(
                                                                "h-9 w-9 rounded-xl flex items-center justify-center font-black text-[10px] shrink-0",
                                                                form.beneficiaryIds.includes(m.id) ? "bg-primary text-black" : "bg-secondary text-muted-foreground"
                                                            )}>
                                                                {m.number ? `#${m.number}` : m.fullName.charAt(0)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-[11px] font-black uppercase truncate">{m.fullName}</p>
                                                                <p className="text-[8px] font-bold text-muted-foreground uppercase">{m.category || m.specialty}</p>
                                                            </div>
                                                        </div>
                                                        {form.beneficiaryIds.includes(m.id) && <CheckSquare className="h-5 w-5 text-primary animate-in zoom-in duration-300" />}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {filteredMembers.length === 0 && !loadingData && (
                                            <div className="flex flex-col items-center justify-center h-[400px] opacity-20"><Gift className="h-12 w-12 mb-4" /><p className="text-xs font-black uppercase">Aucun membre correspondant</p></div>
                                        )}
                                    </ScrollArea>
                                </div>
                            </div>
                        </div>
                    </form>
                </ScrollArea>

                {/* Footer Compact */}
                <div className="p-4 md:p-5 bg-muted/50 border-t border-border flex items-center justify-end gap-4 shrink-0">
                    <Button variant="ghost" onClick={onClose} className="h-10 px-6 rounded-xl font-black uppercase text-[10px] tracking-widest">Annuler</Button>
                    <Button 
                        form="bonus-form"
                        type="submit" 
                        disabled={loading || form.beneficiaryIds.length === 0 || !form.categoryId || !form.amount}
                        className="h-12 px-10 bg-primary hover:bg-[#A7E635] text-black rounded-xl font-black uppercase text-[10px] tracking-widest shadow-xl transition-all hover:scale-[1.02] active:scale-95"
                    >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-3" /> : <Gift className="h-4 w-4 mr-3" />}
                        Attribuer à {form.beneficiaryIds.length} membre(s)
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
