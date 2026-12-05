
"use client";

import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ClubSettingsForm } from "@/components/settings/club-settings-form";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { SecuritySettingsForm } from "@/components/settings/security-settings-form";
import { SeasonSettingsForm } from "@/components/settings/season-settings-form";
import { DataMigrationCard } from "@/components/settings/data-migration-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SettingsPage() {

  return (
    <div className="space-y-12 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-2">
            <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Paramètres Système</h1>
            <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                <span>Configuration globale et maintenance de votre organisation.</span>
            </div>
          </div>
      </div>
      
      <Tabs defaultValue="finance" className="w-full">
          <TabsList className="bg-[#111C2E] border border-white/5 h-16 p-2 rounded-3xl mb-12 flex items-center justify-start overflow-x-auto scrollbar-none">
              <TabsTrigger value="finance" className="rounded-2xl font-black uppercase text-[10px] tracking-widest px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-[#0B1220]">TARIFICATION</TabsTrigger>
              <TabsTrigger value="club" className="rounded-2xl font-black uppercase text-[10px] tracking-widest px-8 h-full data-[state=active]:bg-white data-[state=active]:text-[#111C2E]">CLUB & ADMIN</TabsTrigger>
              <TabsTrigger value="system" className="rounded-2xl font-black uppercase text-[10px] tracking-widest px-8 h-full data-[state=active]:bg-amber-500 data-[state=active]:text-[#0B1220]">MAINTENANCE DATA</TabsTrigger>
          </TabsList>

          <TabsContent value="finance" className="outline-none">
              <SeasonSettingsForm />
          </TabsContent>

          <TabsContent value="club" className="outline-none">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <ClubSettingsForm />
                  <div className="space-y-8">
                      <ProfileSettingsForm />
                      <SecuritySettingsForm />
                      <AppearanceSettings />
                  </div>
              </div>
          </TabsContent>

          <TabsContent value="system" className="outline-none max-w-2xl">
              <DataMigrationCard />
          </TabsContent>
      </Tabs>
    </div>
  );
}
