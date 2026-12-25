// Gizli qiymət qeydi: alış qiyməti + qazanc (yalnız Studio-ya daxil olan görür).
//
// TƏHLÜKƏSİZLİK: dataset açıqdır, ona görə bu rəqəmlər məhsul sənədinə YAZILMIR.
// ID-də nöqtə olan sənədləri Sanity giriş etməmiş istifadəçiyə vermir — qeydin ID-si bilərəkdən belədir.
// Nöqtəli prefiksi silmə.
export const NOTE_TYPE = 'pricingNote'
const HISTORY_LIMIT = 20

export function noteId(documentId, variantKey) {
  if (!documentId || !variantKey) return null
  const productId = String(documentId).replace(/^drafts\./, '').replace(/^versions\.[^.]+\./, '')
  return `ravioPrivate.price.${productId}.${variantKey}`
}

// Gündə bir sətir: eyni gündə edilən düzəlişlər həmin günün sətrini əvəz edir.
export function addToHistory(history, entry) {
  const others = (history || []).filter((h) => h.date !== entry.date)
  return [{_key: entry.date, ...entry}, ...others].slice(0, HISTORY_LIMIT)
}

export async function saveNote(client, id, entry) {
  const current = await client.getDocument(id)
  await client.createOrReplace({_id: id, _type: NOTE_TYPE, history: addToHistory(current?.history, entry)})
}
