
import { db } from "./firebase";
import { doc, serverTimestamp, Transaction } from "firebase/firestore";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";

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
    const counterPath = `clubs/${userId}/internal/sequences_${year}`;
    const counterRef = doc(db, counterPath);
    
    try {
        const snap = await transaction.get(counterRef);
        let count = 1;
        
        if (snap.exists()) {
            const data = snap.data();
            count = (data[type] || 0) + 1;
        }
        
        transaction.set(counterRef, { [type]: count, lastUpdated: serverTimestamp() }, { merge: true });
        
        return `${type}-${year}-${count.toString().padStart(4, '0')}`;
    } catch (err: any) {
        if (err.code === 'permission-denied') {
            const permissionError = new FirestorePermissionError({
                path: counterPath,
                operation: 'write',
                requestResourceData: { [type]: 'increment' }
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        throw err;
    }
}
