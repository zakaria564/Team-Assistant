"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function AppearanceSettings() {
    const [isDarkMode, setIsDarkMode] = useState(false);

    useEffect(() => {
        const isDark = document.documentElement.classList.contains('dark');
        setIsDarkMode(isDark);
    }, []);

    const toggleDarkMode = (checked: boolean) => {
        setIsDarkMode(checked);
        if (checked) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }

    return (
        <Card className="border-none shadow-xl glass-card">
          <CardHeader>
            <CardTitle className="text-xl font-black uppercase tracking-tight">Apparence & Thème</CardTitle>
            <CardDescription>Personnalisez l'environnement visuel de l'application.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-secondary/20 border border-border">
                <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-card border border-border">
                        {isDarkMode ? <Moon className="h-5 w-5 text-primary" /> : <Sun className="h-5 w-5 text-yellow-500" />}
                    </div>
                    <div>
                        <p className="font-bold text-sm">Mode Sombre</p>
                        <p className="text-xs text-muted-foreground">Activer une interface à contraste réduit pour la nuit.</p>
                    </div>
                </div>
                <Switch 
                    id="dark-mode-settings" 
                    checked={isDarkMode}
                    onCheckedChange={toggleDarkMode}
                />
            </div>
          </CardContent>
        </Card>
    );
}