import { storage } from "./firebase";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";

/**
 * Uploads a base64 or DataURL image to Firebase Storage and returns the download URL
 * Uses uploadBytes with a Blob for maximum compatibility with all browsers and Firebase versions
 */
export async function uploadBase64Image(base64Data: string, path: string): Promise<string> {
    try {
        if (!base64Data || !base64Data.startsWith('data:image')) {
            return base64Data; // Already a URL or empty
        }

        // Convert base64 DataURL to a real Blob object
        // This is more reliable for Firebase Storage than uploadString
        const response = await fetch(base64Data);
        const blob = await response.blob();

        const storageRef = ref(storage, path);
        
        // Define metadata with the correct content type
        const metadata = {
            contentType: blob.type || 'image/jpeg',
            customMetadata: {
                'uploadedAt': new Date().toISOString()
            }
        };

        // Standard byte-based upload
        const snapshot = await uploadBytes(storageRef, blob, metadata);

        // Retrieve the final permanent URL
        const downloadURL = await getDownloadURL(snapshot.ref);
        return downloadURL;
    } catch (error: any) {
        console.error("Firebase Storage Detailed Error:", error);
        
        // Detailed handling of common storage errors
        if (error.code === 'storage/unauthorized') {
            throw new Error("Accès refusé : Vérifiez que l'utilisateur est bien authentifié et que les règles Storage autorisent l'écriture.");
        }
        if (error.code === 'storage/unknown') {
            throw new Error("Erreur de connexion. Veuillez vérifier que le service Cloud Storage est activé dans votre console Firebase (onglet Storage -> Commencer).");
        }
        if (error.code === 'storage/retry-limit-exceeded') {
            throw new Error("Temps d'attente dépassé. Vérifiez votre connexion internet.");
        }
        if (error.code === 'storage/object-not-found') {
            throw new Error("Fichier introuvable sur le serveur.");
        }
        
        throw new Error(`Échec de l'enregistrement de l'image : ${error.message || 'Erreur inconnue'}`);
    }
}

/**
 * Deletes an image from storage if given a full URL
 */
export async function deleteImageFromStorage(url: string) {
    if (!url || !url.includes('firebasestorage.googleapis.com')) return;
    try {
        const fileRef = ref(storage, url);
        await deleteObject(fileRef);
    } catch (e) {
        console.error("Error deleting image:", e);
    }
}
