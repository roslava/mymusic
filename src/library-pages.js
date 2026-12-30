import { createTrackActions } from './track-actions.js'

export function createTrackRow(track, {
  className,
  albumTitle = track.album || '—',
  coverFor,
  formatTime,
  onPlay,
  onToggleLike,
  updateLikeButton,
  icon,
  onError
}) {
  const row = document.createElement('div')
  row.className = `track-row ${className}`
  row.dataset.trackId = track.id

  const play = document.createElement('button')
  play.className = 'track-play'
  play.type = 'button'
  play.setAttribute('aria-label', `Play ${track.title}`)
  const image = document.createElement('img')
  image.src = coverFor(track)
  image.alt = ''
  const overlay = document.createElement('span')
  overlay.className = 'track-play-overlay'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.innerHTML = '<i></i><i></i>'
  play.append(image, overlay)
  play.addEventListener('click', onPlay)

  const name = document.createElement('div')
  name.className = 'track-name'
  const title = document.createElement('h3')
  title.textContent = track.title
  const visualizer = document.createElement('div')
  visualizer.className = 'track-visualizer'
  const spectrum = document.createElement('span')
  spectrum.className = 'audio-spectrum'
  spectrum.setAttribute('aria-hidden', 'true')
  spectrum.innerHTML = '<i></i>'.repeat(16)
  visualizer.append(spectrum)
  const artist = document.createElement('p')
  artist.textContent = track.artist
  name.append(title, artist)

  const album = document.createElement('div')
  album.className = 'track-album'
  album.textContent = albumTitle
  const liked = document.createElement('button')
  liked.className = 'track-like'
  liked.type = 'button'
  liked.addEventListener('click', event => onToggleLike(event))
  updateLikeButton(liked, track)

  const actions = createTrackActions(track, { icon, onError })
  const duration = document.createElement('div')
  duration.className = 'track-time'
  duration.textContent = formatTime(track.duration || 0)
  row.append(play, name, visualizer, album, liked, actions, duration)
  return row
}

function makeLikeButtonUpdater(getLikedTrackIds, icon) {
  return (button, track) => {
    const liked = getLikedTrackIds().includes(track.id)
    button.classList.toggle('liked', liked)
    button.setAttribute('aria-label', `${liked ? 'Remove from' : 'Add to'} Liked songs: ${track.title}`)
    button.setAttribute('aria-pressed', String(liked))
    button.innerHTML = icon('heart', 17)
  }
}

function groupAlbums(tracks) {
  const albums = new Map()
  for (const track of tracks) {
    const title = track.album?.trim() || 'Singles'
    const artist = track.artist?.trim() || 'Unknown artist'
    const key = JSON.stringify([title.toLocaleLowerCase(), artist.toLocaleLowerCase()])
    if (!albums.has(key)) albums.set(key, { key, title, artist, tracks: [] })
    albums.get(key).tracks.push(track)
  }
  return [...albums.values()].sort((a, b) =>
    a.title.localeCompare(b.title) || a.artist.localeCompare(b.artist)
  )
}

export function updateTrackLikeButton(button, track, likedTrackIds, icon) {
  const liked = likedTrackIds.includes(track.id)
  button.classList.toggle('liked', liked)
  button.setAttribute('aria-label', `${liked ? 'Remove from' : 'Add to'} Liked songs: ${track.title}`)
  button.setAttribute('aria-pressed', String(liked))
  button.innerHTML = icon('heart', 17)
}

