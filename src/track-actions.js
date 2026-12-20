let openActions = null

document.addEventListener('click', event => {
  if (openActions && !openActions.container.contains(event.target)) {
    openActions.close()
  }
})

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && openActions) {
    const actions = openActions
    actions.close()
    actions.toggle.focus()
  }
})

function trackFilename(track) {
  const source = track.audio?.name || track.audioPath || track.audioUrl || ''
  let extension = ''
  try {
    const pathname = new URL(source, window.location.origin).pathname
    extension = pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] || ''
  } catch {
    extension = ''
  }
  if (!extension && track.audio?.type) {
    extension = ({
      'audio/mpeg': 'mp3',
      'audio/mp4': 'm4a',
      'audio/ogg': 'ogg',
      'audio/wav': 'wav',
      'audio/webm': 'webm'
    })[track.audio.type] || ''
  }
  const title = `${track.title} - ${track.artist}`
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .trim()
  return `${title || track.id}${extension ? `.${extension}` : ''}`
}

function downloadTrack(track, onError) {
  let url
  let temporaryUrl = false
  try {
    if (track.audio instanceof Blob) {
      url = URL.createObjectURL(track.audio)
      temporaryUrl = true
    } else if (track.audioUrl) {
      const sourceUrl = new URL(track.audioUrl, window.location.origin)
      if (sourceUrl.origin !== window.location.origin) {
        throw new Error('Track downloads must come from this app.')
      }
      url = sourceUrl.href
    } else {
      throw new Error('This track has no downloadable audio file.')
    }

    const link = document.createElement('a')
    link.href = url
    link.download = trackFilename(track)
    document.body.append(link)
    link.click()
    link.remove()
    if (temporaryUrl) setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    if (temporaryUrl && url) URL.revokeObjectURL(url)
    onError?.(`Couldn't download ${track.title}: ${error.message}`)
  }
}

export function createTrackActions(track, { icon, onError, onRemove } = {}) {
  const container = document.createElement('div')
  container.className = 'track-actions'

  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.className = 'track-more'
  toggle.setAttribute('aria-label', `More options for ${track.title}`)
  toggle.setAttribute('aria-haspopup', 'menu')
  toggle.setAttribute('aria-expanded', 'false')
  toggle.innerHTML = icon('more', 18)

  const menu = document.createElement('div')
  menu.className = 'track-actions-menu'
  menu.setAttribute('role', 'menu')
  menu.hidden = true

  function close() {
    menu.hidden = true
    toggle.setAttribute('aria-expanded', 'false')
    if (openActions?.container === container) openActions = null
  }

  function addAction(label, action) {
    const item = document.createElement('button')
    item.type = 'button'
    item.setAttribute('role', 'menuitem')
    item.textContent = label
    item.addEventListener('click', () => {
      close()
      action()
    })
    menu.append(item)
  }

  addAction('Download', () => downloadTrack(track, onError))
  if (onRemove) addAction('Remove from playlist', onRemove)

  toggle.addEventListener('click', event => {
    event.stopPropagation()
    if (openActions?.container === container) {
      close()
      return
    }
    openActions?.close()
    menu.hidden = false
    toggle.setAttribute('aria-expanded', 'true')
    openActions = { container, close, toggle }
  })

  container.append(toggle, menu)
  return container
}
