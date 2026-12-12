"use client";

import React, { useState, useEffect } from "react";
import { collection, query, where, getDocs, doc, getDoc, writeBatch, deleteField } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, ArrowLeft, Trophy, UserPlus, Star, Award, Trash2, AlertTriangle, RefreshCcw } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface TeamStats {
    name: string;
    logoUrl?: string;
    played: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDifference: number;
    points: number;
}

interface PlayerStat {
    playerId: string;
    playerName: string;
    playerPhotoUrl?: string;
    teamName: string;
    value: number;
}

const playerCategories = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const competitionTypes = [
    "Match de Championnat",
    "Match de Coupe",
    "Tournoi"
];

const RankingTable = ({ rankings, clubName }: { rankings: TeamStats[], clubName: string }) => {
    if (rankings.length === 0) return <div className="text-center text-muted-foreground py-20 font-bold italic"><p>Aucun match terminé pour cette sélection.</p></div>;
    return (
        <div className="rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
                <Table className="border-none shadow-none bg-transparent">
                    <TableHeader className="bg-muted/30">
                        <TableRow className="border-border/50 hover:bg-transparent">
                            <TableHead className="w-[40px] sm:w-[50px] text-center font-black px-2 text-muted-foreground">POS</TableHead>
                            <TableHead className="font-black min-w-[120px] text-muted-foreground">ÉQUIPE</TableHead>
                            <TableHead className="text-center font-black px-2 text-muted-foreground">MJ</TableHead>
                            <TableHead className="text-center font-black hidden sm:table-cell px-2 text-muted-foreground">G</TableHead>
                            <TableHead className="text-center font-black hidden sm:table-cell px-2 text-muted-foreground">N</TableHead>
                            <TableHead className="text-center font-black hidden sm:table-cell px-2 text-muted-foreground">P</TableHead>
                            <TableHead className="text-center font-black px-2 text-muted-foreground">DIFF</TableHead>
                            <TableHead className="text-center font-black bg-primary/10 text-primary px-2">PTS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rankings.map((team, index) => (
                            <TableRow key={team.name} className={cn("border-border/50", team.name.toLowerCase() === clubName.toLowerCase() ? "bg-primary/5 border-l-4 border-l-primary" : "")}>
                                <TableCell className="text-center font-mono text-xs sm:text-sm px-2 text-foreground">{index + 1}</TableCell>
                                <TableCell className="px-2 sm:px-4">
                                    <div className="flex items-center gap-2 sm:gap-3">
                                        <Avatar className="h-6 w-6 sm:h-8 sm:w-8 border border-border shrink-0">
                                            <AvatarImage src={team.logoUrl} alt={team.name} />
                                            <AvatarFallback className="text-[8px] sm:text-[10px]">{team.name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <span className="truncate max-w-[80px] sm:max-w-none uppercase tracking-tight text-xs sm:text-sm text-foreground font-black italic pr-2">{team.name}</span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-center text-xs sm:text-sm px-2 text-foreground">{team.played}</TableCell>
                                <TableCell className="text-center hidden sm:table-cell text-xs sm:text-sm px-2 text-foreground">{team.wins}</TableCell>
                                <TableCell className="text-center hidden sm:table-cell text-xs sm:text-sm px-2 text-foreground">{team.draws}</TableCell>
                                <TableCell className="text-center hidden sm:table-cell text-xs sm:text-sm px-2 text-foreground">{team.losses}</TableCell>
                                <TableCell className="text-center font-medium text-xs sm:text-sm px-2 text-foreground">{team.goalDifference > 0 ? `+${team.goalDifference}` : team.goalDifference}</TableCell>
                                <TableCell className="text-center font-black text-sm sm:text-lg bg-primary/5 text-primary px-2">{team.points}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

const PlayerStatsTable = ({ stats, label }: { stats: PlayerStat[], label: string }) => {
    if (stats.length === 0) return <div className="text-center text-muted-foreground py-20 font-bold italic"><p>Aucune donnée enregistrée.</p></div>;
    return (
        <div className="overflow-x-auto rounded-xl border border-border">
            <Table className="border-none shadow-none bg-transparent">
                <TableHeader className="bg-muted/30">
                    <TableRow className="border-border/50 hover:bg-transparent">
                        <TableHead className="w-[50px] sm:w-[60px] text-center font-black text-muted-foreground">RANG</TableHead>
                        <TableHead className="font-black text-muted-foreground">JOUEUR</TableHead>
                        <TableHead className="hidden md:table-cell font-black text-muted-foreground">ÉQUIPE</TableHead>
                        <TableHead className="text-right font-black text-muted-foreground">{label.toUpperCase()}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {stats.map((item, index) => (
                        <TableRow key={item.playerId + index} className="border-border/50">
                            <TableCell className="font-black text-center text-lg sm:text-xl italic text-muted-foreground/30">#{index + 1}</TableCell>
                            <TableCell>
                                <div className="flex items-center gap-2 sm:gap-4">
                                    <Avatar className="h-10 w-10 sm:h-12 sm:w-12 border-2 border-primary/10 shadow-sm shrink-0">
                                        <AvatarImage src={item.playerPhotoUrl} className="object-cover" />
                                        <AvatarFallback className="text-xs">{item.playerName.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col min-w-0">
                                        <span className="font-black uppercase tracking-tight text-xs sm:text-sm leading-none mb-1 truncate text-foreground italic pr-2">{item.playerName}</span>
                                        <span className="text-[8px] sm:text-[10px] text-muted-foreground font-bold uppercase truncate md:hidden">{item.teamName}</span>
                                    </div>
                                </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-xs font-bold uppercase text-muted-foreground">{item.teamName}</TableCell>
                            <TableCell className="font-black text-right text-2xl sm:text-3xl text-primary italic pr-4 sm:pr-6 tabular-nums">{item.value}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
};

export default function RankingsPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    const [data, setData] = useState<{ general: TeamStats[], scorers: PlayerStat[], assisters: PlayerStat[] }>({ general: [], scorers: [], assisters: [] });
    const [loading, setLoading] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<string>("");
    const [selectedCompetition, setSelectedCompetition] = useState<string>("Match de Championnat");
    const [clubName, setClubName] = useState("Votre Club");
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        if (!user || !selectedCategory) return;
        const fetchRankings = async () => {
            setLoading(refreshKey === 0);
            try {
                const clubSnap = await getDoc(doc(db, "clubs", user.uid));
                const localClubName = clubSnap.exists() ? clubSnap.data().clubName : "Votre Club";
                const clubLogo = clubSnap.exists() ? clubSnap.data().logoUrl : undefined;
                setClubName(localClubName);

                const [oppSnap, playersSnap] = await Promise.all([
                    getDocs(query(collection(db, "opponents"), where("userId", "==", user.uid))),
                    getDocs(query(collection(db, "players"), where("userId", "==", user.uid)))
                ]);

                const allTeamsMap = new Map<string, { logoUrl?: string }>();
                oppSnap.docs.forEach(d => allTeamsMap.set(d.data().name.toLowerCase(), { logoUrl: d.data().logoUrl }));
                allTeamsMap.set(localClubName.toLowerCase(), { logoUrl: clubLogo });

                const playersMap = new Map<string, any>();
                playersSnap.docs.forEach(d => playersMap.set(d.id, d.data()));

                const eventsSnap = await getDocs(query(collection(db, "events"), where("userId", "==", user.uid), where("category", "==", selectedCategory), where("type", "==", selectedCompetition)));
                const events = eventsSnap.docs.map(d => d.data());

                const stats: Record<string, TeamStats> = {};
                const scorersMap: Record<string, PlayerStat> = {};
                const assistersMap: Record<string, PlayerStat> = {};

                const initTeam = (n: string) => { if (!n || stats[n]) return; const teamData = allTeamsMap.get(n.toLowerCase()); stats[n] = { name: n, logoUrl: teamData?.logoUrl, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 }; };
                const processPlayerStat = (item: any, map: Record<string, PlayerStat>) => { const id = item.isOpponent ? `opp_${item.playerName}` : item.playerId; if (!id) return; if (!map[id]) { const pData = !item.isOpponent ? playersMap.get(id) : null; map[id] = { playerId: id, playerName: item.playerName, playerPhotoUrl: pData?.photoUrl, teamName: item.teamName, value: 0 }; } map[id].value++; };

                events.forEach(ev => {
                    if (ev.scoreHome === undefined || ev.status !== "Terminé") return;
                    initTeam(ev.teamHome); initTeam(ev.teamAway);
                    const tHome = stats[ev.teamHome]; const tAway = stats[ev.teamAway];
                    tHome.played++; tAway.played++;
                    tHome.goalsFor += ev.scoreHome; tHome.goalsAgainst += ev.scoreAway;
                    tAway.goalsFor += ev.scoreAway; tAway.goalsAgainst += ev.scoreHome;
                    if (ev.scoreHome > ev.scoreAway) { tHome.wins++; tHome.points += 3; tAway.losses++; } else if (ev.scoreAway > ev.scoreHome) { tAway.wins++; tAway.points += 3; tHome.losses++; } else { tHome.draws++; tHome.points++; tAway.draws++; tAway.points++; }
                    ev.scorers?.forEach((s: any) => processPlayerStat(s, scorersMap));
                    ev.assisters?.forEach((a: any) => processPlayerStat(a, assistersMap));
                });

                setData({ general: Object.values(stats).map(t => ({...t, goalDifference: t.goalsFor - t.goalsAgainst})).sort((a,b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor), scorers: Object.values(scorersMap).sort((a,b) => b.value - a.value), assisters: Object.values(assistersMap).sort((a,b) => b.value - a.value) });
            } catch (e) {} finally { setLoading(false); }
        };
        fetchRankings();
    }, [user, selectedCategory, selectedCompetition, refreshKey]);

    const handleResetRankings = async () => {
        if (!user || !selectedCategory || !selectedCompetition) return;
        setIsResetting(true);
        try {
            const snap = await getDocs(query(collection(db, "events"), where("userId", "==", user.uid), where("category", "==", selectedCategory), where("type", "==", selectedCompetition)));
            if (snap.empty) { setIsResetting(false); return; }
            const batch = writeBatch(db);
            snap.docs.forEach(docSnap => { batch.update(docSnap.ref, { scoreHome: deleteField(), scoreAway: deleteField(), scorers: deleteField(), assisters: deleteField(), status: "Prévu" }); });
            await batch.commit();
            toast({ title: "Classement réinitialisé" }); setRefreshKey(prev => prev + 1);
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } finally { setIsResetting(false); }
    };

    return (
        <div className="space-y-6 px-2 sm:px-0">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="shrink-0 rounded-xl bg-card border border-border h-10 w-10 text-foreground shadow-sm"><ArrowLeft className="h-5 w-5 sm:h-6 sm:w-6" /></Button>
                    <h1 className="text-xl sm:text-3xl font-black uppercase tracking-tight italic text-foreground truncate pr-2">Classements & Stats</h1>
                </div>

                {selectedCategory && (data.general.length > 0 || data.scorers.length > 0) && (
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="h-9 px-4 border-red-500/20 text-red-500 hover:bg-red-500/10 font-black uppercase text-[9px] tracking-widest gap-2">
                                <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">Effacer</span>
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-6 md:p-10 bg-card">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-xl md:text-2xl font-black uppercase italic tracking-tighter text-red-600 flex items-center gap-3">
                                    <AlertTriangle className="h-6 w-6" /> Action Irréversible
                                </AlertDialogTitle>
                                <AlertDialogDescription className="text-muted-foreground font-bold mt-4 text-xs md:text-base leading-relaxed">
                                    Effacer définitivement tous les résultats de la catégorie <span className="text-foreground font-black">{selectedCategory}</span> ?
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="mt-8 gap-3">
                                <AlertDialogCancel className="bg-secondary rounded-xl font-bold h-11 md:h-12 uppercase text-[10px] border-none">Annuler</AlertDialogCancel>
                                <AlertDialogAction onClick={handleResetRankings} className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-black h-11 md:h-12 uppercase text-[10px] border-none shadow-xl">
                                    {isResetting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmer"}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                <Card className="bg-card border-border shadow-xl rounded-2xl md:rounded-[32px]">
                    <CardHeader className="pb-3 p-4 md:p-8"><CardTitle className="text-xs md:text-sm font-black uppercase tracking-widest text-muted-foreground">Compétition</CardTitle></CardHeader>
                    <CardContent className="px-4 md:px-8 pb-4 md:pb-8"><Select onValueChange={setSelectedCompetition} value={selectedCompetition}><SelectTrigger className="w-full font-bold h-11 bg-background border-border text-foreground"><SelectValue /></SelectTrigger><SelectContent>{competitionTypes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></CardContent>
                </Card>
                <Card className="bg-card border-border shadow-xl rounded-2xl md:rounded-[32px]">
                    <CardHeader className="pb-3 p-4 md:p-8"><CardTitle className="text-xs md:text-sm font-black uppercase tracking-widest text-muted-foreground">Catégorie</CardTitle></CardHeader>
                    <CardContent className="px-4 md:px-8 pb-4 md:pb-8"><Select onValueChange={setSelectedCategory} value={selectedCategory}><SelectTrigger className="w-full font-bold h-11 bg-background border-border text-foreground"><SelectValue placeholder="Choisir..." /></SelectTrigger><SelectContent>{playerCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></CardContent>
                </Card>
            </div>

            <Card className="bg-card border-border shadow-2xl rounded-3xl md:rounded-[48px] overflow-hidden border-t-8 border-t-primary">
                <CardContent className="p-2 sm:p-6 md:p-10 pt-6 md:pt-12">
                    {loading ? (
                        <div className="flex justify-center py-24"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>
                    ) : selectedCategory ? (
                        <Tabs defaultValue="general" className="w-full">
                            <TabsList className="grid w-full grid-cols-3 mb-6 md:mb-10 bg-muted/50 p-1 rounded-xl h-auto">
                                <TabsTrigger value="general" className="rounded-lg font-black uppercase text-[8px] md:text-[10px] tracking-widest py-2.5 md:py-3.5 data-[state=active]:bg-card data-[state=active]:text-primary"><Trophy className="h-3.5 w-3.5 mr-2" /> Ligue</TabsTrigger>
                                <TabsTrigger value="scorers" className="rounded-lg font-black uppercase text-[8px] md:text-[10px] tracking-widest py-2.5 md:py-3.5 data-[state=active]:bg-card data-[state=active]:text-primary"><Star className="h-3.5 w-3.5 mr-2" /> Buteurs</TabsTrigger>
                                <TabsTrigger value="assisters" className="rounded-lg font-black uppercase text-[8px] md:text-[10px] tracking-widest py-2.5 md:py-3.5 data-[state=active]:bg-card data-[state=active]:text-primary"><Award className="h-3.5 w-3.5 mr-2" /> Passes</TabsTrigger>
                            </TabsList>
                            <TabsContent value="general"><RankingTable rankings={data.general} clubName={clubName} /></TabsContent>
                            <TabsContent value="scorers"><PlayerStatsTable stats={data.scorers} label="Buts" /></TabsContent>
                            <TabsContent value="assisters"><PlayerStatsTable stats={data.assisters} label="Passes" /></TabsContent>
                        </Tabs>
                    ) : (
                        <div className="text-center py-24 opacity-20"><Trophy className="h-16 w-16 mx-auto mb-4 text-foreground" /><p className="text-sm font-black uppercase tracking-widest italic text-foreground">Veuillez configurer la sélection</p></div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