export function createLibraryPages({
  getTracks,
  getLikedTrackIds,
  getRecentTrackIds,
  coverFor,
  formatTime,
  icon,
  onPlayTrack,
  onToggleLike,
  onError,
  onSelectAlbum,
  onPlayAlbum
}) {
  const updateLikeButton = (button, track) =>
    updateTrackLikeButton(button, track, getLikedTrackIds(), icon)

  function renderLiked() {
    const tracksById = new Map(getTracks().map(track => [track.id, track]))
    const tracks = getLikedTrackIds().map(id => tracksById.get(id)).filter(Boolean)
    const list = document.querySelector('#liked-track-list')
    const empty = document.querySelector('#liked-empty')
    document.querySelector('#liked-track-count').textContent =
      `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`
    empty.textContent = tracks.length ? '' : getTracks().length
      ? 'No liked songs yet. Tap the heart beside a track to add it here.'
      : 'The catalog is empty. Add music in Manage music, then save favorites here.'
    list.replaceChildren(...tracks.map(track => createTrackRow(track, {
      className: 'liked-track-row',
      coverFor,
      formatTime,
      onPlay: () => onPlayTrack(track),
      onToggleLike: event => onToggleLike(track, event),
      updateLikeButton,
      icon,
      onError
    })))
  }

  function renderRecent() {
    const tracksById = new Map(getTracks().map(track => [track.id, track]))
    const tracks = getRecentTrackIds().map(id => tracksById.get(id)).filter(Boolean)
    const pageList = document.querySelector('#recent-page-track-list')
    const pageEmpty = document.querySelector('#recent-page-empty')
    const message = document.querySelector('#recent-message')

    pageEmpty.textContent = tracks.length
      ? ''
      : 'No listening history yet. Play a track from the catalog and it will appear here.'
    document.querySelector('#recent-track-count').textContent =
      `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`
    const makeRows = () => tracks.map(track => createTrackRow(track, {
      className: 'recent-track-row',
      coverFor,
      formatTime,
      onPlay: () => onPlayTrack(track),
      onToggleLike: event => onToggleLike(track, event),
      updateLikeButton,
      icon,
      onError
    }))
    pageList.replaceChildren(...makeRows())
    message.textContent = ''
  }

  function renderAlbumDetail(album) {
    const coverUrl = coverFor(album.tracks[0])
    document.querySelector('#album-detail-cover').src = coverUrl
    document.querySelector('.main').style.setProperty(
      '--album-detail-cover',
      `url(${JSON.stringify(coverUrl)})`
    )
    document.querySelector('#album-detail-title').textContent = album.title
    document.querySelector('#album-detail-artist').textContent = album.artist
    document.querySelector('#album-detail-count').textContent =
      `${album.tracks.length} ${album.tracks.length === 1 ? 'track' : 'tracks'}`
    document.querySelector('#album-play').onclick = () => onPlayAlbum(album, album.tracks[0])

    const list = document.querySelector('#album-track-list')
    list.replaceChildren(...album.tracks.map(track => createTrackRow(track, {
      className: 'album-track-row',
      albumTitle: album.title,
      coverFor,
      formatTime,
      onPlay: () => onPlayAlbum(album, track),
      onToggleLike: event => onToggleLike(track, event),
      updateLikeButton,
      icon,
      onError
    })))
  }

  function renderAlbums(selectedAlbumKey) {
    const albums = groupAlbums(getTracks())
    const selectedAlbum = albums.find(album => album.key === selectedAlbumKey)
    const grid = document.querySelector('#album-grid')
    const empty = document.querySelector('#albums-empty')
    document.querySelector('#albums-count').textContent =
      `${albums.length} ${albums.length === 1 ? 'album' : 'albums'}`
    empty.textContent = albums.length
      ? ''
      : 'The catalog is empty. Add music in Manage music to see albums here.'

    grid.replaceChildren(...albums.map(album => {
      const card = document.createElement('button')
      card.className = 'album-card'
      card.type = 'button'
      card.setAttribute('aria-label', `Open ${album.title} by ${album.artist}`)
      const cover = document.createElement('img')
      cover.src = coverFor(album.tracks[0])
      cover.alt = ''
      const info = document.createElement('span')
      info.className = 'album-card-info'
      const title = document.createElement('strong')
      title.textContent = album.title
      const artist = document.createElement('span')
      artist.textContent = album.artist
      const count = document.createElement('small')
      count.textContent = `${album.tracks.length} ${album.tracks.length === 1 ? 'track' : 'tracks'}`
      info.append(title, artist, count)
      card.append(cover, info)
      card.addEventListener('click', () => onSelectAlbum(album.key))
      return card
    }))

    document.querySelector('#albums-browser').hidden = Boolean(selectedAlbum)
    document.querySelector('#album-detail').hidden = !selectedAlbum
    if (selectedAlbum) renderAlbumDetail(selectedAlbum)
    else document.querySelector('.main').style.removeProperty('--album-detail-cover')
    return selectedAlbum ? selectedAlbum.key : null
  }

  function findAlbumKeyForTrack(trackId) {
    return groupAlbums(getTracks()).find(album =>
      album.tracks.some(track => track.id === trackId)
    )?.key || null
  }

  return { renderAlbums, renderLiked, renderRecent, findAlbumKeyForTrack }
}
