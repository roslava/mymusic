import { createTrackActions } from './track-actions.js'

export function createPlaylistPages({
  getTracks,
  getLikedTrackIds,
  coverFor,
  formatTime,
  icon,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
  onPlay,
  onToggleLike,
  onError
}) {
  const createForm = document.querySelector('#playlist-create-form')
  const createName = document.querySelector('#playlist-create-name')
  const picker = document.querySelector('#playlist-track-picker')

  function showCreateForm() {
    createForm.hidden = false
    createName.focus()
  }

  function makeCard(playlist, tracks) {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'playlist-card'
    card.setAttribute('aria-label', `Open playlist ${playlist.name}`)
    const cover = document.createElement('img')
    const firstTrack = tracks.find(track => playlist.trackIds.includes(track.id))
    if (firstTrack) cover.src = coverFor(firstTrack)
    cover.alt = ''
    const copy = document.createElement('span')
    copy.className = 'playlist-card-copy'
    const name = document.createElement('strong')
    name.textContent = playlist.name
    const count = document.createElement('small')
    count.textContent = `${playlist.trackIds.length} ${playlist.trackIds.length === 1 ? 'track' : 'tracks'}`
    copy.append(name, count)
    card.append(cover, copy)
    card.addEventListener('click', () => onSelect(playlist.id))
    return card
  }

  function makeTrackRow(track, playlist) {
    const row = document.createElement('div')
    row.className = 'track-row playlist-track-row'
    row.dataset.trackId = track.id
    const play = document.createElement('button')
    play.type = 'button'
    play.className = 'track-play'
    play.setAttribute('aria-label', `Play ${track.title}`)
    const cover = document.createElement('img')
    cover.src = coverFor(track)
    cover.alt = ''
    const overlay = document.createElement('span')
    overlay.className = 'track-play-overlay'
    overlay.setAttribute('aria-hidden', 'true')
    overlay.innerHTML = '<i></i><i></i>'
    play.append(cover, overlay)
    play.addEventListener('click', () => onPlay(playlist, track))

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
    album.textContent = track.album || '—'
    const liked = document.createElement('button')
    liked.type = 'button'
    liked.className = 'track-like'
    const isLiked = getLikedTrackIds().includes(track.id)
    liked.classList.toggle('liked', isLiked)
    liked.setAttribute('aria-label', `${isLiked ? 'Remove from' : 'Add to'} Liked songs: ${track.title}`)
    liked.setAttribute('aria-pressed', String(isLiked))
    liked.innerHTML = icon('heart', 17)
    liked.addEventListener('click', () => onToggleLike(track))

    const actions = createTrackActions(track, {
      icon,
      onError,
      onRemove: () => onUpdate({
        ...playlist,
        trackIds: playlist.trackIds.filter(id => id !== track.id)
      })
    })

    const duration = document.createElement('div')
    duration.className = 'track-time'
    duration.textContent = formatTime(track.duration || 0)
    row.append(play, name, visualizer, album, liked, actions, duration)
    return row
  }

  function render(playlists, selectedId) {
    const tracks = getTracks()
    const sidebar = document.querySelector('#playlist-list')
    sidebar.replaceChildren(...playlists.map(playlist => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = playlist.name
      button.classList.toggle('active', playlist.id === selectedId)
      button.setAttribute('aria-current', playlist.id === selectedId ? 'page' : 'false')
      button.addEventListener('click', () => onSelect(playlist.id))
      return button
    }))

    const browser = document.querySelector('#playlists-browser')
    const detail = document.querySelector('#playlist-detail')
    const selected = playlists.find(playlist => playlist.id === selectedId)
    browser.hidden = Boolean(selected)
    detail.hidden = !selected

    const grid = document.querySelector('#playlist-grid')
    document.querySelector('#playlist-count').textContent =
      `${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'}`
    grid.replaceChildren(...playlists.map(playlist => makeCard(playlist, tracks)))
    document.querySelector('#playlists-empty').textContent = playlists.length
      ? ''
      : 'Your playlists will appear here. Create one to collect tracks from your library.'

    if (!selected) return

    document.querySelector('#playlist-detail-title').textContent = selected.name
    document.querySelector('#playlist-detail-count').textContent =
      `${selected.trackIds.length} ${selected.trackIds.length === 1 ? 'track' : 'tracks'}`
    document.querySelector('#playlist-play').disabled = selected.trackIds.length === 0
    const trackById = new Map(tracks.map(track => [track.id, track]))
    const playlistTracks = selected.trackIds.map(id => trackById.get(id)).filter(Boolean)
    document.querySelector('#playlist-track-list').replaceChildren(
      ...playlistTracks.map(track => makeTrackRow(track, selected))
    )
    document.querySelector('#playlist-detail-empty').textContent = playlistTracks.length
      ? ''
      : 'This playlist is empty. Add tracks from your local library.'

    const pickerList = document.querySelector('#playlist-track-options')
    pickerList.replaceChildren(...tracks.map(track => {
      const label = document.createElement('label')
      label.className = 'playlist-track-option'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.value = track.id
      checkbox.checked = selected.trackIds.includes(track.id)
      const cover = document.createElement('img')
      cover.src = coverFor(track)
      cover.alt = ''
      const info = document.createElement('span')
      const title = document.createElement('strong')
      title.textContent = track.title
      const artist = document.createElement('small')
      artist.textContent = track.artist
      info.append(title, artist)
      label.append(checkbox, cover, info)
      return label
    }))
    document.querySelector('#playlist-picker-empty').textContent = tracks.length
      ? ''
      : 'Add music in Manage music before building this playlist.'
  }

  document.querySelector('#playlist-create-page').addEventListener('click', showCreateForm)
  document.querySelector('#playlist-create-cancel').addEventListener('click', () => {
    createForm.reset()
    createForm.hidden = true
  })
  createForm.addEventListener('submit', event => {
    void submitCreate(event)
  })

  async function submitCreate(event) {
    event.preventDefault()
    const name = createName.value.trim()
    if (!name) return
    if (await onCreate(name) === false) return
    createForm.reset()
    createForm.hidden = true
  }
  document.querySelector('#playlist-back').addEventListener('click', () => onSelect(null))
  document.querySelector('#playlist-add-tracks').addEventListener('click', () => {
    picker.hidden = !picker.hidden
  })
  document.querySelector('#playlist-add-selected').addEventListener('click', () => {
    const selected = getCurrentPlaylist()
    if (!selected) return
    const chosenIds = [...document.querySelectorAll('#playlist-track-options input:checked')]
      .map(input => input.value)
    onUpdate({
      ...selected,
      trackIds: [...new Set([...selected.trackIds, ...chosenIds])]
    })
  })
  document.querySelector('#playlist-play').addEventListener('click', () => {
    const selected = getCurrentPlaylist()
    if (selected) {
      const firstTrack = getTracks().find(track => selected.trackIds.includes(track.id))
      if (firstTrack) onPlay(selected, firstTrack)
    }
  })
  document.querySelector('#playlist-delete').addEventListener('click', () => {
    const selected = getCurrentPlaylist()
    if (selected) onDelete(selected.id)
  })

  let currentPlaylists = []
  let currentSelectedId = null
  function getCurrentPlaylist() {
    return currentPlaylists.find(playlist => playlist.id === currentSelectedId)
  }

  return {
    render(playlists, selectedId) {
      currentPlaylists = playlists
      currentSelectedId = selectedId
      render(playlists, selectedId)
    },
    showCreateForm
  }
}
