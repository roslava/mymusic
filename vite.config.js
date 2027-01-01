import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { defineConfig } from 'vite'

const uuidPattern = /^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/i
const audioExtensions = new Set(['aac', 'flac', 'm4a', 'mp3', 'ogg', 'opus', 'wav', 'webm'])
const imageExtensions = new Set(['gif', 'jpeg', 'jpg', 'png', 'webp'])
const maxAudioBytes = 500 * 1024 * 1024
const maxImageBytes = 20 * 1024 * 1024

function respond(response, status, payload) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(payload))
}

async function readJson(request, maxBytes = 1024 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxBytes) throw Object.assign(new Error('Request body is too large.'), { status: 413 })
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 })
  }
}

function localMusicAdmin() {
  let root
  let base = '/'

  async function readCatalog() {
    const catalogPath = path.join(root, 'public', 'music', 'library.json')
    const emptyCatalog = {
      version: 1,
      featuredAlbum: { title: '', artist: '', trackIds: [] },
      dailyMixes: [],
      notifications: [],
      tracks: []
    }
    try {
      const catalog = JSON.parse(await readFile(catalogPath, 'utf8'))
      if (!Array.isArray(catalog.tracks)) throw new Error('Music catalog must contain a tracks array.')
      return { catalogPath, catalog }
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        await mkdir(path.dirname(catalogPath), { recursive: true })
        return { catalogPath, catalog: emptyCatalog }
      }
      throw error
    }
  }

  async function writeCatalog(catalogPath, catalog) {
    const temporaryPath = `${catalogPath}.${randomUUID()}.tmp`
    try {
      await writeFile(temporaryPath, `${JSON.stringify(catalog, null, 2)}\n`, { flag: 'wx' })
      await rename(temporaryPath, catalogPath)
    } catch (error) {
      await rm(temporaryPath, { force: true })
      throw error
    }
  }

  function resolveAsset(assetPath, folder, id) {
    if (typeof assetPath !== 'string') return null
    const match = new RegExp(`^music/${folder}/${id}\\.([a-z0-9]{1,8})$`, 'i').exec(assetPath)
    const allowed = folder === 'tracks' ? audioExtensions : imageExtensions
    if (!match || !allowed.has(match[1].toLowerCase())) return null
    return path.join(root, 'public', 'music', folder, `${id}.${match[1].toLowerCase()}`)
  }

  function isPrivateHostname(hostname) {
    if (!hostname) return false
    const name = hostname.replace(/^\[(.*)\]$/, '$1').toLowerCase()
    if (name === 'localhost' || name === '127.0.0.1' || name === '::1' || name === '0.0.0.0') {
      return true
    }
    if (name.endsWith('.local')) return true
    const parts = name.split('.').map(part => Number(part))
    if (parts.length === 4 && parts.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) {
      const [a, b] = parts
      if (a === 10 || a === 127) return true
      if (a === 192 && b === 168) return true
      if (a === 172 && b >= 16 && b <= 31) return true
      if (a === 169 && b === 254) return true
    }
    return false
  }

  function isLocalRequest(request) {
    const origin = request.headers.origin
    const host = request.headers.host
    if (!host) return false
    try {
      const hostUrl = new URL(`http://${host}`)
      if (!isPrivateHostname(hostUrl.hostname)) return false
      // Same-origin browser requests always send Origin for these POSTs.
      // Allow missing Origin for same-machine tools while still requiring a private host.
      if (!origin) return true
      const originUrl = new URL(origin)
      return originUrl.protocol === 'http:' &&
        originUrl.host === hostUrl.host &&
        isPrivateHostname(originUrl.hostname)
    } catch {
      return false
    }
  }

  return {
    name: 'tempo-local-music-admin',
    apply: 'serve',
    configResolved(config) {
      root = config.root
      base = config.base.startsWith('/') ? config.base : '/'
      if (!base.endsWith('/')) base += '/'
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url || '/', 'http://localhost')
        const basePath = base === '/' ? '' : base.slice(0, -1)
        const route = requestUrl.pathname.startsWith(`${basePath}/__tempo/music`)
          ? requestUrl.pathname.slice(basePath.length + '/__tempo/music'.length)
          : null
        if (route === null) {
          next()
          return
        }

        if (!isLocalRequest(request)) {
          respond(response, 403, { error: 'Music publishing is only available from this computer.' })
          return
        }

        try {
          if (request.method === 'POST' && route.startsWith('/assets/')) {
            const match = /^\/assets\/(audio|cover)\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(route)
            if (!match || !uuidPattern.test(match[2])) {
              respond(response, 400, { error: 'Invalid music asset name.' })
              return
            }
            const [, type, id, extension] = match
            const allowed = type === 'audio' ? audioExtensions : imageExtensions
            const normalizedExtension = extension.toLowerCase()
            if (!allowed.has(normalizedExtension)) {
              respond(response, 415, { error: 'This file type is not supported.' })
              return
            }
            const contentType = String(request.headers['content-type'] || '')
            if (!contentType.startsWith(type === 'audio' ? 'audio/' : 'image/')) {
              respond(response, 415, { error: 'The uploaded file has an invalid content type.' })
              return
            }

            const folder = type === 'audio' ? 'tracks' : 'covers'
            const directory = path.join(root, 'public', 'music', folder)
            const destination = path.join(directory, `${id}.${normalizedExtension}`)
            const temporaryPath = `${destination}.${randomUUID()}.tmp`
            let size = 0
            const maxBytes = type === 'audio' ? maxAudioBytes : maxImageBytes
            await mkdir(directory, { recursive: true })
            try {
              await pipeline(
                request,
                new Transform({
                  transform(chunk, encoding, callback) {
                    size += chunk.length
                    callback(size > maxBytes
                      ? Object.assign(new Error('Uploaded file is too large.'), { status: 413 })
                      : null, chunk)
                  }
                }),
                createWriteStream(temporaryPath, { flags: 'wx' })
              )
              await rename(temporaryPath, destination)
            } catch (error) {
              await rm(temporaryPath, { force: true })
              throw error
            }
            respond(response, 201, {
              path: `music/${folder}/${id}.${normalizedExtension}`
            })
            return
          }

          if (request.method === 'DELETE' && route.startsWith('/assets/')) {
            const match = /^\/assets\/(audio|cover)\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(route)
            if (!match || !uuidPattern.test(match[2])) {
              respond(response, 400, { error: 'Invalid music asset name.' })
              return
            }
            const [, type, id, extension] = match
            const destination = resolveAsset(
              `music/${type === 'audio' ? 'tracks' : 'covers'}/${id}.${extension}`,
              type === 'audio' ? 'tracks' : 'covers',
              id
            )
            if (destination) await rm(destination, { force: true })
            respond(response, 200, { ok: true })
            return
          }

          if (request.method === 'POST' && route === '/tracks') {
            const entry = await readJson(request)
            if (!entry || !uuidPattern.test(entry.id || '') ||
              typeof entry.title !== 'string' || !entry.title.trim() ||
              typeof entry.artist !== 'string' || !entry.artist.trim()) {
              respond(response, 400, { error: 'Track title and artist are required.' })
              return
            }
            const audioPath = resolveAsset(entry.audio, 'tracks', entry.id)
            const coverPath = entry.cover ? resolveAsset(entry.cover, 'covers', entry.id) : null
            if (!audioPath || (entry.cover && !coverPath)) {
              respond(response, 400, { error: 'Track files are missing or invalid.' })
              return
            }
            await stat(audioPath)
            if (coverPath) await stat(coverPath)
            const { catalogPath, catalog } = await readCatalog()
            if (catalog.tracks.some(track => track.id === entry.id)) {
              respond(response, 409, { error: 'This track is already in the catalog.' })
              return
            }
            const lyrics = typeof entry.lyrics === 'string' ? entry.lyrics.trim() : ''
            if (lyrics.length > 20000) {
              respond(response, 400, { error: 'Lyrics are too long (max 20000 characters).' })
              return
            }
            const track = {
              id: entry.id,
              title: entry.title.trim(),
              artist: entry.artist.trim(),
              album: typeof entry.album === 'string' ? entry.album.trim() : '',
              audio: entry.audio,
              ...(entry.cover ? { cover: entry.cover } : {}),
              ...(lyrics ? { lyrics } : {}),
              duration: Number.isFinite(entry.duration) && entry.duration > 0 ? entry.duration : 0,
              addedAt: Date.now()
            }
            catalog.tracks.push(track)
            await writeCatalog(catalogPath, catalog)
            respond(response, 201, { track })
            return
          }

          if (request.method === 'PUT' && route === '/track-order') {
            const entry = await readJson(request)
            if (!Array.isArray(entry?.ids)) {
              respond(response, 400, { error: 'A list of track ids is required.' })
              return
            }
            const { catalogPath, catalog } = await readCatalog()
            const position = id => {
              const index = entry.ids.indexOf(id)
              return index < 0 ? entry.ids.length : index
            }
            // Треки, которых нет в списке, остаются в конце: ничего не теряется
            catalog.tracks.sort((a, b) => position(a.id) - position(b.id))
            await writeCatalog(catalogPath, catalog)
            respond(response, 200, { ok: true })
            return
          }

          const updateTrack = /^\/tracks\/([\da-f-]{36})$/i.exec(route)
          if (request.method === 'PUT' && updateTrack && uuidPattern.test(updateTrack[1])) {
            const entry = await readJson(request)
            const { catalogPath, catalog } = await readCatalog()
            const index = catalog.tracks.findIndex(track => track.id === updateTrack[1])
            if (index < 0) {
              respond(response, 404, { error: 'Track not found.' })
              return
            }
            const current = catalog.tracks[index]
            if (entry && entry.title !== undefined) {
              if (typeof entry.title !== 'string' || !entry.title.trim()) {
                respond(response, 400, { error: 'Track title is required.' })
                return
              }
              current.title = entry.title.trim()
            }
            if (entry && typeof entry.album === 'string') current.album = entry.album.trim()
            let replacedCover = null
            if (entry?.cover) {
              const coverPath = resolveAsset(entry.cover, 'covers', current.id)
              if (!coverPath) {
                respond(response, 400, { error: 'The cover file is invalid.' })
                return
              }
              await stat(coverPath)
              if (current.cover && current.cover !== entry.cover) {
                replacedCover = current.cover
                if (catalog.featuredAlbum?.cover === replacedCover) catalog.featuredAlbum.cover = entry.cover
              }
              current.cover = entry.cover
            }
            if (entry && typeof entry.lyrics === 'string') {
              const lyrics = entry.lyrics.trim()
              if (lyrics.length > 20000) {
                respond(response, 400, { error: 'Lyrics are too long (max 20000 characters).' })
                return
              }
              if (lyrics) current.lyrics = lyrics
              else delete current.lyrics
            }
            catalog.tracks[index] = current
            await writeCatalog(catalogPath, catalog)
            // Старую обложку удаляем только после сохранения каталога
            const oldCover = replacedCover && resolveAsset(replacedCover, 'covers', current.id)
            if (oldCover) await rm(oldCover, { force: true })
            respond(response, 200, { track: current })
            return
          }

          const deleteTrack = /^\/tracks\/([\da-f-]{36})$/i.exec(route)
          if (request.method === 'DELETE' && deleteTrack && uuidPattern.test(deleteTrack[1])) {
            const id = deleteTrack[1]
            const { catalogPath, catalog } = await readCatalog()
            const track = catalog.tracks.find(item => item.id === id)
            if (!track) {
              respond(response, 404, { error: 'Track was not found in the catalog.' })
              return
            }
            catalog.tracks = catalog.tracks.filter(item => item.id !== id)
            if (catalog.featuredAlbum && Array.isArray(catalog.featuredAlbum.trackIds)) {
              catalog.featuredAlbum.trackIds = catalog.featuredAlbum.trackIds.filter(trackId => trackId !== id)
            }
            if (Array.isArray(catalog.dailyMixes)) {
              catalog.dailyMixes = catalog.dailyMixes.map(mix => ({
                ...mix,
                trackIds: mix.trackIds.filter(trackId => trackId !== id)
              }))
            }
            if (catalog.featuredAlbum?.cover && catalog.featuredAlbum.cover === track.cover) {
              delete catalog.featuredAlbum.cover
            }
            await writeCatalog(catalogPath, catalog)
            for (const asset of [
              resolveAsset(track.audio, 'tracks', id),
              resolveAsset(track.cover, 'covers', id)
            ]) {
              if (asset) await unlink(asset).catch(error => {
                if (error.code !== 'ENOENT') throw error
              })
            }
            respond(response, 200, { ok: true })
            return
          }

          const mixRoute = /^\/mixes\/([\da-f-]{36})$/i.exec(route)
          if (request.method === 'PUT' && mixRoute && uuidPattern.test(mixRoute[1])) {
            const id = mixRoute[1]
            const mix = await readJson(request)
            if (!mix || typeof mix.title !== 'string' || !mix.title.trim() ||
              typeof mix.description !== 'string' || !Array.isArray(mix.trackIds) ||
              !mix.trackIds.length || mix.trackIds.length > 500) {
              respond(response, 400, { error: 'Mix name and at least one track are required.' })
              return
            }
            if (mix.title.trim().length > 120 || mix.description.trim().length > 180) {
              respond(response, 400, { error: 'Mix name or description is too long.' })
              return
            }
            const { catalogPath, catalog } = await readCatalog()
            const tracks = new Set(catalog.tracks.map(track => track.id))
            if (mix.trackIds.some(trackId => typeof trackId !== 'string' || !tracks.has(trackId))) {
              respond(response, 400, { error: 'Mix contains a track that is not in the catalog.' })
              return
            }
            if (mix.cover !== null && typeof mix.cover !== 'string') {
              respond(response, 400, { error: 'Mix cover path is invalid.' })
              return
            }
            if (mix.cover) {
              const coverMatch = /^music\/covers\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(mix.cover)
              if (!coverMatch || !uuidPattern.test(coverMatch[1]) ||
                !imageExtensions.has(coverMatch[2].toLowerCase())) {
                respond(response, 400, { error: 'Mix cover path is invalid.' })
                return
              }
              await stat(path.join(root, 'public', 'music', 'covers', `${coverMatch[1]}.${coverMatch[2].toLowerCase()}`))
            }
            catalog.dailyMixes = Array.isArray(catalog.dailyMixes) ? catalog.dailyMixes : []
            const previousMix = catalog.dailyMixes.find(item => item.id === id)
            const savedMix = {
              id,
              title: mix.title.trim(),
              description: mix.description.trim(),
              trackIds: [...new Set(mix.trackIds)],
              ...(mix.cover ? { cover: mix.cover } : {})
            }
            catalog.dailyMixes = [
              ...catalog.dailyMixes.filter(item => item.id !== id),
              savedMix
            ]
            await writeCatalog(catalogPath, catalog)
            if (previousMix?.cover && previousMix.cover !== savedMix.cover &&
              catalog.featuredAlbum?.cover !== previousMix.cover &&
              !catalog.dailyMixes.some(item => item.cover === previousMix.cover)) {
              const oldCover = /^music\/covers\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(previousMix.cover)
              if (oldCover && uuidPattern.test(oldCover[1]) && imageExtensions.has(oldCover[2].toLowerCase())) {
                await unlink(path.join(root, 'public', 'music', 'covers', `${oldCover[1]}.${oldCover[2].toLowerCase()}`))
                  .catch(error => {
                    if (error.code !== 'ENOENT') throw error
                  })
              }
            }
            respond(response, 200, { mix: savedMix })
            return
          }

          if (request.method === 'DELETE' && mixRoute && uuidPattern.test(mixRoute[1])) {
            const id = mixRoute[1]
            const { catalogPath, catalog } = await readCatalog()
            const deletedMix = (catalog.dailyMixes || []).find(item => item.id === id)
            if (!deletedMix) {
              respond(response, 404, { error: 'Mix was not found in the catalog.' })
              return
            }
            catalog.dailyMixes = catalog.dailyMixes.filter(item => item.id !== id)
            await writeCatalog(catalogPath, catalog)
            if (deletedMix.cover && catalog.featuredAlbum?.cover !== deletedMix.cover &&
              !catalog.dailyMixes.some(item => item.cover === deletedMix.cover)) {
              const coverMatch = /^music\/covers\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(deletedMix.cover)
              if (coverMatch && uuidPattern.test(coverMatch[1]) && imageExtensions.has(coverMatch[2].toLowerCase())) {
                await unlink(path.join(root, 'public', 'music', 'covers', `${coverMatch[1]}.${coverMatch[2].toLowerCase()}`))
                  .catch(error => {
                    if (error.code !== 'ENOENT') throw error
                  })
              }
            }
            respond(response, 200, { ok: true })
            return
          }

          if (request.method === 'PUT' && route === '/featured-album') {
            const album = await readJson(request)
            if (!album || typeof album.title !== 'string' ||
              (album.trackIds?.length && !album.title.trim()) ||
              typeof album.artist !== 'string' || !album.artist.trim() ||
              !Array.isArray(album.trackIds)) {
              respond(response, 400, { error: 'Album artist and tracks are required; selected tracks need an album title.' })
              return
            }
            const { catalogPath, catalog } = await readCatalog()
            const trackIds = new Set(catalog.tracks.map(track => track.id))
            if (album.trackIds.some(id => !trackIds.has(id))) {
              respond(response, 400, { error: 'Album contains a track that is not in the catalog.' })
              return
            }
            if (album.cover && typeof album.cover !== 'string') {
              respond(response, 400, { error: 'Album cover path is invalid.' })
              return
            }
            if (album.discCover && typeof album.discCover !== 'string') {
              respond(response, 400, { error: 'Vinyl center label cover path is invalid.' })
              return
            }
            for (const [assetPath, label] of [
              [album.cover, 'Album cover'],
              [album.discCover, 'Vinyl center label cover']
            ]) {
              if (!assetPath) continue
              const coverMatch = /^music\/covers\/([\da-f-]{36})\.([a-z0-9]{1,8})$/i.exec(assetPath)
              if (!coverMatch || !uuidPattern.test(coverMatch[1]) ||
                !imageExtensions.has(coverMatch[2].toLowerCase())) {
                respond(response, 400, { error: `${label} path is invalid.` })
                return
              }
              await stat(path.join(root, 'public', ...assetPath.split('/')))
            }
            catalog.featuredAlbum = {
              title: album.title.trim(),
              artist: album.artist.trim(),
              trackIds: album.trackIds,
              ...(album.cover ? { cover: album.cover } : {}),
              ...(album.discCover ? { discCover: album.discCover } : {})
            }
            await writeCatalog(catalogPath, catalog)
            respond(response, 200, { featuredAlbum: catalog.featuredAlbum })
            return
          }

          if (request.method === 'PUT' && route === '/notifications') {
            const body = await readJson(request)
            if (!body || !Array.isArray(body.notifications) || body.notifications.length > 100) {
              respond(response, 400, { error: 'At most 100 notifications are allowed.' })
              return
            }
            const ids = new Set()
            const notifications = []
            for (const notification of body.notifications) {
              if (!notification || !uuidPattern.test(notification.id || '') ||
                typeof notification.title !== 'string' || !notification.title.trim() ||
                notification.title.trim().length > 120 ||
                typeof notification.message !== 'string' || !notification.message.trim() ||
                notification.message.trim().length > 1000 ||
                !Number.isFinite(notification.createdAt) ||
                !Number.isFinite(new Date(notification.createdAt).getTime())) {
                respond(response, 400, { error: 'Each notification needs a valid id, title, message, and date.' })
                return
              }
              if (ids.has(notification.id)) {
                respond(response, 400, { error: `Duplicate notification id: ${notification.id}` })
                return
              }
              ids.add(notification.id)
              notifications.push({
                id: notification.id,
                title: notification.title.trim(),
                message: notification.message.trim(),
                createdAt: notification.createdAt
              })
            }
            const { catalogPath, catalog } = await readCatalog()
            catalog.notifications = notifications
            await writeCatalog(catalogPath, catalog)
            respond(response, 200, { notifications })
            return
          }

          respond(response, 404, { error: 'Local music admin endpoint was not found.' })
        } catch (error) {
          console.error('[tempo music admin]', error)
          respond(response, error.status || 500, {
            error: error.status ? error.message : 'Could not update the project music catalog.'
          })
        }
      })
    }
  }
}

export default defineConfig({
  plugins: [localMusicAdmin()]
})
