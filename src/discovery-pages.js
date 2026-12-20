function createSearchResult(track, coverFor, onSelect) {
  const option = document.createElement('button')
  option.className = 'search-result'
  option.type = 'button'
  option.setAttribute('aria-label', `Play ${track.title} by ${track.artist}`)
  const image = document.createElement('img')
  image.src = coverFor(track)
  image.alt = ''
  const info = document.createElement('span')
  info.className = 'search-result-info'
  const title = document.createElement('strong')
  title.textContent = track.title
  const details = document.createElement('small')
  details.textContent = [track.artist, track.album].filter(Boolean).join(' · ')
  info.append(title, details)
  const playLabel = document.createElement('span')
  playLabel.className = 'search-play-label'
  playLabel.textContent = 'Play'
  option.append(image, info, playLabel)
  option.addEventListener('click', onSelect)
  return option
}

export function createDiscoveryPages({
  getTracks,
  getPlayer,
  getActivePlaylist,
  coverFor,
  icon,
  shuffledTracks,
  onPlayTrack,
  onPlayLibraryTrack,
  onTuneRadio,
  onRenderQueue
}) {
  function findTracks(query) {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return [...getTracks()]
    return getTracks().filter(track =>
      [track.title, track.artist, track.album].some(value => value?.toLocaleLowerCase().includes(normalizedQuery))
    )
  }

  function renderSearchResults() {
    const input = document.querySelector('#music-search')
    const results = document.querySelector('#search-results')
    const query = input.value.trim().toLocaleLowerCase()
    results.replaceChildren()
    if (!query) {
      results.hidden = true
      input.setAttribute('aria-expanded', 'false')
      return []
    }

    const matches = findTracks(query).slice(0, 8)
    if (!matches.length) {
      const empty = document.createElement('p')
      empty.className = 'search-empty'
      empty.textContent = getTracks().length
        ? 'No matching tracks in your library.'
        : 'Your library is empty. Add music in Manage music to search it.'
      results.append(empty)
    } else {
      const heading = document.createElement('p')
      heading.className = 'search-heading'
      heading.textContent = `Your music · ${matches.length}${matches.length === 8 ? '+' : ''}`
      results.append(heading)
      for (const track of matches) results.append(createSearchResult(track, coverFor, () => {
        getPlayer().setLibraryMode()
        onRenderQueue()
        results.hidden = true
        input.setAttribute('aria-expanded', 'false')
        onPlayTrack(track)
      }))
    }
    results.hidden = false
    input.setAttribute('aria-expanded', 'true')
    return matches
  }

  function renderSearchPage() {
    const input = document.querySelector('#search-page-input')
    const results = document.querySelector('#search-page-results')
    const empty = document.querySelector('#search-page-empty')
    const query = input.value.trim()
    const matches = findTracks(query)
    results.replaceChildren(...matches.map(track =>
      createSearchResult(track, coverFor, () => onPlayLibraryTrack(track))
    ))
    document.querySelector('#search-page-results-title').textContent = query ? 'Search results' : 'Your music'
    document.querySelector('#search-page-count').textContent =
      `${matches.length} ${matches.length === 1 ? 'track' : 'tracks'}`
    empty.textContent = matches.length
      ? ''
      : query
        ? 'No matching tracks. Try another title, artist, or album.'
        : 'Your library is empty. Add tracks using Manage music, then find them here.'
  }

  function renderRadioPage() {
    const list = document.querySelector('#radio-track-list')
    const empty = document.querySelector('#radio-empty')
    const player = getPlayer()
    const tracks = player.isRadio ? getActivePlaylist() : shuffledTracks(getTracks())
    list.replaceChildren(...tracks.map(track =>
      createSearchResult(track, coverFor, () => onTuneRadio(track))
    ))
    document.querySelector('#radio-track-count').textContent =
      `${getTracks().length} ${getTracks().length === 1 ? 'track' : 'tracks'}`
    document.querySelector('#radio-station-summary').textContent = getTracks().length
      ? `${getTracks().length} ${getTracks().length === 1 ? 'song' : 'songs'} in your personal station. No repeats until each has played.`
      : 'Add music to your library to start a personal station.'
    empty.textContent = getTracks().length
      ? ''
      : 'Your station is empty. Add audio files in Manage music to start listening.'
    const button = document.querySelector('#radio-start')
    button.querySelector('span').textContent = player.isRadio && player.currentTrack
      ? player.paused ? 'Resume radio' : 'Pause radio'
      : 'Start radio'
    button.disabled = !getTracks().length
    updateRadioStatus()
  }

  function updateRadioStatus() {
    const button = document.querySelector('#radio-start')
    if (!button) return
    const player = getPlayer()
    button.querySelector('span').textContent = player.isRadio && player.currentTrack
      ? player.paused ? 'Resume radio' : 'Pause radio'
      : 'Start radio'
    document.querySelector('#radio-status').textContent = player.isRadio && player.currentTrack
      ? `${player.paused ? 'Paused' : 'On air'} · ${player.currentTrack.title}`
      : getTracks().length ? 'Ready when you are' : 'No music in your library'
  }

  return { renderSearchResults, renderSearchPage, renderRadioPage, updateRadioStatus }
}
