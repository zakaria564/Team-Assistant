import { storage } from "./firebase";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";

/**
 * Uploads a base64 or DataURL image to Firebase Storage and returns the download URL
 */
export async function uploadBase64Image(base64Data: string, path: string): Promise<string> {
    try {
        // Convert base64 to blob
        const res = await fetch(base64Data);
        const blob = await res.blob();

        const storageRef = ref(storage, path);
        const snapshot = await uploadBytes(storageRef, blob);
        const downloadURL = await getDownloadURL(snapshot.ref);

        return downloadURL;
    } catch (error) {
        console.error("Error uploading image to storage:", error);
        throw error;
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