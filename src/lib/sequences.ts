
import { db } from "./firebase";
import { doc, runTransaction, serverTimestamp, Transaction } from "firebase/firestore";

/**
 * Types d'opérations supportés par le système de numérotation
 */
export type SequenceType = 'ADV' | 'PRI' | 'PAY' | 'DEP' | 'REC' | 'REM';

/**
 * Génère une référence séquentielle unique pour une opération au sein d'une transaction.
 * Format: XXX-AAAA-0001
 * 
 * @param transaction La transaction Firestore en cours
 * @param userId L'ID de l'utilisateur (club)
 * @param type Le type de séquence
 * @returns La référence formatée
 */
export async function getNextSequence(
    transaction: Transaction, 
    userId: string, 
    type: SequenceType
): Promise<string> {
    const year = new Date().getFullYear().toString();
    const counterRef = doc(db, "clubs", userId, "internal", `sequences_${year}`);
    
    const snap = await transaction.get(counterRef);
    let count = 1;
    
    if (snap.exists()) {
        const data = snap.data();
        count = (data[type] || 0) + 1;
    }
    
    transaction.set(counterRef, { [type]: count, lastUpdated: serverTimestamp() }, { merge: true });
    
    return `${type}-${year}-${count.toString().padStart(4, '0')}`;
}
