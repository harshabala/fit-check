/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GarmentCategory } from '../types';

const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });

// All Gemini calls go through the server-side proxy (server/index.mjs), which holds the API key.
const postJson = async (endpoint: string, payload: Record<string, unknown>): Promise<string> => {
    const response = await fetch(`/api/gemini/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    let data: { image?: string; error?: string } = {};
    try {
        data = await response.json();
    } catch {
        // non-JSON response; fall through to generic error
    }
    if (!response.ok || !data.image) {
        throw new Error(data.error || `Request failed (${response.status}).`);
    }
    return data.image;
};

export const generateModelImage = async (userImage: File): Promise<string> => {
    return postJson('model-image', { userImage: await fileToDataUrl(userImage) });
};

export const generateVirtualTryOnImage = async (modelImageUrl: string, garmentImage: File, category: GarmentCategory): Promise<string> => {
    return postJson('try-on', {
        modelImage: modelImageUrl,
        garmentImage: await fileToDataUrl(garmentImage),
        category,
    });
};

export const generatePoseVariation = async (tryOnImageUrl: string, poseInstruction: string): Promise<string> => {
    return postJson('pose', { image: tryOnImageUrl, poseInstruction });
};
