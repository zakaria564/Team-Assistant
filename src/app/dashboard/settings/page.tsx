
"use client";

import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ClubSettingsForm } from "@/components/settings/club-settings-form";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { SecuritySettingsForm } from "@/components/settings/security-settings-form";
import { SeasonSettingsForm } from "@/components/settings/season-settings-form";
import { ReceiptSettingsForm } from "@/components/settings/receipt-settings-form";
import { DataMigrationCard } from "@/components/settings/data-migration-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SettingsPage() {

  return (
    <div className="space-y-8 md:space-y-12 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
          <div className="space-y-2">
            <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight italic text-foreground leading-none pr-2">Paramètres Système</h1>
            <div className="text-muted-foreground font-bold text-[10px] md:text-sm flex items-center gap-2 md:gap-3">
                <div className="h-2 w-2 rounded-full bg-primary" />
                <span>Configuration globale de l'organisation.</span>
            </div>
          </div>
      </div>
      
      <Tabs defaultValue="finance" className="w-full">
          <div className="overflow-x-auto scrollbar-none mb-8 md:mb-12">
            <TabsList className="bg-muted border border-border h-14 md:h-16 p-1.5 rounded-2xl md:rounded-3xl w-max min-w-full shadow-sm">
                <TabsTrigger value="finance" className="rounded-xl md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">TARIFICATION</TabsTrigger>
                <TabsTrigger value="club" className="rounded-xl md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">CLUB & ADMIN</TabsTrigger>
                <TabsTrigger value="visual" className="rounded-xl md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">REÇUS & VISUEL</TabsTrigger>
                <TabsTrigger value="system" className="rounded-xl md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-10 h-full data-[state=active]:bg-amber-500 data-[state=active]:text-white">MAINTENANCE</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="finance" className="outline-none">
              <SeasonSettingsForm />
          </TabsContent>

          <TabsContent value="club" className="outline-none">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
                  <ClubSettingsForm />
                  <div className="space-y-6 md:space-y-8">
                      <ProfileSettingsForm />
                      <SecuritySettingsForm />
                      <AppearanceSettings />
                  </div>
              </div>
          </TabsContent>

          <TabsContent value="visual" className="outline-none">
              <ReceiptSettingsForm />
          </TabsContent>

          <TabsContent value="system" className="outline-none max-w-2xl">
              <DataMigrationCard />
          </TabsContent>
      </Tabs>
    </div>
  );
}
