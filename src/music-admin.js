import { ARTIST } from './artist.js'
import { DEFAULT_FEATURED_ALBUM } from './music-storage.js'
import { getDateLocale } from './i18n.js'
import {
  deleteDailyMixFromCatalog,
  publishTrack,
  saveDailyMixToCatalog,
  saveFeaturedAlbumToCatalog,
  saveNotificationsToCatalog,
  savePublishedTrackOrder,
  updatePublishedTrack,
  createId
} from './music-catalog.js'

export function createMusicAdmin({
  getTracks,
  getFeaturedAlbum,
  setFeaturedAlbum,
  coverFor,
  formatTime,
  onTrackAdded,
  onTrackUpdated,
  onTracksReordered,
  onRemoveTrack,
  getDailyMixes,
  onDailyMixesChanged,
  getNotifications,
  onNotificationsChanged,
  showAdminMessage,
  showAlbumMessage
}) {
  const backdrop = document.querySelector('#admin-backdrop')
  let featuredAlbumCoverUrl = null
  let editingMixId = null

  function getFeaturedAlbumOptions() {
    const groups = new Map()
    const singles = []
    for (const track of getTracks().filter(item => item.audioUrl)) {
      const album = (track.album || '').trim()
      if (!album) {
        singles.push({
          value: `single:${track.id}`,
          title: `Single — ${track.title}`,
          artist: track.artist,
          tracks: [track]
        })
        continue
      }

      const key = album.toLocaleLowerCase()
      if (!groups.has(key)) {
        groups.set(key, { value: `album:${key}`, title: album, tracks: [] })
      }
      groups.get(key).tracks.push(track)
    }

    const albums = [...groups.values()].map(group => {
            return {
        ...group,
        artist: ARTIST
      }
    })
    return [...albums, ...singles]
  }

  function renderFeaturedAlbumOptions() {
    const select = document.querySelector('#featured-album-select')
    const previousValue = select.value
    const options = getFeaturedAlbumOptions()
    const featuredAlbum = getFeaturedAlbum()
    const featuredIds = new Set(featuredAlbum.trackIds)
    const selectedOption = options.find(option =>
      option.tracks.length === featuredIds.size &&
      option.tracks.every(track => featuredIds.has(track.id))
    ) || options.find(option =>
      option.tracks.some(track => featuredIds.has(track.id))
    ) || options.find(option =>
      option.title.toLocaleLowerCase() === featuredAlbum.title.toLocaleLowerCase()
    )
    select.replaceChildren()
    const placeholder = document.createElement('option')
    placeholder.value = ''
    placeholder.textContent = options.length ? 'Select an album or single' : 'Add tracks to choose an album'
    placeholder.disabled = true
    select.append(placeholder)

    for (const option of options) {
      const item = document.createElement('option')
      item.value = option.value
      item.textContent = `${option.title} · ${option.artist}`
      select.append(item)
    }
    select.value = options.some(option => option.value === previousValue)
      ? previousValue
      : selectedOption?.value || ''
  }

  function featuredAlbumArtLabel(album) {
    const label = (album?.artist || album?.title || '').trim()
    if (!label) return ''
    const words = label.split(/\s+/)
    if (words.length <= 1) return label.toLocaleUpperCase()
    const mid = Math.ceil(words.length / 2)
    return `${words.slice(0, mid).join(' ').toLocaleUpperCase()}<br>${words.slice(mid).join(' ').toLocaleUpperCase()}`
  }

  function renderFeaturedAlbum() {
    const album = getFeaturedAlbum()
    document.querySelector('#featured-album-title').textContent = album.title || 'Album of the week'
    document.querySelector('#featured-album-artist').textContent = ARTIST
    document.querySelector('.hero-album-text').innerHTML = featuredAlbumArtLabel(album)
    renderFeaturedAlbumOptions()
    if (featuredAlbumCoverUrl) URL.revokeObjectURL(featuredAlbumCoverUrl)
    featuredAlbumCoverUrl = album.cover && typeof album.cover !== 'string'
      ? URL.createObjectURL(album.cover)
      : null
    const coverUrl = album.coverUrl || (typeof album.cover === 'string' ? album.cover : featuredAlbumCoverUrl)
    const art = document.querySelector('.hero-art')
    document.querySelector('.main').style.setProperty(
      '--featured-cover',
      coverUrl ? `url(${JSON.stringify(coverUrl)})` : 'none'
    )
    art.style.backgroundImage = coverUrl
      ? `linear-gradient(90deg, rgba(20, 28, 23, .12), rgba(20, 28, 23, .08)), url("${coverUrl}")`
      : ''
    art.classList.toggle('has-custom-cover', Boolean(coverUrl))
  }

  function startDrag(event, row, list) {
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    row.classList.add('is-dragging')
    const move = ({ clientY }) => {
      const next = [...list.children].find(other => {
        if (other === row) return false
        const box = other.getBoundingClientRect()
        return clientY < box.top + box.height / 2
      })
      // Двигаем соседей, а не саму строку: иначе пропадает захват указателя
      const rows = [...list.children]
      const from = rows.indexOf(row)
      const to = next ? rows.indexOf(next) : rows.length
      if (to < from) rows.slice(to, from).reverse().forEach(other => row.after(other))
      else if (to > from + 1) rows.slice(from + 1, to).forEach(other => row.before(other))
      // У краёв окна список прокручивается сам
      const panel = list.closest('dialog, .admin-modal, [role="dialog"]') || list.parentElement
      if (clientY > window.innerHeight - 60) panel.scrollBy(0, 12)
      if (clientY < 60) panel.scrollBy(0, -12)
    }
    const stop = () => {
      row.classList.remove('is-dragging')
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('lostpointercapture', stop)
      saveOrder(list)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('lostpointercapture', stop)
  }

  async function saveOrder(list) {
    const ids = [...list.children].map(row => row.dataset.id)
    if (ids.join() === getTracks().map(track => track.id).join()) return
    try {
      await savePublishedTrackOrder(ids)
      await onTracksReordered?.(ids)
      showAdminMessage('Track order saved.')
    } catch (error) {
      showAdminMessage(`Couldn't save the order: ${error.message}`, true)
      renderTracks()
    }
  }

  function renderTracks() {
    const list = document.querySelector('#admin-track-list')
    const tracks = getTracks()
    list.replaceChildren(...tracks.map(track => {
      const row = document.createElement('div')
      row.className = 'admin-track is-sortable'
      row.dataset.id = track.id
      const handle = document.createElement('button')
      handle.type = 'button'
      handle.className = 'admin-drag'
      handle.textContent = '⋮⋮'
      handle.setAttribute('aria-label', 'Drag to reorder')
      handle.addEventListener('pointerdown', event => startDrag(event, row, list))
      handle.addEventListener('keydown', event => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
        if (!step) return
        event.preventDefault()
        const neighbour = step < 0 ? row.previousElementSibling : row.nextElementSibling
        if (!neighbour) return
        if (step < 0) neighbour.before(row)
        else neighbour.after(row)
        handle.focus()
        saveOrder(list)
      })
      const image = document.createElement('img')
      image.src = coverFor(track)
      image.alt = ''
      const info = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = track.title
      const artist = document.createElement('span')
      artist.textContent = track.artist
      info.append(title, artist)
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.textContent = 'Remove'
      remove.addEventListener('click', () => onRemoveTrack(track))

      const editor = document.createElement('details')
      editor.className = 'admin-track-lyrics'
      const summary = document.createElement('summary')
      summary.textContent = 'Edit track'
      const field = (labelText, control) => {
        const label = document.createElement('label')
        const caption = document.createElement('span')
        caption.textContent = labelText
        label.append(caption, control)
        return label
      }
      const titleInput = document.createElement('input')
      titleInput.maxLength = 120
      titleInput.value = track.title
      const albumInput = document.createElement('input')
      albumInput.maxLength = 120
      albumInput.value = track.album || ''
      const coverInput = document.createElement('input')
      coverInput.type = 'file'
      coverInput.accept = 'image/*'
      const textarea = document.createElement('textarea')
      textarea.maxLength = 20000
      textarea.rows = 6
      textarea.value = typeof track.lyrics === 'string' ? track.lyrics : ''
      const actions = document.createElement('div')
      actions.className = 'admin-lyrics-actions'
      const save = document.createElement('button')
      save.type = 'button'
      save.className = 'admin-lyrics-save'
      save.textContent = 'Save changes'
      save.addEventListener('click', async () => {
        if (!titleInput.value.trim()) {
          showAdminMessage('Track title is required.', true)
          return
        }
        save.disabled = true
        try {
          const changes = await updatePublishedTrack(track.id, {
            title: titleInput.value.trim(),
            album: albumInput.value.trim(),
            lyrics: textarea.value,
            coverFile: coverInput.files[0]
          })
          await onTrackUpdated?.({ ...track, ...changes })
          showAdminMessage('Track saved.')
          renderTracks()
        } catch (error) {
          showAdminMessage(`Couldn't save the track: ${error.message}`, true)
          save.disabled = false
        }
      })
      actions.append(save)
      editor.append(summary, field('Title', titleInput), field('Album', albumInput),
        field('New cover', coverInput), field('Lyrics', textarea), actions)

      row.append(handle, image, info, remove, editor)
      return row
    }))
    document.querySelector('#track-count').textContent =
      `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`
    renderFeaturedAlbumOptions()
    renderMixTrackOptions()
    renderDailyMixes()
  }

  function renderMixTrackOptions(selectedTrackIds = null) {
    const options = document.querySelector('#mix-track-options')
    options.replaceChildren()
    const tracks = getTracks().filter(track => track.audioUrl)
    if (!tracks.length) {
      const empty = document.createElement('p')
      empty.className = 'album-picker-empty'
      empty.textContent = 'Add tracks using the form above, then select them here.'
      options.append(empty)
      return
    }

    const selected = selectedTrackIds || getDailyMixes().find(mix => mix.id === editingMixId)?.trackIds || []
    for (const track of tracks) {
      const label = document.createElement('label')
      label.className = 'album-track-option'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.value = track.id
      checkbox.checked = selected.includes(track.id)
      const title = document.createElement('span')
      title.textContent = track.title
      const artist = document.createElement('small')
      artist.textContent = track.artist
      label.append(checkbox, title, artist)
      options.append(label)
    }
  }

  function resetMixForm() {
    editingMixId = null
    document.querySelector('#mix-form').reset()
    document.querySelector('#mix-form-title').textContent = 'Create a mix'
    document.querySelector('#mix-form button[type="submit"]').textContent = 'Save mix'
    document.querySelector('#cancel-mix-edit').hidden = true
    document.querySelector('#mix-message').textContent = ''
    renderMixTrackOptions([])
  }

  function editMix(mix) {
    editingMixId = mix.id
    document.querySelector('#mix-title').value = mix.title
    document.querySelector('#mix-description').value = mix.description
    document.querySelector('#mix-cover').value = ''
    document.querySelector('#mix-form-title').textContent = 'Edit mix'
    document.querySelector('#mix-form button[type="submit"]').textContent = 'Save changes'
    document.querySelector('#cancel-mix-edit').hidden = false
    document.querySelector('#mix-message').textContent = ''
    renderMixTrackOptions(mix.trackIds)
    document.querySelector('#mix-title').focus()
  }

  function renderDailyMixes() {
    const list = document.querySelector('#admin-mix-list')
    const mixes = getDailyMixes()
    list.replaceChildren(...mixes.map(mix => {
      const firstTrack = getTracks().find(track => mix.trackIds.includes(track.id))
      const row = document.createElement('div')
      row.className = 'admin-track'
      const image = document.createElement('img')
      image.src = firstTrack ? coverFor(firstTrack) : ''
      image.alt = ''
      const info = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = mix.title
      const description = document.createElement('span')
      description.textContent = `${mix.trackIds.length} ${mix.trackIds.length === 1 ? 'track' : 'tracks'}`
      info.append(title, description)
      const actions = document.createElement('div')
      actions.className = 'admin-mix-actions'
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.textContent = 'Edit'
      edit.addEventListener('click', () => editMix(mix))
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.textContent = 'Remove'
      remove.addEventListener('click', async () => {
        try {
          await deleteDailyMixFromCatalog(mix.id)
          onDailyMixesChanged(mixes.filter(item => item.id !== mix.id))
          if (editingMixId === mix.id) resetMixForm()
          renderDailyMixes()
          document.querySelector('#mix-message').textContent = 'Mix removed from the project.'
        } catch (error) {
          document.querySelector('#mix-message').textContent = `Couldn't remove mix: ${error.message}`
          document.querySelector('#mix-message').classList.add('error')
        }
      })
      actions.append(edit, remove)
      row.append(image, info, actions)
      return row
    }))
    document.querySelector('#mix-count').textContent =
      `${mixes.length} ${mixes.length === 1 ? 'mix' : 'mixes'}`
  }

  function renderNotifications() {
    const list = document.querySelector('#admin-notification-list')
    const notifications = getNotifications()
    list.replaceChildren(...notifications.map(notification => {
      const row = document.createElement('div')
      row.className = 'admin-track admin-notification'
      const info = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = notification.title
      const message = document.createElement('span')
      message.textContent = notification.message
      const date = document.createElement('small')
      date.textContent = new Intl.DateTimeFormat(getDateLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(notification.createdAt)
      info.append(title, message, date)
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.textContent = 'Remove'
      remove.addEventListener('click', async () => {
        const status = document.querySelector('#notification-message-status')
        status.classList.remove('error')
        try {
          const updated = await saveNotificationsToCatalog(
            notifications.filter(item => item.id !== notification.id)
          )
          onNotificationsChanged(updated)
          renderNotifications()
          status.textContent = 'Notification removed.'
        } catch (error) {
          status.textContent = `Couldn't remove notification: ${error.message}`
          status.classList.add('error')
        }
      })
      row.append(info, remove)
      return row
    }))
    document.querySelector('#notification-count').textContent =
      `${notifications.length} ${notifications.length === 1 ? 'notification' : 'notifications'}`
  }

  async function loadAlbum(album) {
    setFeaturedAlbum(album || DEFAULT_FEATURED_ALBUM)
    renderFeaturedAlbum()
  }

  function open() {
    backdrop.hidden = false
    selectAdminTab('tracks')
    if (window.matchMedia('(min-width: 761px)').matches) {
      document.querySelector('#audio-file').focus()
    }
  }

  function close() {
    backdrop.hidden = true
  }

  function selectAdminTab(name, { focus = false } = {}) {
    const tabs = [...document.querySelectorAll('[data-admin-tab]')]
    for (const tab of tabs) {
      const selected = tab.dataset.adminTab === name
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected
    }
    if (focus) {
      tabs.find(tab => tab.dataset.adminTab === name)?.focus()
    }
  }

  document.querySelector('.admin-tabs').addEventListener('click', event => {
    const tab = event.target.closest('[data-admin-tab]')
    if (tab) selectAdminTab(tab.dataset.adminTab)
  })

  document.querySelector('.admin-tabs').addEventListener('keydown', event => {
    const tabs = [...document.querySelectorAll('[data-admin-tab]')]
    const currentIndex = tabs.indexOf(event.target)
    if (currentIndex < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (currentIndex + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    selectAdminTab(tabs[nextIndex].dataset.adminTab, { focus: true })
  })

  document.querySelector('#open-admin').addEventListener('click', open)
  document.querySelector('#open-admin-header').addEventListener('click', open)
  document.querySelector('#close-admin').addEventListener('click', close)
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) close()
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') close()
  })

  document.querySelector('#audio-file').addEventListener('change', event => {
    const file = event.target.files[0]
    const title = document.querySelector('#track-title')
    if (file && !title.value) title.value = file.name.replace(/\.[^.]+$/, '')
  })

  document.querySelector('#track-form').addEventListener('submit', async event => {
    event.preventDefault()
    const audioFile = document.querySelector('#audio-file').files[0]
    const coverFile = document.querySelector('#cover-file').files[0]
    if (!audioFile || !audioFile.type.startsWith('audio/')) {
      showAdminMessage('Choose a valid audio file.', true)
      return
    }
    if (coverFile && !coverFile.type.startsWith('image/')) {
      showAdminMessage('Choose a valid image for the cover.', true)
      return
    }
    const title = document.querySelector('#track-title').value.trim()
    const artist = ARTIST
    const album = document.querySelector('#track-album').value.trim()
    const lyrics = document.querySelector('#track-lyrics')?.value.trim() || ''
    if (!title) {
      showAdminMessage('Track title is required.', true)
      return
    }

    let temporaryUrl
    try {
      temporaryUrl = URL.createObjectURL(audioFile)
      const probe = new Audio(temporaryUrl)
      await new Promise(resolve => {
        probe.addEventListener('loadedmetadata', resolve, { once: true })
        probe.addEventListener('error', resolve, { once: true })
      })
      const track = await publishTrack({
        title,
        artist,
        album,
        lyrics,
        audioFile,
        coverFile: coverFile || null,
        duration: probe.duration || 0
      })
      await onTrackAdded(track)
      event.target.reset()
      showAdminMessage('Track added to the project. Build and deploy to publish it.')
    } catch (error) {
      showAdminMessage(`Couldn't add track to the project: ${error.message}`, true)
    } finally {
      if (temporaryUrl) URL.revokeObjectURL(temporaryUrl)
    }
  })

  document.querySelector('#mix-form').addEventListener('submit', async event => {
    event.preventDefault()
    const title = document.querySelector('#mix-title').value.trim()
    const description = document.querySelector('#mix-description').value.trim()
    const coverFile = document.querySelector('#mix-cover').files[0] || null
    const trackIds = [...document.querySelectorAll('#mix-track-options input:checked')]
      .map(input => input.value)
    const message = document.querySelector('#mix-message')
    message.classList.remove('error')
    if (!title || !trackIds.length) {
      message.textContent = 'Enter a name and select at least one track.'
      message.classList.add('error')
      return
    }
    if (coverFile && !coverFile.type.startsWith('image/')) {
      message.textContent = 'Choose a valid image for the mix cover.'
      message.classList.add('error')
      return
    }
    const previousMix = getDailyMixes().find(mix => mix.id === editingMixId)
    const mix = {
      id: editingMixId || createId(),
      title,
      description,
      trackIds,
      coverFile,
      coverPath: previousMix?.coverPath || null
    }
    try {
      const savedMix = await saveDailyMixToCatalog(mix)
      const mixes = getDailyMixes().filter(item => item.id !== savedMix.id)
      onDailyMixesChanged([...mixes, savedMix])
      renderDailyMixes()
      resetMixForm()
      message.textContent = 'Mix saved to the project.'
    } catch (error) {
      message.textContent = `Couldn't save mix: ${error.message}`
      message.classList.add('error')
    }
  })

  document.querySelector('#notification-form').addEventListener('submit', async event => {
    event.preventDefault()
    const title = document.querySelector('#notification-title').value.trim()
    const message = document.querySelector('#notification-message').value.trim()
    const status = document.querySelector('#notification-message-status')
    status.classList.remove('error')
    if (!title || !message) {
      status.textContent = 'Enter a title and message.'
      status.classList.add('error')
      return
    }
    if (getNotifications().length >= 100) {
      status.textContent = 'Remove an older notification before publishing another.'
      status.classList.add('error')
      return
    }
    try {
      const updated = await saveNotificationsToCatalog([{
        id: createId(),
        title,
        message,
        createdAt: Date.now()
      }, ...getNotifications()])
      onNotificationsChanged(updated)
      renderNotifications()
      event.target.reset()
      status.textContent = 'Notification published to the project.'
    } catch (error) {
      status.textContent = `Couldn't publish notification: ${error.message}`
      status.classList.add('error')
    }
  })

  document.querySelector('#cancel-mix-edit').addEventListener('click', resetMixForm)

  document.querySelector('#album-form').addEventListener('submit', async event => {
    event.preventDefault()
    const selectedAlbum = getFeaturedAlbumOptions().find(option =>
      option.value === document.querySelector('#featured-album-select').value
    )
    const coverFile = document.querySelector('#featured-cover').files[0]
    const discCoverFile = document.querySelector('#featured-disc-cover').files[0]
    if (!selectedAlbum) {
      showAlbumMessage('Choose an album or single from the catalog.', true)
      return
    }
    if (coverFile && !coverFile.type.startsWith('image/')) {
      showAlbumMessage('Choose a valid image for the album cover.', true)
      return
    }
    if (discCoverFile && !discCoverFile.type.startsWith('image/')) {
      showAlbumMessage('Choose a valid image for the vinyl center label.', true)
      return
    }
    const previousAlbum = getFeaturedAlbum()
    try {
      const album = await saveFeaturedAlbumToCatalog({
        title: selectedAlbum.title,
        artist: selectedAlbum.artist,
        trackIds: selectedAlbum.tracks.map(track => track.id),
        coverFile: coverFile || null,
        coverPath: previousAlbum.coverPath,
        discCoverFile: discCoverFile || null,
        discCoverPath: previousAlbum.discCoverPath
      })
      setFeaturedAlbum(album)
      renderFeaturedAlbum()
      document.querySelector('#featured-disc-cover').value = ''
      showAlbumMessage('Album of the week saved to the project.')
    } catch (error) {
      setFeaturedAlbum(previousAlbum)
      renderFeaturedAlbum()
      showAlbumMessage(`Couldn't save album of the week to the project: ${error.message}`, true)
    }
  })

  document.querySelector('#reset-featured-album').addEventListener('click', async () => {
    const previousAlbum = getFeaturedAlbum()
    try {
      const album = await saveFeaturedAlbumToCatalog(DEFAULT_FEATURED_ALBUM)
      setFeaturedAlbum(album)
      renderFeaturedAlbum()
      document.querySelector('#featured-cover').value = ''
      document.querySelector('#featured-disc-cover').value = ''
      showAlbumMessage('Default album saved to the project.')
    } catch (error) {
      setFeaturedAlbum(previousAlbum)
      renderFeaturedAlbum()
      showAlbumMessage(`Couldn't restore the default album: ${error.message}`, true)
    }
  })

  return {
    open,
    close,
    loadAlbum,
    renderFeaturedAlbum,
    renderFeaturedAlbumOptions,
    renderTracks,
    renderNotifications,
    renderDailyMixes
  }
}
