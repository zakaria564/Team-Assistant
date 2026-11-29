
"use client";

import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ClubSettingsForm } from "@/components/settings/club-settings-form";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { SecuritySettingsForm } from "@/components/settings/security-settings-form";
import { SeasonSettingsForm } from "@/components/settings/season-settings-form";
import { Separator } from "@/components/ui/separator";

export default function SettingsPage() {

  return (
    <div className="space-y-12 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-2">
            <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white leading-none">Paramètres Système</h1>
            <div className="text-[#64748B] font-bold text-sm flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-[#B8F34A]" />
                <span>Configuration globale de votre organisation sportive.</span>
            </div>
          </div>
      </div>
      
      <div className="space-y-12 max-w-5xl">
        <SeasonSettingsForm />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <ClubSettingsForm />
            <div className="space-y-8">
                <ProfileSettingsForm />
                <SecuritySettingsForm />
                <AppearanceSettings />
            </div>
        </div>
      </div>
    </div>
  );
}
