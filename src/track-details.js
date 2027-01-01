export function createTrackDetails({ getPlayer, getLikedTrackIds, coverFor, formatTime, icon, onToggleLike }) {
  const backdrop = document.querySelector('#track-details-backdrop')
  const closeButton = document.querySelector('#close-track-details')
  const likeButton = document.querySelector('#track-details-like')
  const seekSlider = document.querySelector('#track-details-seek')

  function render() {
    const track = getPlayer().currentTrack
    const image = document.querySelector('#track-details-cover')
    image.src = track ? coverFor(track) : ''
    image.alt = track ? `Cover for ${track.title}` : ''
    // Та же обложка идёт в размытый фон модалки
    backdrop.querySelector('.track-details-modal').style
      .setProperty('--cover', track ? `url(${JSON.stringify(coverFor(track))})` : 'none')
    document.querySelector('#track-details-title').textContent = track?.title || ''
    document.querySelector('#track-details-artist').textContent = track?.artist || ''
    document.querySelector('#track-details-album').textContent = track?.album || 'Single'
    document.querySelector('#track-details-duration').textContent = track
      ? `${formatTime(getPlayer().currentTime)} / ${formatTime(track.duration || getPlayer().duration || 0)}`
      : ''
    const duration = getPlayer().duration
    seekSlider.value = duration
      ? String(Math.round(getPlayer().currentTime / duration * Number(seekSlider.max)))
      : '0'
    seekSlider.disabled = !track || !Number.isFinite(duration)
    const lyrics = typeof track?.lyrics === 'string' ? track.lyrics.trim() : ''
    const lyricsBlock = document.querySelector('#track-details-lyrics-block')
    const lyricsEl = document.querySelector('#track-details-lyrics')
    if (lyricsBlock && lyricsEl) {
      lyricsBlock.hidden = !lyrics
      lyricsEl.textContent = lyrics
    }
    document.querySelector('#track-details-status').textContent =
      getPlayer().isPlaying ? 'Now playing' : 'Paused'
    const liked = Boolean(track && getLikedTrackIds().includes(track.id))
    likeButton.disabled = !track
    likeButton.classList.toggle('liked', liked)
    likeButton.setAttribute('aria-pressed', String(liked))
    likeButton.setAttribute('aria-label', track
      ? `${liked ? 'Remove from' : 'Add to'} Liked songs: ${track.title}`
      : 'No track to like')
    likeButton.innerHTML = icon('heart', 18)
  }

  function open() {
    if (!getPlayer().currentTrack) return
    render()
    backdrop.hidden = false
    closeButton.focus()
  }

  function close() {
    backdrop.hidden = true
  }

  document.querySelector('#player-track-cover').addEventListener('click', () => {
    if (typeof window.__openVinylMock === 'function') window.__openVinylMock()
    else open()
  })
  document.querySelector('#now-playing-cover').addEventListener('click', () => {
    if (typeof window.__openVinylMock === 'function') window.__openVinylMock()
    else open()
  })
  closeButton.addEventListener('click', close)
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) close()
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !backdrop.hidden) close()
  })
  likeButton.addEventListener('click', async event => {
    const track = getPlayer().currentTrack
    if (track) {
      await onToggleLike(track, event)
      render()
    }
  })
  seekSlider.addEventListener('input', () => {
    const duration = getPlayer().duration
    if (Number.isFinite(duration)) {
      getPlayer().seek(Number(seekSlider.value) / Number(seekSlider.max) * duration)
    }
  })

  return { render, open, close }
}
