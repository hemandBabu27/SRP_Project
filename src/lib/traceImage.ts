// Reduce large camera uploads before sending them to Supabase Storage.
// Keep a high-resolution image for face screening while avoiding oversized uploads.
export async function prepareTraceImage(file: File): Promise<{ file: File; contentType: string; extension: string }> {
  if (typeof createImageBitmap !== 'function' || !file.type.startsWith('image/')) {
    return { file, contentType: file.type, extension: file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg' };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) { bitmap.close(); return { file, contentType: file.type, extension: file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg' }; }
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (!blob || blob.size >= file.size) return { file, contentType: file.type, extension: file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg' };
    return { file: new File([blob], file.name.replace(/\\.[^.]+$/, '') + '.webp', { type: 'image/webp', lastModified: file.lastModified }), contentType: 'image/webp', extension: 'webp' };
  } catch {
    return { file, contentType: file.type, extension: file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg' };
  }
}
