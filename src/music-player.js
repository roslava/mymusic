export function shuffledTracks(tracks) {
  const shuffled = [...tracks]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

export function createMusicPlayer({ onChange, onEnded, onError, onStop }) {
  const audio = new Audio()
  let currentTrack = null
  let activeAudioUrl = null
  let mode = 'library'
  let albumTrackIds = []
  let radioTrackIds = []
  let playingTrack = null

  function finishPlayback() {
    if (!playingTrack) return
    const track = playingTrack
    playingTrack = null
    onStop(track)
  }

  function notifyChange() {
    onChange()
  }

  audio.addEventListener('timeupdate', notifyChange)
  audio.addEventListener('durationchange', notifyChange)
  audio.addEventListener('play', () => {
    playingTrack = currentTrack
    notifyChange()
  })
  audio.addEventListener('pause', notifyChange)
  audio.addEventListener('ended', () => {
    finishPlayback()
    notifyChange()
    onEnded()
  })
  audio.addEventListener('error', () => {
    if (currentTrack) onError(currentTrack)
  })

  return {
    get currentTrack() {
      return currentTrack
    },
    get isPlaying() {
      return Boolean(currentTrack && !audio.paused)
    },
    get paused() {
      return audio.paused
    },
    get currentTime() {
      return audio.currentTime
    },
    get duration() {
      return audio.duration
    },
    get volume() {
      return audio.volume
    },
    get muted() {
      return audio.muted
    },
    get isRadio() {
      return mode === 'radio'
    },

    play: async track => {
      if (!track?.audio && !track?.audioUrl) throw new Error('This track has no audio file.')
      if (currentTrack?.id !== track.id) {
        finishPlayback()
        if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl)
        activeAudioUrl = track.audio ? URL.createObjectURL(track.audio) : null
        currentTrack = track
        audio.src = activeAudioUrl || track.audioUrl
        notifyChange()
      }
      await audio.play()
    },

    pause: () => {
      finishPlayback()
      audio.pause()
    },
    resume: () => audio.play(),
    toggle: () => {
      if (audio.paused) return audio.play()
      finishPlayback()
      return audio.pause()
    },
    seek: time => {
      if (Number.isFinite(audio.duration)) audio.currentTime = time
    },
    setVolume: volume => {
      audio.volume = volume
      audio.muted = false
    },
    toggleMute: () => {
      audio.muted = !audio.muted
      return audio.muted
    },

    setLibraryMode: () => {
      mode = 'library'
      albumTrackIds = []
      radioTrackIds = []
    },
    startAlbum: tracks => {
      mode = 'album'
      albumTrackIds = tracks.map(track => track.id)
      radioTrackIds = []
    },
    startRadio: (firstTrack, tracks) => {
      mode = 'radio'
      albumTrackIds = []
      radioTrackIds = [
        firstTrack.id,
        ...shuffledTracks(tracks.filter(track => track.id !== firstTrack.id)).map(track => track.id)
      ]
      return firstTrack
    },
    playlist: (tracks, featuredTracks = []) => {
      const ids = mode === 'radio' && radioTrackIds.length
        ? radioTrackIds
        : mode === 'album' && albumTrackIds.length
          ? albumTrackIds
          : mode === 'album' && featuredTracks.length
            ? featuredTracks.map(track => track.id)
            : tracks.map(track => track.id)
      const trackById = new Map(tracks.map(track => [track.id, track]))
      return ids.map(id => trackById.get(id)).filter(Boolean)
    },
    startNextRadioCycle: tracks => {
      const currentId = currentTrack?.id
      const nextCycle = shuffledTracks(tracks.filter(track => track.id !== currentId))
      const current = tracks.find(track => track.id === currentId)
      radioTrackIds = [...nextCycle.map(track => track.id), ...(current ? [current.id] : [])]
      return tracks.find(track => track.id === radioTrackIds[0]) || null
    },
    removeFromQueues: id => {
      albumTrackIds = albumTrackIds.filter(trackId => trackId !== id)
      radioTrackIds = radioTrackIds.filter(trackId => trackId !== id)
    },
    clearCurrentTrack: () => {
      finishPlayback()
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      currentTrack = null
      if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl)
      activeAudioUrl = null
      notifyChange()
    }
  }
}
