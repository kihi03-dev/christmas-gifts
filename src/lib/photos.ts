import { supabase } from './supabase'

/** Shrink a photo on the device before upload (max 1280px, JPEG ~0.8) to stay well inside the free tier. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process photo'))), 'image/jpeg', 0.8))
}

/** Uploads to photos/<user id>/<item id>-<time>.jpg (the folder name is what the storage rule checks). */
export async function uploadPhoto(itemId: string, file: File): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('Not signed in')
  const path = `${data.user.id}/${itemId}-${Date.now()}.jpg`
  const { error } = await supabase.storage.from('photos').upload(path, await compress(file), { contentType: 'image/jpeg' })
  if (error) throw new Error(error.message)
  return path
}

const urlCache = new Map<string, { url: string; expires: number }>()

/** Private bucket: photos are shown through short-lived signed links. */
export async function photoUrl(path: string): Promise<string | null> {
  const hit = urlCache.get(path)
  if (hit && hit.expires > Date.now()) return hit.url
  const { data } = await supabase.storage.from('photos').createSignedUrl(path, 3600)
  if (!data) return null
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
  return data.signedUrl
}

export async function removePhoto(path: string) {
  await supabase.storage.from('photos').remove([path])
}
