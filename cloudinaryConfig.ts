export const CLOUDINARY_CONFIG = {
  cloudName: 'u63qo6fd',
  apiKey: '587155192867986',
  uploadPreset: 'parish_photos',
};

export async function uploadImageToCloudinary(imageUri: string): Promise<string> {
  const formData = new FormData();
  
  formData.append('file', {
    uri: imageUri,
    type: 'image/jpeg',
    name: 'photo.jpg',
  } as any);
  
  formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
  formData.append('cloud_name', CLOUDINARY_CONFIG.cloudName);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const data = await response.json();
  
  if (data.secure_url) {
    return data.secure_url;
  } else {
    throw new Error('Upload failed');
  }
}