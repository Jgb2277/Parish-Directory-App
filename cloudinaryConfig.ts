export const CLOUDINARY_CONFIG = {
  cloudName: 'u63qo6fd',
  apiKey: '587155192867986',
  uploadPreset: 'parish_photos',
};

export interface CloudinaryUploadOptions {
  base64?: string | null;
  mimeType?: string | null;
}

function getFileMetadata(imageUri: string, explicitMime?: string | null) {
  const cleanUri = imageUri.split('?')[0].toLowerCase();
  let extension = 'jpg';
  let mimeType = explicitMime || 'image/jpeg';

  if (cleanUri.endsWith('.png')) {
    extension = 'png';
    if (!explicitMime) mimeType = 'image/png';
  } else if (cleanUri.endsWith('.heic') || cleanUri.endsWith('.heif')) {
    extension = 'heic';
    if (!explicitMime) mimeType = 'image/heic';
  } else if (cleanUri.endsWith('.webp')) {
    extension = 'webp';
    if (!explicitMime) mimeType = 'image/webp';
  } else if (cleanUri.endsWith('.jpeg')) {
    extension = 'jpeg';
    if (!explicitMime) mimeType = 'image/jpeg';
  }

  return {
    name: `photo.${extension}`,
    type: mimeType,
  };
}

export async function uploadImageToCloudinary(
  imageUri: string,
  options?: CloudinaryUploadOptions
): Promise<string> {
  const formData = new FormData();

  if (options?.base64) {
    const mime = options.mimeType || 'image/jpeg';
    formData.append('file', `data:${mime};base64,${options.base64}`);
  } else {
    const { name, type } = getFileMetadata(imageUri, options?.mimeType);
    formData.append('file', {
      uri: imageUri,
      type,
      name,
    } as any);
  }

  formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Cloudinary upload failed (${response.status}): Invalid server response`);
  }

  if (!response.ok || !data?.secure_url) {
    const reason = data?.error?.message || 'Upload failed';
    throw new Error(`Cloudinary upload failed (${response.status}): ${reason}`);
  }

  return data.secure_url;
}