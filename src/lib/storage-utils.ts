import { storage } from "./firebase";
import { ref, uploadString, getDownloadURL, deleteObject } from "firebase/storage";

/**
 * Uploads a base64 or DataURL image to Firebase Storage and returns the download URL
 * Uses uploadString which is more robust for data_url strings
 */
export async function uploadBase64Image(base64Data: string, path: string): Promise<string> {
    try {
        if (!base64Data || !base64Data.startsWith('data:image')) {
            return base64Data; // Already a URL or empty
        }

        const storageRef = ref(storage, path);
        
        // uploadString with 'data_url' is the most robust way to handle base64 images in Firebase
        const snapshot = await uploadString(storageRef, base64Data, 'data_url');

        const downloadURL = await getDownloadURL(snapshot.ref);
        return downloadURL;
    } catch (error: any) {
        console.error("Firebase Storage Upload Error:", error);
        
        // Handle specific Firebase error codes
        if (error.code === 'storage/unauthorized') {
            throw new Error("Accès refusé : Vérifiez vos autorisations Firebase Storage.");
        }
        if (error.code === 'storage/unknown') {
            throw new Error("Erreur de connexion au serveur de stockage. Vérifiez que le service est activé.");
        }
        if (error.code === 'storage/retry-limit-exceeded') {
            throw new Error("Temps d'attente dépassé. Vérifiez votre connexion internet.");
        }
        
        throw new Error("Échec de l'enregistrement de l'image sur le serveur.");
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
