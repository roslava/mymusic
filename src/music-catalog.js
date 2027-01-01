import { ARTIST } from './artist.js'
import { DEFAULT_FEATURED_ALBUM } from './music-storage.js'


export function createId() {
  const randomUUID = globalThis.crypto?.randomUUID
  if (typeof randomUUID === 'function') {
    try {
      return randomUUID.call(globalThis.crypto)
    } catch {
      // Non-secure contexts can expose crypto without randomUUID support.
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const value = (Math.random() * 16) | 0
    const nibble = char === 'x' ? value : (value & 0x3) | 0x8
    return nibble.toString(16)
  })
}

const audioExtensions = new Set(['aac', 'flac', 'm4a', 'mp3', 'ogg', 'opus', 'wav', 'webm'])
const imageExtensions = new Set(['gif', 'jpeg', 'jpg', 'png', 'webp'])

function catalogAssetUrl(path, baseUrl) {
  if (typeof path !== 'string' || !path.trim()) {
    throw new Error('Catalog asset paths must be non-empty strings.')
  }
  const url = new URL(path, baseUrl)
  if (url.origin !== window.location.origin) {
    throw new Error('Catalog assets must be hosted with this app.')
  }
  return url.href
}

function localAdminUrl(path = '') {
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
  return new URL(`__tempo/music/${path}`, baseUrl)
}

async function adminRequest(path, options) {
  const response = await fetch(localAdminUrl(path), options)
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Local publishing is unavailable. Restart npm run dev and reload the page.')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || `Music admin request failed (${response.status}).`)
  return result
}

function assetExtension(file, allowedExtensions) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extension || !allowedExtensions.has(extension)) {
    throw new Error(`Unsupported file type: ${file.name}`)
  }
  return extension
}

async function uploadAsset(file, type, id) {
  const extension = assetExtension(file, type === 'audio' ? audioExtensions : imageExtensions)
  const filename = `${id}.${extension}`
  const result = await adminRequest(`assets/${type}/${filename}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file
  })
  return result.path
}

async function removeUploadedAsset(path, type) {
  const filename = path.split('/').pop()
  await adminRequest(`assets/${type}/${filename}`, { method: 'DELETE' })
}

export async function publishTrack({ title, artist, album, lyrics, audioFile, coverFile, duration }) {
  const id = createId()
  const uploadedAssets = []
  try {
    const audio = await uploadAsset(audioFile, 'audio', id)
    uploadedAssets.push({ path: audio, type: 'audio' })
    const cover = coverFile ? await uploadAsset(coverFile, 'cover', id) : null
    if (cover) uploadedAssets.push({ path: cover, type: 'cover' })
    const { track } = await adminRequest('tracks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, title, artist, album, lyrics, duration, audio, cover })
    })
    const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
    return {
      ...track,
      lyrics: typeof track.lyrics === 'string' ? track.lyrics : (lyrics || ''),
      audio: null,
      cover: null,
      audioUrl: catalogAssetUrl(track.audio, baseUrl),
      coverUrl: track.cover ? catalogAssetUrl(track.cover, baseUrl) : null
    }
  } catch (error) {
    await Promise.all(uploadedAssets.map(asset => removeUploadedAsset(asset.path, asset.type)))
    throw error
  }
}

export async function removePublishedTrack(id) {
  await adminRequest(`tracks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function savePublishedTrackOrder(ids) {
  await adminRequest('track-order', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  })
}

export async function updatePublishedTrack(id, { title, album, lyrics, coverFile }) {
  const cover = coverFile ? await uploadAsset(coverFile, 'cover', id) : null
  const { track } = await adminRequest(`tracks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, album, lyrics: lyrics || '', cover })
  })
  const changes = { title: track.title, album: track.album || '', lyrics: track.lyrics || '' }
  if (cover) {
    const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
    // ?v= не даёт браузеру показать старую картинку с тем же именем
    changes.coverUrl = `${catalogAssetUrl(track.cover, baseUrl)}?v=${Date.now()}`
  }
  return changes
}

export async function saveFeaturedAlbumToCatalog({
  title,
  artist,
  trackIds,
  coverFile,
  coverPath,
  discCoverFile,
  discCoverPath
}) {
  let uploadedCover
  let uploadedDiscCover
  try {
    if (coverFile) {
      uploadedCover = await uploadAsset(coverFile, 'cover', createId())
      coverPath = uploadedCover
    }
    if (discCoverFile) {
      uploadedDiscCover = await uploadAsset(discCoverFile, 'cover', createId())
      discCoverPath = uploadedDiscCover
    }
    const result = await adminRequest('featured-album', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        artist,
        trackIds,
        cover: coverPath || null,
        discCover: discCoverPath || null
      })
    })
    const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
    return {
      ...result.featuredAlbum,
      coverPath: result.featuredAlbum.cover || null,
      coverUrl: result.featuredAlbum.cover
        ? catalogAssetUrl(result.featuredAlbum.cover, baseUrl)
        : null,
      discCoverPath: result.featuredAlbum.discCover || null,
      discCoverUrl: result.featuredAlbum.discCover
        ? catalogAssetUrl(result.featuredAlbum.discCover, baseUrl)
        : null
    }
  } catch (error) {
    await Promise.all([
      uploadedCover && removeUploadedAsset(uploadedCover, 'cover'),
      uploadedDiscCover && removeUploadedAsset(uploadedDiscCover, 'cover')
    ].filter(Boolean))
    throw error
  }
}

export async function saveDailyMixToCatalog({ id, title, description, trackIds, coverFile, coverPath }) {
  let uploadedCover
  try {
    if (coverFile) {
      uploadedCover = await uploadAsset(coverFile, 'cover', createId())
      coverPath = uploadedCover
    }
    const result = await adminRequest(`mixes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, trackIds, cover: coverPath || null })
    })
    const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
    return {
      ...result.mix,
      coverUrl: result.mix.cover ? catalogAssetUrl(result.mix.cover, baseUrl) : null,
      coverPath: result.mix.cover || null
    }
  } catch (error) {
    if (uploadedCover) await removeUploadedAsset(uploadedCover, 'cover')
    throw error
  }
}

