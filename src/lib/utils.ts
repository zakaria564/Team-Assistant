import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { isValid } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const TIMEZONE = 'Africa/Casablanca';
const LOCALE = 'fr-FR'; // fr-FR assure le format JJ/MM/AAAA standard utilisé au Maroc

/**
 * Convertit n'importe quelle entrée de date (Timestamp, string, Date) en objet Date valide
 */
function toDate(date: any): Date | null {
    if (!date) return null;
    if (date instanceof Date) return date;
    if (typeof date === 'object' && 'seconds' in date) {
        return new Date(date.seconds * 1000);
    }
    if (typeof date === 'string' || typeof date === 'number') {
        const d = new Date(date);
        return isValid(d) ? d : null;
    }
    return null;
}

/**
 * Formate une date pour l'affichage (JJ/MM/AAAA)
 */
export function formatAppDate(date: any): string {
    const d = toDate(date);
    if (!d) return "---";
    
    return new Intl.DateTimeFormat(LOCALE, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: TIMEZONE
    }).format(d);
}

/**
 * Formate une date et heure pour l'affichage (JJ/MM/AAAA HH:mm)
 */
export function formatAppDateTime(date: any): string {
    const d = toDate(date);
    if (!d) return "---";
    
    const formatted = new Intl.DateTimeFormat(LOCALE, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: TIMEZONE,
        hour12: false
    }).format(d);
    
    return formatted.replace(',', '').replace(' à', '');
}

/**
 * Formate uniquement l'heure (HH:mm)
 */
export function formatAppTime(date: any): string {
    const d = toDate(date);
    if (!d) return "--:--";
    
    return new Intl.DateTimeFormat(LOCALE, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: TIMEZONE,
        hour12: false
    }).format(d);
}

/**
 * Formate une date complète (ex: dimanche 13 décembre 2026)
 */
export function formatAppFullDate(date: any): string {
    const d = toDate(date);
    if (!d) return "---";
    
    return new Intl.DateTimeFormat(LOCALE, {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: TIMEZONE
    }).format(d);
}
