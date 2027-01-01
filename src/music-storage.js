import { ARTIST } from './artist.js'
const DB_NAME = 'tempo-local-music'
const DB_VERSION = 2

export const DEFAULT_FEATURED_ALBUM = {
  title: '',
  artist: ARTIST,
  trackIds: [],
  discCover: null,
  discCoverUrl: null,
  discCoverPath: null
}

function openMusicDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('tracks')) db.createObjectStore('tracks', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionResult(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

async function withTransaction(stores, mode, execute) {
  const db = await openMusicDb()
  try {
    const transaction = db.transaction(stores, mode)
    const result = execute(transaction)
    await transactionResult(transaction)
    return result
  } finally {
    db.close()
  }
}

export async function loadLibraryData({ includeStoredTracks = true, catalogTracks = [] } = {}) {
  const { tracks, recent, liked, playlists } = await withTransaction(
    ['tracks', 'settings'],
    'readonly',
    transaction => ({
      tracks: transaction.objectStore('tracks').getAll(),
      recent: transaction.objectStore('settings').get('recent-tracks'),
      liked: transaction.objectStore('settings').get('liked-tracks'),
      playlists: transaction.objectStore('settings').get('playlists')
    })
  )
  const storedTracks = tracks.result.sort((a, b) => b.addedAt - a.addedAt)
  const availableTracks = includeStoredTracks ? [...storedTracks, ...catalogTracks] : catalogTracks
  const trackIds = new Set(availableTracks.map(track => track.id))
  return {
    tracks: includeStoredTracks ? storedTracks : [],
    recentTrackIds: (recent.result?.trackIds || []).filter(id => trackIds.has(id)),
    likedTrackIds: (liked.result?.trackIds || []).filter(id => trackIds.has(id)),
    playlists: (playlists.result?.playlists || []).map(playlist => ({
      ...playlist,
      trackIds: (playlist.trackIds || []).filter(id => trackIds.has(id))
    }))
  }
}

export function savePlaylists(playlists) {
  return withTransaction('settings', 'readwrite', transaction => {
    transaction.objectStore('settings').put({ id: 'playlists', playlists })
  })
}

export async function loadFeaturedAlbum() {
  const { result } = await withTransaction(
    'settings',
    'readonly',
    transaction => transaction.objectStore('settings').get('featured-album')
  )
  return result ? { ...DEFAULT_FEATURED_ALBUM, ...result } : DEFAULT_FEATURED_ALBUM
}

export function saveFeaturedAlbum(album) {
  return withTransaction('settings', 'readwrite', transaction => {
    transaction.objectStore('settings').put({ ...album, id: 'featured-album' })
  })
}

export function saveTrack(track) {
  return withTransaction('tracks', 'readwrite', transaction => {
    transaction.objectStore('tracks').put(track)
  })
}

export function deleteTrack(id) {
  return withTransaction('tracks', 'readwrite', transaction => {
    transaction.objectStore('tracks').delete(id)
  })
}

export function saveRecentTrackIds(trackIds) {
  return withTransaction('settings', 'readwrite', transaction => {
    transaction.objectStore('settings').put({ id: 'recent-tracks', trackIds })
  })
}

export function saveLikedTrackIds(trackIds) {
  return withTransaction('settings', 'readwrite', transaction => {
    transaction.objectStore('settings').put({ id: 'liked-tracks', trackIds })
  })
}