export async function deleteDailyMixFromCatalog(id) {
  await adminRequest(`mixes/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function saveNotificationsToCatalog(notifications) {
  const result = await adminRequest('notifications', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notifications })
  })
  return result.notifications
}

export async function loadPublicCatalog() {
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
  const catalogUrl = new URL('music/library.json', baseUrl)
  const response = await fetch(catalogUrl, { cache: 'no-store' })
  if (response.status === 404) {
    return {
      tracks: [],
      featuredAlbum: { ...DEFAULT_FEATURED_ALBUM },
      dailyMixes: [],
      notifications: []
    }
  }
  if (!response.ok) {
    throw new Error(`Couldn't load music catalog (${response.status}).`)
  }

  const catalog = await response.json()
  if (!Array.isArray(catalog.tracks)) {
    throw new Error('Music catalog must contain a tracks array.')
  }

  const ids = new Set()
  const tracks = catalog.tracks.map((entry, index) => {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) {
      throw new Error(`Music catalog track ${index + 1} has no valid id.`)
    }
    if (ids.has(entry.id)) {
      throw new Error(`Music catalog contains a duplicate track id: ${entry.id}`)
    }
    if (typeof entry.title !== 'string' || !entry.title.trim()) {
      throw new Error(`Music catalog track ${entry.id} needs a title.`)
    }
    ids.add(entry.id)
    return {
      id: entry.id,
      title: entry.title.trim(),
      artist: ARTIST,
      album: typeof entry.album === 'string' ? entry.album.trim() : '',
      lyrics: typeof entry.lyrics === 'string' ? entry.lyrics : '',
      duration: Number.isFinite(entry.duration) && entry.duration > 0 ? entry.duration : 0,
      audioUrl: catalogAssetUrl(entry.audio, baseUrl),
      coverUrl: entry.cover ? catalogAssetUrl(entry.cover, baseUrl) : null,
      audioPath: entry.audio,
      coverPath: entry.cover || null,
      audio: null,
      cover: null,
      addedAt: Number.isFinite(entry.addedAt) ? entry.addedAt : index
    }
  })

  const featured = catalog.featuredAlbum || DEFAULT_FEATURED_ALBUM
  const featuredTrackIds = Array.isArray(featured.trackIds)
    ? featured.trackIds.filter(id => ids.has(id))
    : []
  const mixIds = new Set()
  const dailyMixes = (Array.isArray(catalog.dailyMixes) ? catalog.dailyMixes : []).map((mix, index) => {
    if (!mix || typeof mix.id !== 'string' || !mix.id.trim() ||
      typeof mix.title !== 'string' || !mix.title.trim() ||
      !Array.isArray(mix.trackIds)) {
      throw new Error(`Music catalog mix ${index + 1} is invalid.`)
    }
    if (mixIds.has(mix.id)) throw new Error(`Music catalog contains a duplicate mix id: ${mix.id}`)
    mixIds.add(mix.id)
    const trackIds = mix.trackIds.filter(id => ids.has(id))
    return {
      id: mix.id,
      title: mix.title.trim(),
      description: typeof mix.description === 'string' ? mix.description.trim() : '',
      trackIds,
      coverPath: mix.cover || null,
      coverUrl: mix.cover ? catalogAssetUrl(mix.cover, baseUrl) : null
    }
  })
  const notificationIds = new Set()
  const notifications = (Array.isArray(catalog.notifications) ? catalog.notifications : [])
    .map((notification, index) => {
      if (!notification || typeof notification.id !== 'string' || !notification.id.trim() ||
        typeof notification.title !== 'string' || !notification.title.trim() ||
        notification.title.trim().length > 120 ||
        typeof notification.message !== 'string' || !notification.message.trim() ||
        notification.message.trim().length > 1000 ||
        !Number.isFinite(notification.createdAt) ||
        !Number.isFinite(new Date(notification.createdAt).getTime())) {
        throw new Error(`Music catalog notification ${index + 1} is invalid.`)
      }
      if (notificationIds.has(notification.id)) {
        throw new Error(`Music catalog contains a duplicate notification id: ${notification.id}`)
      }
      notificationIds.add(notification.id)
      return {
        id: notification.id,
        title: notification.title.trim(),
        message: notification.message.trim(),
        createdAt: notification.createdAt
      }
    })
    .sort((left, right) => right.createdAt - left.createdAt)
  return {
    tracks,
    dailyMixes,
    notifications,
    featuredAlbum: {
      ...DEFAULT_FEATURED_ALBUM,
      ...featured,
      cover: featured.cover ? catalogAssetUrl(featured.cover, baseUrl) : null,
      coverUrl: featured.cover ? catalogAssetUrl(featured.cover, baseUrl) : null,
      coverPath: featured.cover || null,
      discCover: featured.discCover ? catalogAssetUrl(featured.discCover, baseUrl) : null,
      discCoverUrl: featured.discCover ? catalogAssetUrl(featured.discCover, baseUrl) : null,
      discCoverPath: featured.discCover || null,
      trackIds: featuredTrackIds
    }
  }
}
