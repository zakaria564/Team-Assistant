
/**
 * Utilitaire de conversion de nombres en lettres (Français)
 * Adapté pour les besoins comptables de Team Assistant.
 */

const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
const tens = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];
const teens = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];

function convertGroup(n: number): string {
    if (n === 0) return '';
    
    let result = '';
    const h = Math.floor(n / 100);
    const remainder = n % 100;
    
    if (h > 0) {
        if (h > 1) result += units[h] + ' cent';
        else result += 'cent';
        if (remainder > 0) result += ' ';
    }
    
    if (remainder > 0) {
        if (remainder < 10) {
            result += units[remainder];
        } else if (remainder < 20) {
            result += teens[remainder - 10];
        } else {
            const t = Math.floor(remainder / 10);
            const u = remainder % 10;
            
            if (t === 7) {
                result += 'soixante-' + teens[u];
            } else if (t === 9) {
                result += 'quatre-vingt-' + teens[u];
            } else {
                result += tens[t];
                if (u > 0) {
                    if (u === 1) result += ' et un';
                    else result += '-' + units[u];
                }
            }
        }
    }
    
    return result;
}

export function numberToWords(n: number): string {
    if (n === 0) return 'zéro';
    if (n < 0) return 'moins ' + numberToWords(Math.abs(n));
    
    let result = '';
    const thousands = Math.floor(n / 1000);
    const remainder = n % 1000;
    
    if (thousands > 0) {
        if (thousands > 1) result += convertGroup(thousands) + ' mille ';
        else result += 'mille ';
    }
    
    if (remainder > 0) {
        result += convertGroup(remainder);
    }
    
    return result.trim();
}

export function formatCurrencyToWords(amount: number, currency: string = "Dirhams"): string {
    const integerPart = Math.floor(amount);
    const decimalPart = Math.round((amount - integerPart) * 100);
    
    let result = numberToWords(integerPart) + ' ' + currency;
    
    if (decimalPart > 0) {
        result += ' et ' + numberToWords(decimalPart) + ' centimes';
    }
    
    return result.toUpperCase();
}
