import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, parse, isValid } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formate une date pour l'affichage dans l'application (JJ/MM/AAAA)
 * Gère les chaînes ISO (AAAA-MM-JJ) et les Timestamps Firestore
 */
export function formatAppDate(date: any): string {
    if (!date) return "---";
    
    // Cas : Timestamp Firestore
    if (date && typeof date === 'object' && 'seconds' in date) {
        const d = new Date(date.seconds * 1000);
        return format(d, "dd/MM/yyyy");
    }

    if (typeof date === 'string') {
        // Cas : Format normalisé AAAA-MM-JJ
        if (date.includes('-')) {
            const parts = date.split('T')[0].split('-');
            if (parts.length === 3) {
                const d = parse(date.split('T')[0], "yyyy-MM-dd", new Date());
                if (isValid(d)) return format(d, "dd/MM/yyyy");
            }
        }
        // Cas : Déjà au format JJ/MM/AAAA
        if (date.includes('/')) return date;
        
        // Tentative de parsing générique
        const d = new Date(date);
        if (isValid(d)) return format(d, "dd/MM/yyyy");
    }
    
    return String(date || "---");
}
