import { ARTIST } from './artist.js'
import './style.css'
import './admin.css'
import './playlist.css'
import './track-details.css'
import './vinyl.css'
import './app-message.css'
import './track-actions.css'
import './notifications.css'
import './theme.css'
import { getDateLocale, getLanguage, observeTranslations, setLanguage } from './i18n.js'
import {
  DEFAULT_FEATURED_ALBUM,
  deleteTrack,
  loadLibraryData,
  saveLikedTrackIds,
  savePlaylists,
  saveRecentTrackIds
} from './music-storage.js'
import { createMusicPlayer, shuffledTracks } from './music-player.js'
import { createLibraryPages, updateTrackLikeButton } from './library-pages.js'
import { createDiscoveryPages } from './discovery-pages.js'
import { createMusicAdmin } from './music-admin.js'
import { createPlaylistPages } from './playlist-pages.js'
import { createTrackDetails } from './track-details.js'
import { createId, loadPublicCatalog, removePublishedTrack } from './music-catalog.js'
import { createTrackActions } from './track-actions.js'

const icon = (name, size=20) => {
  const icons = {
    home:`<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10M9 19.5v-6h6v6"/>`,
    search:`<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>`,
    radio:`<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13"/>`,
    heart:`<path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.4 1-1a5.5 5.5 0 0 0 0-7.8Z"/>`,
    album:`<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="1"/>`,
    clock:`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
    plus:`<path d="M12 5v14M5 12h14"/>`,
    bell:`<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>`,
    moon:`<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>`,
    sun:`<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>`,
    shuffle:`<path d="M3 7h3c4 0 4 10 8 10h7M18 14l3 3-3 3M3 17h3c1.5 0 2.5-1.3 3.5-3M18 4l3 3-3 3M14 7h7"/>`,
    previous:`<path d="M6 5v14M18 5l-9 7 9 7V5Z"/>`,
    next:`<path d="M18 5v14M6 5l9 7-9 7V5Z"/>`,
    play:`<path d="M9 6.2v11.6L18.5 12 9 6.2Z" fill="currentColor" stroke="none"/>`,
    pause:`<path d="M8 5v14M16 5v14"/>`,
    list:`<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>`,
    volume:`<path d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>`,
    more:`<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>`,
    chevron:`<path d="m9 18 6-6-6-6"/>`,
    menu:`<path d="M4 7h16M4 12h16M4 17h16"/>`
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`
}

const PLACEHOLDER_COVER = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">'
  + '<rect width="200" height="200" fill="#d8dbd4"/>'
  + '<circle cx="100" cy="100" r="38" fill="none" stroke="#9aa39a" stroke-width="3"/>'
  + '<circle cx="100" cy="100" r="8" fill="#9aa39a"/>'
  + '</svg>'
)
const DEFAULT_DISC_COVER = '/images/disc_cover.jpg'

const navItems = [
  ['home','Home'],['search','Search'],['radio','Radio']
]
const library = [
  ['heart','Liked songs'],['album','Albums'],['clock','Recently played']
]
const canManageMusic = import.meta.env.DEV
const themeStorageKey = 'tempo-theme'
let currentTheme = 'light'
try {
  const savedTheme = localStorage.getItem(themeStorageKey)
  if (savedTheme === 'light' || savedTheme === 'dark') currentTheme = savedTheme
} catch (error) {
  console.error("Couldn't load the saved theme preference.", error)
}
document.documentElement.dataset.theme = currentTheme

document.querySelector('#app').innerHTML = `
  <aside class="sidebar">
    <div class="brand"><img class="brand-logo" src="/images/white_theme_TCBA_logo.svg" alt="TCBA"></div>
    <nav>
      ${navItems.map((x,i)=>`<button class="nav-item ${i===0?'active':''}" data-nav="${x[1]}">${icon(x[0])}<span>${x[1]}</span></button>`).join('')}
    </nav>
    <div class="nav-label">CATALOG</div>
    <nav>
      ${library.map(x=>`<button class="nav-item" data-nav="${x[1]}">${icon(x[0])}<span>${x[1]}</span></button>`).join('')}
    </nav>
    <div class="nav-label playlists-label">PLAYLISTS</div>
    <button class="create-playlist" id="create-playlist">${icon('plus',17)}<span>Create playlist</span></button>
    ${canManageMusic ? `<button class="nav-item admin-entry" id="open-admin">${icon('album')}<span>Manage music</span></button>` : ''}
    <div class="playlist-list" id="playlist-list"></div>
    <div class="sidebar-prefs">
      <button class="language-toggle" id="language-toggle" type="button"></button>
      <button class="theme-toggle" id="theme-toggle" type="button"></button>
    </div>
  </aside>
  <button class="mobile-nav-backdrop" id="mobile-nav-backdrop" type="button" aria-label="Close menu"></button>

  <main class="main" data-page="home" data-loading="true" aria-busy="true">
    <header>
      <button class="mobile-menu-button" id="mobile-menu-button" type="button" aria-label="Open menu" aria-expanded="false">${icon('menu',22)}</button>
      <div class="top-search-wrap">
        <div class="top-search">${icon('search',18)}<input id="music-search" type="search" role="combobox" aria-label="Search tracks and albums" aria-autocomplete="list" aria-controls="search-results" aria-expanded="false" autocomplete="off" placeholder="Search tracks and albums..." /></div>
        <div class="search-results" id="search-results" role="listbox" aria-label="Music search results" hidden></div>
      </div>
      <div class="header-actions">${canManageMusic ? `<button class="admin-shortcut" id="open-admin-header" aria-label="Manage music">${icon('album',17)}<span>Manage music</span></button>` : ''}<div class="notifications-wrap"><button class="bell" id="notifications-button" type="button" aria-label="Notifications" aria-expanded="false" aria-controls="notifications-panel">${icon('bell',20)}<i hidden></i></button><section class="notifications-panel" id="notifications-panel" aria-label="Notifications" hidden><h2>Notifications</h2><div id="notifications-list"></div></section></div></div>
    </header>

    <section class="search-page" id="search-page" aria-labelledby="search-page-title">
      <span class="section-kicker">CATALOG</span>
      <h1 id="search-page-title">Search</h1>
      <p class="search-page-intro">Find tracks and albums from The Café Between Armageddons.</p>
      <label class="search-page-input">${icon('search',20)}<input id="search-page-input" type="search" aria-label="Search the catalog" placeholder="Search the catalog" autocomplete="off"></label>
      <div class="search-page-results-head"><h2 id="search-page-results-title">Catalog</h2><span id="search-page-count"></span></div>
      <div class="search-page-results" id="search-page-results"></div>
      <p class="search-page-empty" id="search-page-empty"></p>
    </section>

    <section class="liked-page" id="liked-page" aria-labelledby="liked-page-title">
      <span class="section-kicker">CATALOG</span>
      <h1 id="liked-page-title">Liked songs</h1>
      <p class="liked-page-intro">The songs you want to keep close.</p>
      <div class="liked-page-summary"><div class="liked-page-icon">${icon('heart',28)}</div><div><strong>Liked songs</strong><span id="liked-track-count">0 tracks</span></div></div>
      <div class="track-table liked-track-list" id="liked-track-list"></div>
      <p id="liked-empty" class="search-page-empty"></p>
    </section>

    <section class="recent-page" id="recent-page" aria-labelledby="recent-page-title">
      <span class="section-kicker">CATALOG</span>
      <h1 id="recent-page-title">Recently played</h1>
      <p class="recent-page-intro">Pick up where you left off.</p>
      <div class="recent-page-summary"><div class="liked-page-icon">${icon('clock',28)}</div><div><strong>Recently played</strong><span id="recent-track-count">0 tracks</span></div></div>
      <div class="track-table recent-page-track-list" id="recent-page-track-list"></div>
      <p class="recent-message" id="recent-message" role="status"></p>
      <p id="recent-page-empty" class="search-page-empty"></p>
    </section>

    <section class="albums-page" id="albums-page" aria-labelledby="albums-page-title">
      <div id="albums-browser">
        <span class="section-kicker">CATALOG</span>
        <h1 id="albums-page-title">Albums</h1>
        <p class="albums-page-intro">Browse albums from the catalog.</p>
        <div class="albums-list-head"><h2>Albums</h2><span id="albums-count"></span></div>
        <div class="album-grid" id="album-grid"></div>
        <p id="albums-empty" class="search-page-empty"></p>
      </div>
      <div id="album-detail" hidden>
        <button class="albums-back" id="albums-back" type="button">All albums</button>
        <div class="album-detail-head">
          <img id="album-detail-cover" alt="">
          <div class="album-detail-copy">
            <span class="section-kicker">ALBUM</span>
            <h1 id="album-detail-title"></h1>
            <p id="album-detail-artist"></p>
            <span id="album-detail-count"></span>
            <button class="album-play-button" id="album-play" type="button">${icon('play',16)}<span>Play album</span></button>
          </div>
        </div>
        <div class="track-table album-track-list" id="album-track-list"></div>
      </div>
    </section>

    <section class="radio-page" id="radio-page" aria-labelledby="radio-page-title">
      <span class="section-kicker">FROM THE CATALOG</span>
      <h1 id="radio-page-title">Radio</h1>
      <p class="radio-page-intro">A continuous shuffled station from The Café Between Armageddons catalog. Tracks play without repeating until the full cycle ends.</p>
      <article class="radio-station-card">
        <div class="radio-station-art" aria-hidden="true"><div class="radio-orbit orbit-two"><svg class="orbit-spark" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="orbit-tail-fade" gradientUnits="userSpaceOnUse" cx="99.6" cy="50" r="90"><stop offset="0" stop-color="#fff8e7" stop-opacity=".95"/><stop offset=".07" stop-color="#ffe1a3" stop-opacity=".92"/><stop offset=".18" stop-color="#ffb970" stop-opacity=".8"/><stop offset=".38" stop-color="#ff945c" stop-opacity=".58"/><stop offset=".68" stop-color="#ff7a52" stop-opacity=".28"/><stop offset="1" stop-color="#ff6a45" stop-opacity="0"/></radialGradient><radialGradient id="orbit-head-core-fade" gradientUnits="userSpaceOnUse" cx="99.6" cy="50" r="5.2"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset=".32" stop-color="#fff9ec" stop-opacity=".98"/><stop offset=".62" stop-color="#ffe0a0" stop-opacity=".72"/><stop offset="1" stop-color="#ffc27d" stop-opacity="0"/></radialGradient><radialGradient id="orbit-head-halo-fade" gradientUnits="userSpaceOnUse" cx="99.6" cy="50" r="14"><stop offset="0" stop-color="#fff6e0" stop-opacity=".85"/><stop offset=".28" stop-color="#ffd27a" stop-opacity=".6"/><stop offset=".6" stop-color="#ff9a5c" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a4d" stop-opacity="0"/></radialGradient></defs><g class="orbit-comet"><g class="orbit-comet-rotor"><path class="orbit-tail" fill="url(#orbit-tail-fade)" d="M 102.30 50.00 L 102.15 52.47 L 101.89 54.92 L 101.52 57.36 L 101.03 59.77 L 100.43 62.15 L 99.73 64.49 L 98.91 66.80 L 97.99 69.06 L 96.96 71.28 L 95.83 73.44 L 94.61 75.54 L 93.29 77.58 L 91.88 79.55 L 90.38 81.45 L 88.79 83.28 L 87.13 85.03 L 85.38 86.69 L 83.56 88.27 L 81.68 89.76 L 79.72 91.16 L 77.71 92.47 L 75.64 93.67 L 73.52 94.78 L 71.35 95.79 L 69.14 96.69 L 66.89 97.49 L 64.62 98.18 L 62.31 98.77 L 59.98 99.24 L 57.64 99.61 L 55.28 99.86 L 52.91 100.01 L 50.55 100.04 L 48.18 99.97 L 45.83 99.78 L 43.48 99.49 L 41.16 99.09 L 38.86 98.58 L 36.59 97.96 L 34.35 97.24 L 32.14 96.42 L 29.98 95.50 L 27.86 94.48 L 25.80 93.36 L 23.79 92.15 L 21.84 90.85 L 19.94 89.47 L 18.12 88.00 L 18.12 88.00 L 19.95 89.45 L 21.86 90.82 L 23.83 92.09 L 25.86 93.26 L 27.94 94.33 L 30.07 95.30 L 32.24 96.17 L 34.45 96.92 L 36.70 97.57 L 38.97 98.11 L 41.26 98.54 L 43.57 98.86 L 45.89 99.07 L 48.21 99.17 L 50.54 99.15 L 52.86 99.03 L 55.16 98.79 L 57.46 98.44 L 59.73 97.98 L 61.97 97.42 L 64.18 96.75 L 66.35 95.97 L 68.49 95.09 L 70.57 94.12 L 72.61 93.04 L 74.58 91.87 L 76.50 90.61 L 78.35 89.26 L 80.13 87.83 L 81.84 86.31 L 83.48 84.72 L 85.03 83.05 L 86.50 81.31 L 87.88 79.51 L 89.17 77.64 L 90.37 75.72 L 91.48 73.75 L 92.49 71.73 L 93.40 69.66 L 94.20 67.56 L 94.91 65.43 L 95.51 63.27 L 96.01 61.08 L 96.40 58.88 L 96.68 56.66 L 96.86 54.44 L 96.93 52.22 L 96.90 50.00 Z"/><circle class="orbit-head-glow" cx="99.6" cy="50" r="14" fill="url(#orbit-head-halo-fade)"/><circle class="orbit-head-core" cx="99.6" cy="50" r="5.2" fill="url(#orbit-head-core-fade)"/></g></g></svg></div><div class="radio-station-disc"><img class="radio-spiral-image" src="/images/Luminous-Spiral-Galaxy-Vortex_new.png" alt=""></div></div>
        <div class="radio-station-copy"><span class="eyebrow">TCBA RADIO</span><h2>TCBA Radio</h2><p id="radio-station-summary">A shuffled mix from the catalog every time you start.</p><div class="radio-station-actions"><button class="radio-start" id="radio-start">${icon('radio',18)}<span>Start radio</span></button><div class="radio-volume"><button class="radio-mute" type="button" aria-label="Mute">${icon('volume',18)}</button><input class="radio-volume-slider" type="range" min="0" max="1" step="0.01" value="0.68" aria-label="Volume"></div><span id="radio-status" role="status">Ready when you are</span></div></div>
      </article>
      <div class="radio-library-head"><h2>In the station</h2><span id="radio-track-count">0 tracks</span></div>
      <div id="radio-track-list" class="radio-track-list"></div>
      <p id="radio-empty" class="search-page-empty"></p>
    </section>

    <section class="playlists-page" id="playlists-page" aria-labelledby="playlists-page-title">
      <div id="playlists-browser">
        <span class="section-kicker">YOUR PLAYLISTS</span>
        <div class="playlists-page-heading"><div><h1 id="playlists-page-title">Playlists</h1><p class="playlists-page-intro">Collect the music you want to hear together.</p></div><button id="playlist-create-page" class="playlist-action">${icon('plus',17)}<span>Create playlist</span></button></div>
        <form id="playlist-create-form" class="playlist-create-form" hidden>
          <label for="playlist-create-name">Playlist name</label>
          <input id="playlist-create-name" maxlength="80" required placeholder="e.g. Sunday morning">
          <button type="submit" class="playlist-action">Create</button>
          <button type="button" id="playlist-create-cancel" class="playlist-cancel">Cancel</button>
        </form>
        <p id="playlist-message" class="playlist-message" role="status"></p>
        <div class="albums-list-head"><h2>Your playlists</h2><span id="playlist-count"></span></div>
        <div id="playlist-grid" class="playlist-grid"></div>
        <p id="playlists-empty" class="search-page-empty"></p>
      </div>
      <div id="playlist-detail" hidden>
        <button id="playlist-back" class="albums-back" type="button">All playlists</button>
        <div class="playlist-detail-head">
          <div class="playlist-detail-art">${icon('list',36)}</div>
          <div class="playlist-detail-copy">
            <span class="section-kicker">PLAYLIST</span>
            <h1 id="playlist-detail-title"></h1>
            <span id="playlist-detail-count"></span>
            <div class="playlist-detail-actions">
              <button id="playlist-play" class="playlist-action" type="button">${icon('play',16)}<span>Play playlist</span></button>
              <button id="playlist-add-tracks" class="playlist-secondary" type="button">${icon('plus',16)}<span>Add tracks</span></button>
              <button id="playlist-delete" class="playlist-delete" type="button">Delete playlist</button>
            </div>
          </div>
        </div>
        <div id="playlist-track-picker" class="playlist-track-picker" hidden>
          <h2>Add tracks from the catalog</h2>
          <div id="playlist-track-options"></div>
          <p id="playlist-picker-empty" class="search-page-empty"></p>
          <button id="playlist-add-selected" class="playlist-action" type="button">Add selected tracks</button>
        </div>
        <div id="playlist-track-list" class="track-table playlist-track-list"></div>
        <p id="playlist-detail-empty" class="search-page-empty"></p>
      </div>
    </section>


    <section class="vinyl-page" id="vinyl-page" aria-labelledby="vinyl-album-title">
      <button class="vinyl-back" id="vinyl-back" type="button">← Back</button>
      <div class="vinyl-head">
        <div class="vinyl-head-copy">
          <span class="section-kicker">ALBUM</span>
          <h1 id="vinyl-album-title">Album title</h1>
          <p id="vinyl-album-artist">Artist</p>
        </div>
        <button class="vinyl-like" id="vinyl-like" type="button" aria-label="Like">${icon('heart',20)}</button>
      </div>

      <div class="vinyl-stage" aria-hidden="true">
        <img class="vinyl-turntable" src="/images/deca.png" alt="">
        <div class="vinyl-disc" id="vinyl-disc">
          <div class="vinyl-grooves"></div>
          <div class="vinyl-rings" id="vinyl-rings">
            <button class="vinyl-ring is-active" type="button" style="--inset:8%" aria-label="Track 1"></button>
            <button class="vinyl-ring" type="button" style="--inset:16%" aria-label="Track 2"></button>
            <button class="vinyl-ring" type="button" style="--inset:24%" aria-label="Track 3"></button>
            <button class="vinyl-ring" type="button" style="--inset:30%" aria-label="Track 4"></button>
          </div>
          <div class="vinyl-label"><img id="vinyl-label-img" src="/images/disc_cover.jpg" alt=""></div>
          <img class="vinyl-spindle" src="/images/disc_shpindel.png" alt="">
        </div>
        <div class="vinyl-tonearm">
          <div class="vinyl-tonearm-pivot"></div>
          <img class="vinyl-tonearm-arm" src="/images/Tonearm.png" alt="">
        </div>
      </div>

      <div class="vinyl-track-list">
        <h3>Tracks on this side</h3>
        <button class="vinyl-track-row is-active" type="button"><span class="vinyl-track-num">1</span><span class="vinyl-track-title">Track one</span><span class="vinyl-track-time">3:42</span></button>
        <button class="vinyl-track-row" type="button"><span class="vinyl-track-num">2</span><span class="vinyl-track-title">Track two</span><span class="vinyl-track-time">2:18</span></button>
        <button class="vinyl-track-row" type="button"><span class="vinyl-track-num">3</span><span class="vinyl-track-title">Track three</span><span class="vinyl-track-time">4:05</span></button>
        <button class="vinyl-track-row" type="button"><span class="vinyl-track-num">4</span><span class="vinyl-track-title">Track four</span><span class="vinyl-track-time">1:56</span></button>
      </div>

      <div class="vinyl-lyrics">
        <h3>Lyrics</h3>
        <pre id="vinyl-lyrics-text">Static mockup — lyrics will appear here for the current track.</pre>
      </div>
    </section>

    <div class="home-view" id="home-view">
    <section class="hero" data-loading="true">
      <div class="hero-copy"><span class="eyebrow">ALBUM OF THE WEEK</span><h1><button id="featured-album-title" type="button" aria-label="Open featured album"></button></h1><p id="featured-album-artist"></p><div class="hero-actions"><button class="play-hero" id="play-featured-album"><b>${icon('play',16)}</b><span>Play now</span></button></div></div>
      <div class="hero-art" id="featured-album-art-link" role="link" tabindex="0" aria-label="Open featured album"><div class="sun"></div><div class="landscape l1"></div><div class="landscape l2"></div><div class="vinyl"></div><div class="hero-album-text"></div><div class="featured-now-playing"><svg class="featured-spark" aria-hidden="true"><defs><radialGradient id="featured-spark-tail-fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff8e7" stop-opacity=".95"/><stop offset=".07" stop-color="#ffe1a3" stop-opacity=".92"/><stop offset=".18" stop-color="#ffb970" stop-opacity=".8"/><stop offset=".38" stop-color="#ff945c" stop-opacity=".58"/><stop offset=".68" stop-color="#ff7a52" stop-opacity=".28"/><stop offset="1" stop-color="#ff6a45" stop-opacity="0"/></radialGradient><radialGradient id="featured-spark-core-fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset=".32" stop-color="#fff9ec" stop-opacity=".98"/><stop offset=".62" stop-color="#ffe0a0" stop-opacity=".72"/><stop offset="1" stop-color="#ffc27d" stop-opacity="0"/></radialGradient><radialGradient id="featured-spark-halo-fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff6e0" stop-opacity=".85"/><stop offset=".28" stop-color="#ffd27a" stop-opacity=".6"/><stop offset=".6" stop-color="#ff9a5c" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a4d" stop-opacity="0"/></radialGradient></defs><g class="spark-comet"><path class="spark-tail" fill="url(#featured-spark-tail-fade)"/><circle class="spark-halo" cx="0" cy="0" r="10" fill="url(#featured-spark-halo-fade)"/><circle class="spark-head" cx="0" cy="0" r="3.8" fill="url(#featured-spark-core-fade)"/></g></svg><span class="mix-equalizer"><i></i><i></i><i></i><i></i></span><span class="featured-current-track"></span><button class="featured-track-heart" type="button">${icon('heart',16)}</button></div></div>
    </section>

    <section class="section"><div class="section-head"><div><span class="section-kicker">FROM THE CAFÉ</span><h2>Daily mixes</h2></div><button class="show-all">Show all ${icon('chevron',15)}</button></div>
      <div class="mix-grid" id="daily-mixes-grid" aria-busy="true">
        ${Array.from({ length: 4 }, () => '<article class="mix-card skeleton-card" aria-hidden="true"><div class="cover skeleton"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></article>').join('')}
      </div>
      <p class="daily-mixes-empty" id="daily-mixes-empty"></p>
    </section>

    <section class="section library-section"><div class="section-head"><div><h2>All tracks</h2></div></div><p class="library-empty" id="library-empty" hidden>${canManageMusic ? 'Add audio files in Manage music to publish them here.' : 'No tracks have been published yet.'}</p><div class="local-track-list" id="local-track-list" aria-busy="true">
      ${Array.from({ length: 4 }, () => '<div class="track-row skeleton-row" aria-hidden="true"><span class="skeleton skeleton-cover"></span><span class="skeleton-line"></span><span class="skeleton-line short"></span></div>').join('')}
    </div></section>
    </div>
  </main>

  <aside class="queue">
    <div class="queue-head"><h2>Up next</h2><button aria-label="More options">${icon('more',20)}</button></div>
    <div class="now-playing"><span class="eyebrow">NOW PLAYING</span><button class="small-cover track-cover-button" id="now-playing-cover" type="button" aria-label="Track details"><img src="${PLACEHOLDER_COVER}" alt=""><div class="equalizer"><i></i><i></i><i></i><i></i></div></button><h3>Nothing playing</h3><p>Choose a track from the catalog</p></div>
    <div class="queue-list"></div>
  </aside>

  <footer class="player">
    <div class="player-track"><button class="track-cover-button" id="player-track-cover" type="button" aria-label="Track details"><img src="${PLACEHOLDER_COVER}" alt=""></button><div><h3>Nothing playing</h3><p>Choose a track from the catalog</p></div><button class="player-heart">${icon('heart',18)}</button></div>
    <div class="player-center"><div class="controls"><button class="shuffle-button" aria-label="Shuffle">${icon('shuffle',17)}</button><button class="previous-button" aria-label="Previous track">${icon('previous',18)}</button><button class="main-play" aria-label="Play"><span class="play-triangle"></span></button><button class="next-button" aria-label="Next track">${icon('next',18)}</button><button aria-label="Queue">${icon('list',18)}</button></div><div class="progress"><span>00:00</span><input class="seek-slider" type="range" min="0" max="1000" value="0" aria-label="Seek"><span>00:00</span></div></div>
    <div class="player-volume"><button class="mute-button" aria-label="Mute">${icon('volume',18)}</button><input class="volume-slider" type="range" min="0" max="1" step="0.01" value="0.68" aria-label="Volume"></div>
  </footer>

  <div class="track-details-backdrop" id="track-details-backdrop" hidden>
    <section class="track-details-modal" role="dialog" aria-modal="true" aria-labelledby="track-details-title">
      <button class="track-details-close" id="close-track-details" type="button" aria-label="Close">×</button>
      <button class="track-details-like" id="track-details-like" type="button"></button>
      <span class="section-kicker" id="track-details-status">Now playing</span>
      <img class="track-details-cover" id="track-details-cover" alt="">
      <h2 id="track-details-title"></h2>
      <p class="track-details-artist" id="track-details-artist"></p>
      <div class="track-details-meta"><span id="track-details-album"></span><span id="track-details-duration"></span></div>
      <input class="seek-slider track-details-seek" id="track-details-seek" type="range" min="0" max="1000" value="0" aria-label="Seek" disabled>
      <div class="track-details-lyrics-block" id="track-details-lyrics-block" hidden>
        <h3 id="track-details-lyrics-title">Lyrics</h3>
        <pre class="track-details-lyrics" id="track-details-lyrics"></pre>
      </div>
    </section>
  </div>

  ${canManageMusic ? `<div class="admin-backdrop" id="admin-backdrop" hidden>
    <section class="admin-panel" role="dialog" aria-modal="true" aria-labelledby="admin-title">
      <button class="admin-close" id="close-admin" aria-label="Close">×</button>
      <span class="section-kicker">PROJECT MUSIC</span>
      <h2 id="admin-title">Manage music</h2>
      <p class="admin-intro">Add music here to save it directly into the project. When you are ready, build and deploy the site to publish your changes.</p>
      <div class="admin-tabs" role="tablist" aria-label="Music management sections">
        <button id="admin-tab-tracks" class="admin-tab" type="button" role="tab" aria-selected="true" aria-controls="admin-panel-tracks" tabindex="0" data-admin-tab="tracks">Tracks</button>
        <button id="admin-tab-album" class="admin-tab" type="button" role="tab" aria-selected="false" aria-controls="admin-panel-album" tabindex="-1" data-admin-tab="album">Album of the week</button>
        <button id="admin-tab-mixes" class="admin-tab" type="button" role="tab" aria-selected="false" aria-controls="admin-panel-mixes" tabindex="-1" data-admin-tab="mixes">Daily mixes</button>
        <button id="admin-tab-notifications" class="admin-tab" type="button" role="tab" aria-selected="false" aria-controls="admin-panel-notifications" tabindex="-1" data-admin-tab="notifications">Notifications</button>
      </div>
      <div id="admin-panel-tracks" class="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-tracks">
      <form id="track-form" class="track-form">
        <label>Audio file <input id="audio-file" type="file" accept="audio/*" required></label>
        <div class="admin-fields">
          <label>Track title <input id="track-title" name="title" type="text" maxlength="120" required placeholder="e.g. Blue Hour"></label>
          <label>Album <input id="track-album" name="album" type="text" maxlength="120" placeholder="Leave empty for a single"></label>
          <label>Cover image <input id="cover-file" type="file" accept="image/*"></label>
        </div>
        <label class="track-lyrics-field">Lyrics <textarea id="track-lyrics" name="lyrics" rows="8" maxlength="20000" placeholder="Optional. One line per verse line."></textarea></label>
        <button class="admin-submit" type="submit">Add track to project</button>
        <p id="admin-message" class="admin-message" role="status"></p>
      </form>
      <div class="admin-library-head"><h3>Your tracks</h3><span id="track-count">0 tracks</span></div>
      <div id="admin-track-list" class="admin-track-list"></div>
      </div>
      <div id="admin-panel-album" class="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-album" hidden>
      <form id="album-form" class="album-form">
        <div class="admin-library-head"><h3>Album of the week</h3></div>
        <p class="album-form-intro">Choose an album from your track metadata. Tracks with no album are available as individual singles.</p>
        <div class="admin-fields">
          <label class="album-cover-field">Featured album <select id="featured-album-select" required></select></label>
          <label class="album-cover-field">Album cover <input id="featured-cover" type="file" accept="image/*"></label>
          <label class="album-cover-field">Vinyl center label <input id="featured-disc-cover" type="file" accept="image/*"></label>
        </div>
        <div class="album-form-actions"><button class="admin-submit" type="submit">Save album of the week</button><button class="album-reset" id="reset-featured-album" type="button">Restore default</button></div>
        <p id="album-message" class="admin-message" role="status"></p>
      </form>
      </div>
      <div id="admin-panel-mixes" class="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-mixes" hidden>
      <form id="mix-form" class="mix-form">
        <div class="admin-library-head"><h3 id="mix-form-title">Create a mix</h3></div>
        <p class="album-form-intro">Choose a name and select tracks from the catalog. Add new tracks using the form above.</p>
        <div class="admin-fields">
          <label>Mix name <input id="mix-title" maxlength="120" required placeholder="e.g. Night Drive"></label>
          <label>Description <input id="mix-description" maxlength="180" placeholder="Optional"></label>
          <label class="album-cover-field">Cover image <input id="mix-cover" type="file" accept="image/*"></label>
        </div>
        <div class="album-track-picker"><span class="picker-label">Tracks in this mix</span><div id="mix-track-options"></div></div>
        <div class="album-form-actions"><button class="admin-submit" type="submit">Save mix</button><button class="album-reset" id="cancel-mix-edit" type="button" hidden>Cancel editing</button></div>
        <p id="mix-message" class="admin-message" role="status"></p>
      </form>
      <div class="admin-library-head"><h3>Your mixes</h3><span id="mix-count">0 mixes</span></div>
      <div id="admin-mix-list" class="admin-track-list"></div>
      </div>
      <div id="admin-panel-notifications" class="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-notifications" hidden>
      <form id="notification-form" class="notification-form">
        <div class="admin-library-head"><h3>Publish an announcement</h3></div>
        <p class="album-form-intro">Share a release announcement or other news in the site bell.</p>
        <label>Title <input id="notification-title" maxlength="120" required placeholder="e.g. New release out now"></label>
        <label>Message <textarea id="notification-message" maxlength="1000" required rows="4" placeholder="Write a short announcement"></textarea></label>
        <button class="admin-submit" type="submit">Publish notification</button>
        <p id="notification-message-status" class="admin-message" role="status"></p>
      </form>
      <div class="admin-library-head"><h3>Published notifications</h3><span id="notification-count">0 notifications</span></div>
      <div id="admin-notification-list" class="admin-track-list"></div>
      </div>
    </section>
  </div>` : ''}
`

const appMessage = document.createElement('p')
appMessage.id = 'app-message'
appMessage.setAttribute('role', 'status')
appMessage.setAttribute('aria-live', 'polite')
document.querySelector('#app').append(appMessage)

const languageToggle = document.querySelector('#language-toggle')
function renderLanguageToggle() {
  const nextLanguage = getLanguage() === 'ru' ? 'en' : 'ru'
  languageToggle.textContent = nextLanguage.toUpperCase()
  languageToggle.setAttribute('aria-label', nextLanguage === 'ru' ? 'Switch language to Russian' : 'Switch language to English')
  languageToggle.title = nextLanguage === 'ru' ? 'Switch language to Russian' : 'Switch language to English'
}
languageToggle.addEventListener('click', () => {
  setLanguage(getLanguage() === 'ru' ? 'en' : 'ru')
  renderLanguageToggle()
})
observeTranslations(document.querySelector('#app'))
setLanguage(getLanguage())
renderLanguageToggle()

const themeToggle = document.querySelector('#theme-toggle')
function renderThemeToggle() {
  document.querySelector('.brand-logo').src = currentTheme === 'dark'
    ? '/images/dark_theme_TCBA_logo.svg'
    : '/images/white_theme_TCBA_logo.svg'
  const nextTheme = currentTheme === 'dark' ? 'light' : 'dark'
  themeToggle.innerHTML = icon(currentTheme === 'dark' ? 'sun' : 'moon', 18)
  themeToggle.setAttribute('aria-label', `Switch to ${nextTheme} theme`)
  themeToggle.title = `Switch to ${nextTheme} theme`
}
themeToggle.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = currentTheme
  renderThemeToggle()
  try {
    localStorage.setItem(themeStorageKey, currentTheme)
  } catch (error) {
    console.error("Couldn't save the theme preference.", error)
  }
})
renderThemeToggle()

const RECENT_TRACK_LIMIT = 20
let localTracks = []
let recentTrackIds = []
let likedTrackIds = []
let playlists = []
let selectedPlaylistId = null
let featuredAlbum = DEFAULT_FEATURED_ALBUM
let dailyMixes = []
let notifications = []
let readNotificationIds = new Set()
let activeDailyMixId = null
let isFeaturedAlbumActive = false
let selectedAlbumKey = null
const coverUrls = new Map()
const playButton = document.querySelector('.main-play')
const adminBackdrop = document.querySelector('#admin-backdrop')
const adminMessage = document.querySelector('#admin-message')
let appMessageTimer = null
let player
const libraryPages = createLibraryPages({
  getTracks: () => localTracks,
  getLikedTrackIds: () => likedTrackIds,
  getRecentTrackIds: () => recentTrackIds,
  coverFor,
  formatTime,
  icon,
  onPlayTrack: playLibraryTrack,
  onToggleLike: toggleLikedTrack,
  onError: message => showAdminMessage(message, true),
  onSelectAlbum: key => {
    selectedAlbumKey = key
    renderAlbumsPage()
    document.querySelector('.main').scrollTop = 0
  },
  onPlayAlbum: startAlbumPlayback
})

async function loadStoredTracks() {
  const catalog = await loadPublicCatalog()
  const libraryData = await loadLibraryData({
    includeStoredTracks: canManageMusic,
    catalogTracks: catalog.tracks
  })
  localTracks = canManageMusic
    ? [...libraryData.tracks, ...catalog.tracks.filter(track =>
      !libraryData.tracks.some(storedTrack => storedTrack.id === track.id)
    )]
    : catalog.tracks
  recentTrackIds = libraryData.recentTrackIds
  likedTrackIds = libraryData.likedTrackIds
  playlists = libraryData.playlists
  dailyMixes = catalog.dailyMixes
  notifications = catalog.notifications
  featuredAlbum = catalog.featuredAlbum
  await preloadFeaturedCover(featuredAlbum)
  readNotificationIds = loadReadNotificationIds()
  const activeNotificationIds = new Set(notifications.map(notification => notification.id))
  readNotificationIds = new Set([...readNotificationIds].filter(id => activeNotificationIds.has(id)))
  saveReadNotificationIds()
  renderNotifications()
  if (canManageMusic) await musicAdmin.loadAlbum(catalog.featuredAlbum)
  renderFeaturedAlbum()
  renderLocalTracks()
  renderDailyMixCards()
}

async function preloadFeaturedCover(album) {
  let coverUrl = album.coverUrl || (typeof album.cover === 'string' ? album.cover : null)
  let temporaryObjectUrl = null
  if (!coverUrl && album.cover instanceof Blob) {
    temporaryObjectUrl = URL.createObjectURL(album.cover)
    coverUrl = temporaryObjectUrl
  }
  if (!coverUrl) return

  try {
    await new Promise(resolve => {
      const image = new Image()
      let settled = false
      const finish = error => {
        if (settled) return
        settled = true
        if (error) console.error("Couldn't load the featured album cover.", error)
        resolve()
      }
      image.onload = () => finish()
      image.onerror = () => finish(new Error(`Image failed to load: ${coverUrl}`))
      image.src = coverUrl
      if (image.complete) {
        finish(image.naturalWidth ? null : new Error(`Image failed to load: ${coverUrl}`))
      }
    })
  } finally {
    if (temporaryObjectUrl) URL.revokeObjectURL(temporaryObjectUrl)
  }
}

function renderNotifications() {
  const list = document.querySelector('#notifications-list')
  const button = document.querySelector('#notifications-button')
  if (!list || !button) return
  const indicator = button.querySelector('i')
  const unreadCount = notifications.filter(notification => !readNotificationIds.has(notification.id)).length
  indicator.hidden = unreadCount === 0
  button.setAttribute('aria-label', `Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`)
  if (canManageMusic) musicAdmin.renderNotifications()
  if (!notifications.length) {
    const empty = document.createElement('p')
    empty.className = 'notifications-empty'
    empty.textContent = 'No notifications yet.'
    list.replaceChildren(empty)
    return
  }
  list.replaceChildren(...notifications.map(notification => {
    const item = document.createElement('article')
    item.className = 'notification-item'
    const title = document.createElement('strong')
    title.textContent = notification.title
    const message = document.createElement('p')
    message.textContent = notification.message
    const date = document.createElement('time')
    date.dateTime = new Date(notification.createdAt).toISOString()
    date.textContent = new Intl.DateTimeFormat(getDateLocale(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(notification.createdAt)
    item.append(title, message, date)
    return item
  }))
}

document.addEventListener('tempo-language-change', renderNotifications)

const notificationsButton = document.querySelector('#notifications-button')
const notificationsPanel = document.querySelector('#notifications-panel')
notificationsButton.addEventListener('click', () => {
  const isOpen = notificationsPanel.hidden
  notificationsPanel.hidden = !isOpen
  notificationsButton.setAttribute('aria-expanded', String(isOpen))
  if (isOpen) {
    for (const notification of notifications) readNotificationIds.add(notification.id)
    saveReadNotificationIds()
    renderNotifications()
  }
})
document.addEventListener('click', event => {
  if (!event.target.closest('.notifications-wrap')) {
    notificationsPanel.hidden = true
    notificationsButton.setAttribute('aria-expanded', 'false')
  }
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    notificationsPanel.hidden = true
    notificationsButton.setAttribute('aria-expanded', 'false')
  }
})

function loadReadNotificationIds() {
  try {
    const storedIds = JSON.parse(localStorage.getItem('tempo-read-notifications') || '[]')
    return new Set(Array.isArray(storedIds) ? storedIds.filter(id => typeof id === 'string') : [])
  } catch (error) {
    showAdminMessage(`Couldn't load notification read status: ${error.message}`, true)
    return new Set()
  }
}

function saveReadNotificationIds() {
  try {
    localStorage.setItem('tempo-read-notifications', JSON.stringify([...readNotificationIds]))
  } catch (error) {
    showAdminMessage(`Couldn't save notification read status: ${error.message}`, true)
  }
}

function coverFor(track) {
  if (track.coverUrl) return track.coverUrl
  if (!track.cover) return PLACEHOLDER_COVER
  if (!coverUrls.has(track.id)) coverUrls.set(track.id, URL.createObjectURL(track.cover))
  return coverUrls.get(track.id)
}

function makeTrackRow(track) {
  const row = document.createElement('div')
  row.className = 'track-row local-track-row'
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
  play.addEventListener('click', () => {
    playLibraryTrack(track)
  })

  const liked = document.createElement('button')
  liked.className = 'track-like'
  liked.type = 'button'
  liked.addEventListener('click', event => toggleLikedTrack(track, event))
  updateTrackLikeButton(liked, track, likedTrackIds, icon)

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
  const actions = createTrackActions(track, {
    icon,
    onError: message => showAdminMessage(message, true)
  })
  const duration = document.createElement('div')
  duration.className = 'track-time'
  duration.textContent = formatTime(track.duration || 0)
  row.append(play, name, visualizer, album, liked, actions, duration)
  return row
}

async function removeLocalTrack(track) {
  try {
    if (track.audioUrl) {
      await removePublishedTrack(track.id)
      if (player.currentTrack?.id === track.id) player.clearCurrentTrack()
      player.removeFromQueues(track.id)
      await loadStoredTracks()
      showAdminMessage('Track removed from the project.')
      return
    }

    await deleteTrack(track.id)
    if (player.currentTrack?.id === track.id) player.clearCurrentTrack()
    if (coverUrls.has(track.id)) URL.revokeObjectURL(coverUrls.get(track.id))
    coverUrls.delete(track.id)
    localTracks = localTracks.filter(item => item.id !== track.id)
    likedTrackIds = likedTrackIds.filter(id => id !== track.id)
    await saveLikedTrackIds(likedTrackIds)
    player.removeFromQueues(track.id)
    recentTrackIds = recentTrackIds.filter(id => id !== track.id)
    await saveRecentTrackIds(recentTrackIds)
    playlists = playlists.map(playlist => ({
      ...playlist,
      trackIds: playlist.trackIds.filter(id => id !== track.id)
    }))
    await savePlaylists(playlists)
    featuredAlbum = { ...featuredAlbum, trackIds: featuredAlbum.trackIds.filter(id => id !== track.id) }
    renderFeaturedAlbum()
    renderLocalTracks()
  } catch (error) {
    showAdminMessage(`Couldn't remove track: ${error.message}`, true)
  }
}

function renderLocalTracks() {
  const list = document.querySelector('#local-track-list')
  document.querySelector('#library-empty').hidden = localTracks.length > 0
  list.replaceChildren(...localTracks.map(makeTrackRow))
  musicAdmin?.renderTracks()
  renderAlbumsPage()
  renderLikedTracks()
  renderRadioPage()
  renderSearchResults()
  renderSearchPage()
  renderRecentTracks()
  playlistPages.render(playlists, selectedPlaylistId)
  renderQueue()
}

function renderDailyMixCards() {
  const grid = document.querySelector('#daily-mixes-grid')
  const empty = document.querySelector('#daily-mixes-empty')
  const availableMixes = dailyMixes
    .map(mix => ({ ...mix, tracks: mix.trackIds.map(id => localTracks.find(track => track.id === id)).filter(Boolean) }))
    .filter(mix => mix.tracks.length)

  grid.replaceChildren(...availableMixes.map(mix => {
    const card = document.createElement('article')
    card.className = 'mix-card'
    const cover = document.createElement('div')
    cover.className = 'cover'
    const image = document.createElement('img')
    image.src = mix.coverUrl || coverFor(mix.tracks[0])
    image.alt = mix.title
    const nowPlaying = document.createElement('div')
    nowPlaying.className = 'mix-now-playing'
    nowPlaying.setAttribute('aria-hidden', 'true')
    const equalizer = document.createElement('span')
    equalizer.className = 'mix-equalizer'
    equalizer.innerHTML = '<i></i><i></i><i></i><i></i>'
    const currentTrackTitle = document.createElement('span')
    currentTrackTitle.className = 'mix-current-track'
    nowPlaying.append(equalizer, currentTrackTitle)
    const play = document.createElement('button')
    play.type = 'button'
    play.className = 'cover-play'
    play.dataset.mixId = mix.id
    play.setAttribute('aria-label', `Play ${mix.title}`)
    play.innerHTML = icon('play', 18)
    play.addEventListener('click', () => playDailyMix(mix.id))
    cover.append(image, nowPlaying, play)
    const title = document.createElement('h3')
    title.textContent = mix.title
    const description = document.createElement('p')
    description.textContent = mix.description || `${mix.tracks.length} ${mix.tracks.length === 1 ? 'track' : 'tracks'}`
    card.append(cover, title, description)
    return card
  }))

  empty.textContent = availableMixes.length
    ? ''
    : canManageMusic
      ? 'Create a mix in Manage music to feature curated tracks here.'
      : 'No mixes have been published yet.'
  updatePlayer()
}

async function playDailyMix(mixId) {
  const mix = dailyMixes.find(item => item.id === mixId)
  const tracks = mix?.trackIds.map(id => localTracks.find(track => track.id === id)).filter(Boolean) || []
  if (!tracks.length) {
    showAdminMessage('This mix has no available tracks.', true)
    return
  }
  if (activeDailyMixId === mix.id && player.currentTrack) {
    try {
      await player.toggle()
    } catch (error) {
      showAdminMessage(`Couldn't toggle this mix: ${error.message}`, true)
    }
    return
  }
  isFeaturedAlbumActive = false
  activeDailyMixId = mix.id
  player.startAlbum(tracks)
  renderQueue()
  await playTrack(tracks[0], { restart: true })
}

function renderRecentTracks() {
  libraryPages.renderRecent()
}


function burstLikeSparks(origin) {
  if (!origin || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const rect = origin.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.className = 'like-spark-layer'
  layer.style.left = `${rect.left + rect.width / 2}px`
  layer.style.top = `${rect.top + rect.height / 2}px`
  const colors = ['#ef5b45', '#ff8a75', '#ffd166', '#fff6e8', '#ffb4a8']
  for (let index = 0; index < 14; index++) {
    const spark = document.createElement('i')
    const angle = (Math.PI * 2 * index) / 14 + (Math.random() - 0.5) * 0.35
    const distance = 16 + Math.random() * 32
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`)
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance}px`)
    spark.style.color = colors[index % colors.length]
    spark.style.animationDelay = `${Math.random() * 40}ms`
    layer.append(spark)
  }
  document.body.append(layer)
  window.setTimeout(() => layer.remove(), 700)
}

async function toggleLikedTrack(track, event) {
  const previousLikedTrackIds = [...likedTrackIds]
  const wasLiked = likedTrackIds.includes(track.id)
  if (!wasLiked) {
    const origin = event?.currentTarget instanceof HTMLElement
      ? event.currentTarget
      : event?.target instanceof Element
        ? event.target.closest('button')
        : null
    burstLikeSparks(origin)
  }
  likedTrackIds = wasLiked
    ? likedTrackIds.filter(id => id !== track.id)
    : [track.id, ...likedTrackIds]
  libraryPages.renderLiked()
  renderLocalTracks()
  updatePlayerLikeButton()
  try {
    await saveLikedTrackIds(likedTrackIds)
  } catch (error) {
    likedTrackIds = previousLikedTrackIds
    libraryPages.renderLiked()
    renderLocalTracks()
    updatePlayerLikeButton()
    showAdminMessage(`Couldn't update liked songs: ${error.message}`, true)
  }
}

function renderAlbumsPage() {
  selectedAlbumKey = libraryPages.renderAlbums(selectedAlbumKey)
}

function startAlbumPlayback(album, startTrack) {
  if (pauseIfCurrentTrack(startTrack)) return
  isFeaturedAlbumActive = false
  activeDailyMixId = null
  player.startAlbum(album.tracks)
  renderQueue()
  playTrack(startTrack)
}

function pauseIfCurrentTrack(track) {
  if (player.currentTrack?.id !== track?.id || !player.isPlaying) return false
  player.pause()
  return true
}

function renderLikedTracks() {
  libraryPages.renderLiked()
}

function updatePlayerLikeButton() {
  const button = document.querySelector('.player-heart')
  const activeTrack = player.currentTrack
  const liked = Boolean(activeTrack && likedTrackIds.includes(activeTrack.id))
  button.classList.toggle('liked', liked)
  button.disabled = !activeTrack
  button.setAttribute('aria-label', activeTrack
    ? `${liked ? 'Remove from' : 'Add to'} Liked songs: ${activeTrack.title}`
    : 'No track to like')
  button.setAttribute('aria-pressed', String(liked))
}

const coverSettleTimers = new WeakMap()

function clearCoverSettle(image) {
  const timer = coverSettleTimers.get(image)
  if (timer) clearTimeout(timer)
  coverSettleTimers.delete(image)
  image.style.removeProperty('animation')
  image.style.removeProperty('transition')
  image.style.removeProperty('transform')
}

function settleTrackCover(image, angle) {
  clearCoverSettle(image)
  image.style.animation = 'none'
  image.style.transition = 'none'
  image.style.transform = `rotate(${angle}deg)`
  void image.offsetWidth
  image.style.transition = 'transform 700ms cubic-bezier(.2,.7,.25,1)'
  image.style.transform = 'rotate(0deg)'
  coverSettleTimers.set(image, setTimeout(() => clearCoverSettle(image), 750))
}

async function recordRecentlyPlayed(track) {
  recentTrackIds = [track.id, ...recentTrackIds.filter(id => id !== track.id)].slice(0, RECENT_TRACK_LIMIT)
  renderRecentTracks()
  try {
    await saveRecentTrackIds(recentTrackIds)
    const message = document.querySelector('#recent-message')
    message.textContent = ''
    message.classList.remove('error')
  } catch (error) {
    const message = document.querySelector('#recent-message')
    message.textContent = `Couldn't save play history: ${error.message}`
    message.classList.add('error')
  }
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
  if (musicAdmin) {
    musicAdmin.renderFeaturedAlbum()
    return
  }
  document.querySelector('#featured-album-title').textContent = featuredAlbum.title || 'Album of the week'
  document.querySelector('#featured-album-artist').textContent = ARTIST
  document.querySelector('.hero-album-text').innerHTML = featuredAlbumArtLabel(featuredAlbum)
  const art = document.querySelector('.hero-art')
  document.querySelector('.main').style.setProperty('--featured-cover', featuredAlbum.cover
    ? `url(${JSON.stringify(featuredAlbum.cover)})`
    : 'none')
  art.style.backgroundImage = featuredAlbum.cover
    ? `linear-gradient(90deg, rgba(20, 28, 23, .12), rgba(20, 28, 23, .08)), url("${featuredAlbum.cover}")`
    : ''
  art.classList.toggle('has-custom-cover', Boolean(featuredAlbum.cover))
}

function featuredAlbumTracks() {
  return featuredAlbum.trackIds
    .map(id => localTracks.find(track => track.id === id))
    .filter(Boolean)
}

function activePlaylist() {
  return player.playlist(localTracks, featuredAlbumTracks())
}

function tuneRadio(firstTrack = null) {
  if (!localTracks.length) {
    renderRadioPage()
    return
  }
  const first = firstTrack || localTracks[Math.floor(Math.random() * localTracks.length)]
  isFeaturedAlbumActive = false
  activeDailyMixId = null
  player.startRadio(first, localTracks)
  const shuffleButton = document.querySelector('.shuffle-button')
  shuffleButton.classList.remove('enabled')
  shuffleButton.setAttribute('aria-pressed', 'false')
  renderQueue()
  renderRadioPage()
  // Always start (or restart) the radio session — do not keep a prior library position.
  return playTrack(first, { restart: true })
}

async function advanceRadio() {
  const playlist = activePlaylist()
  if (!playlist.length) return
  const currentIndex = playlist.findIndex(track => track.id === player.currentTrack?.id)
  if (currentIndex >= 0 && currentIndex < playlist.length - 1) {
    await playTrack(playlist[currentIndex + 1])
    return
  }
  const first = player.startNextRadioCycle(localTracks)
  if (first) await playTrack(first)
}

function showAlbumMessage(message, isError = false) {
  const element = document.querySelector('#album-message')
  if (element) {
    element.textContent = message
    element.classList.toggle('error', isError)
  } else {
    showAdminMessage(message, isError)
  }
}

const musicAdmin = canManageMusic ? createMusicAdmin({
  getTracks: () => localTracks,
  getFeaturedAlbum: () => featuredAlbum,
  setFeaturedAlbum: album => {
    featuredAlbum = album
    if (player?.currentTrack && document.querySelector('.main')?.dataset.page === 'vinyl') {
      renderVinylPage(player.currentTrack)
    }
  },
  coverFor,
  formatTime,
  onTrackAdded: async track => {
    localTracks.unshift(track)
    renderLocalTracks()
  },
  onTrackUpdated: async track => {
    // Меняем объект на месте: на него ссылаются плеер и очередь
    const stored = localTracks.find(item => item.id === track.id)
    if (stored) Object.assign(stored, track)
    const current = player.currentTrack
    if (current?.id === track.id) Object.assign(current, track)
    renderLocalTracks()
    updatePlayer()
    trackDetails?.render()
  },
  onTracksReordered: async ids => {
    localTracks.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    renderLocalTracks()
    updatePlayer()
  },
  onRemoveTrack: removeLocalTrack,
  getDailyMixes: () => dailyMixes,
  onDailyMixesChanged: mixes => {
    dailyMixes = mixes
    renderDailyMixCards()
  },
  getNotifications: () => notifications,
  onNotificationsChanged: nextNotifications => {
    notifications = nextNotifications
    renderNotifications()
  },
  showAdminMessage,
  showAlbumMessage
}) : null

const playlistPages = createPlaylistPages({
  getTracks: () => localTracks,
  getLikedTrackIds: () => likedTrackIds,
  coverFor,
  formatTime,
  icon,
  onSelect: showPlaylistsPage,
  onCreate: createPlaylist,
  onUpdate: updatePlaylist,
  onDelete: deletePlaylist,
  onPlay: playPlaylistTrack,
  onToggleLike: toggleLikedTrack,
  onError: message => showAdminMessage(message, true)
})

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '00:00'
  const total = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(total / 60)
  const secs = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function updatePlayer() {
  const track = player.currentTrack
  const isPlaying = player.isPlaying
  document.querySelector('#vinyl-disc')?.classList.toggle(
    'is-spinning',
    Boolean(track && isPlaying && document.querySelector('.main')?.dataset.page === 'vinyl')
  )
  // Пока на вкладке Radio идёт эфир, CSS прячет нижний плеер
  document.querySelector('#app').classList.toggle('radio-live', Boolean(player.isRadio && track))
  document.querySelector('.radio-station-card')?.classList.toggle('is-playing-radio', Boolean(player.isRadio && isPlaying))
  const isPlayingFeaturedAlbum = isFeaturedAlbumActive &&
    Boolean(track && featuredAlbumTracks().some(item => item.id === track.id))
  const featuredPlayButton = document.querySelector('#play-featured-album')
  featuredPlayButton.setAttribute('aria-label', isPlayingFeaturedAlbum && isPlaying
    ? 'Pause album of the week'
    : 'Play album of the week')
  featuredPlayButton.querySelector('b').innerHTML = icon(
    isPlayingFeaturedAlbum && isPlaying ? 'pause' : 'play',
    16
  )
  featuredPlayButton.querySelector('span').textContent =
    isPlayingFeaturedAlbum && isPlaying ? 'Pause' : 'Play now'
  const featuredHero = document.querySelector('.hero')
  featuredHero.classList.toggle('is-current-featured', isPlayingFeaturedAlbum)
  featuredHero.classList.toggle('is-playing-featured', isPlayingFeaturedAlbum && isPlaying)
  observeFeaturedSpark()
  const featuredTrackTitle = featuredHero.querySelector('.featured-current-track')
  if (featuredTrackTitle && featuredTrackTitle.textContent !== (isPlayingFeaturedAlbum ? track.title : '')) {
    featuredTrackTitle.textContent = isPlayingFeaturedAlbum ? track.title : ''
  }
  const featuredTrackHeart = featuredHero.querySelector('.featured-track-heart')
  const featuredTrackLiked = Boolean(isPlayingFeaturedAlbum && likedTrackIds.includes(track.id))
  featuredTrackHeart.classList.toggle('liked', featuredTrackLiked)
  featuredTrackHeart.disabled = !isPlayingFeaturedAlbum
  featuredTrackHeart.setAttribute('aria-pressed', String(featuredTrackLiked))
  featuredTrackHeart.setAttribute('aria-label', isPlayingFeaturedAlbum
    ? `${featuredTrackLiked ? 'Remove from' : 'Add to'} Liked songs: ${track.title}`
    : 'No featured album track playing')
  const playerCoverButton = document.querySelector('#player-track-cover')
  const nowPlayingCoverButton = document.querySelector('#now-playing-cover')
  playerCoverButton.disabled = false
  nowPlayingCoverButton.disabled = false
  playerCoverButton.setAttribute('aria-label', track ? `Track details: ${track.title}` : 'No track playing')
  nowPlayingCoverButton.setAttribute('aria-label', track ? `Track details: ${track.title}` : 'No track playing')
  document.querySelector('.player-track h3').textContent = track?.title || 'Nothing playing'
  document.querySelector('.player-track p').textContent = track?.artist || 'Choose a track from the catalog'
  document.querySelector('.player-track img').src = track ? coverFor(track) : PLACEHOLDER_COVER
  document.querySelector('.now-playing .small-cover img').src = track ? coverFor(track) : PLACEHOLDER_COVER
  document.querySelector('.now-playing .small-cover img').alt = track?.title || 'No track playing'
  nowPlayingCoverButton.classList.toggle('is-playing', isPlaying)
  document.querySelector('.now-playing h3').textContent = track?.title || 'Nothing playing'
  document.querySelector('.now-playing p').textContent = track?.artist ||
    (canManageMusic ? 'Add music in Manage music' : 'Choose a track from the catalog')
  document.querySelector('.now-playing .equalizer').classList.toggle('visible', isPlaying)
  document.querySelector('.progress > span:first-child').textContent = formatTime(player.currentTime)
  document.querySelector('.progress > span:last-child').textContent = formatTime(player.duration || track?.duration || 0)
  const seekSlider = document.querySelector('.seek-slider')
  seekSlider.value = player.duration ? String(Math.round(player.currentTime / player.duration * Number(seekSlider.max))) : '0'
  seekSlider.disabled = !track || !Number.isFinite(player.duration)
  document.querySelector('.previous-button').disabled = activePlaylist().length === 0
  document.querySelector('.next-button').disabled = activePlaylist().length === 0
  document.querySelector('.shuffle-button').disabled = player.isRadio || activePlaylist().length < 2
  playButton.classList.toggle('paused', !player.paused)
  playButton.setAttribute('aria-label', player.paused ? 'Play' : 'Pause')
  playButton.innerHTML = player.paused ? '<span class="play-triangle"></span>' : '<span class="pause-bars"><i></i><i></i></span>'
  document.querySelectorAll('.local-track-row,.recent-track-row,.liked-track-row,.album-track-row,.playlist-track-row,.radio-track-row').forEach(row => {
    const rowTrack = localTracks.find(item => item.id === row.dataset.trackId)
    if (!rowTrack) return
    // "In the station" highlights only while radio mode is active.
    const sessionOk = row.classList.contains('radio-track-row') ? player.isRadio : true
    const playing = sessionOk && row.dataset.trackId === track?.id && isPlaying
    const current = sessionOk && row.dataset.trackId === track?.id
    const wasPlaying = row.classList.contains('is-playing')
    const play = row.querySelector('.track-play')
    let image = play.querySelector('img')
    let stopAngle = 0
    if (wasPlaying && !playing && image) {
      const transform = new DOMMatrixReadOnly(getComputedStyle(image).transform)
      stopAngle = Math.atan2(transform.b, transform.a) * 180 / Math.PI
    }
    row.classList.toggle('is-current-track', current)
    row.classList.toggle('is-playing', playing)
    const timeEl = row.querySelector('.track-time')
    if (timeEl) {
      const total = player.duration || rowTrack.duration || 0
      timeEl.textContent = current
        ? `${formatTime(player.currentTime)} / ${formatTime(total)}`
        : formatTime(rowTrack.duration || 0)
    }
    play.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${rowTrack.title}`)
    if (!image) {
      image = document.createElement('img')
      image.alt = ''
      play.prepend(image)
    }
    image.src = coverFor(rowTrack)
    play.querySelector('.track-play-overlay')?.classList.toggle('is-playing', playing)
    if (playing) clearCoverSettle(image)
    else if (wasPlaying) settleTrackCover(image, stopAngle)
  })
  document.querySelectorAll('.mix-card').forEach(card => {
    const button = card.querySelector('.cover-play[data-mix-id]')
    if (!button) return
    const mix = dailyMixes.find(item => item.id === button.dataset.mixId)
    const isCurrentMix = activeDailyMixId === mix?.id &&
      Boolean(track && mix.trackIds.includes(track.id))
    const playing = isCurrentMix && isPlaying
    card.classList.toggle('is-current-mix', isCurrentMix)
    card.classList.toggle('is-playing-mix', playing)
    const title = card.querySelector('.mix-current-track')
    if (title && title.textContent !== (isCurrentMix ? track.title : '')) {
      title.textContent = isCurrentMix ? track.title : ''
    }
    button.classList.toggle('is-playing', playing)
    button.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${mix?.title || 'mix'}`)
    button.innerHTML = playing ? icon('pause', 18) : icon('play', 18)
  })
  updatePlayerLikeButton()
  trackDetails.render()
}


let trackVisualizerFrame = 0
let orbitLevel = 0
let cometEnergy = 0
let cometShimmer = 0
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const FEATURED_SPARK_TAIL_LENGTH = 112.5
const FEATURED_SPARK_TAIL_WIDTH = 9.72
const FEATURED_SPARK_CORE_RADIUS = 9.36
const FEATURED_SPARK_HALO_RADIUS = 25.2
const FEATURED_SPARK_TURN_MS = 4000
const FEATURED_SPARK_BREATH_MS = 5200
const FEATURED_SPARK_POINTS = 18
let featuredSparkGeometry = null
let featuredSparkTime = 0
let featuredSparkLastFrame = 0

function featuredSparkPoint(geometry, distance) {
  const { radius, leftX, rightX, straight, perimeter, inset, height, centerY } = geometry
  let s = ((distance % perimeter) + perimeter) % perimeter
  const quarter = radius * Math.PI / 2
  if (s <= quarter) {
    const angle = s / radius
    return {
      x: rightX + radius * Math.cos(angle),
      y: centerY - radius * Math.sin(angle),
      nx: Math.cos(angle),
      ny: -Math.sin(angle)
    }
  }
  s -= quarter
  if (s <= straight) {
    return { x: rightX - s, y: inset, nx: 0, ny: -1 }
  }
  s -= straight
  const half = radius * Math.PI
  if (s <= half) {
    const angle = s / radius
    return {
      x: leftX - radius * Math.sin(angle),
      y: centerY - radius * Math.cos(angle),
      nx: -Math.sin(angle),
      ny: -Math.cos(angle)
    }
  }
  s -= half
  if (s <= straight) {
    return { x: leftX + s, y: height - inset, nx: 0, ny: 1 }
  }
  s -= straight
  const angle = Math.min(s / radius, Math.PI / 2)
  return {
    x: rightX + radius * Math.sin(angle),
    y: centerY + radius * Math.cos(angle),
    nx: Math.sin(angle),
    ny: Math.cos(angle)
  }
}

function renderFeaturedSpark(time = 0) {
  const geometry = featuredSparkGeometry
  if (!geometry || geometry.perimeter <= 0) return
  const {
    perimeter, scale, tail, halo, core,
    tailGradient, coreGradient, haloGradient
  } = geometry
  const energy = Math.min(1, Math.max(0, cometEnergy))
  const wave = 0.5 - 0.5 * Math.cos((time / FEATURED_SPARK_BREATH_MS) * Math.PI * 2)
  const size = scale * (0.988 + energy * 0.01 + (0.022 + energy * 0.016) * wave)
  const tailLength = Math.min(perimeter * 0.45, FEATURED_SPARK_TAIL_LENGTH * size)
  const tailWidth = FEATURED_SPARK_TAIL_WIDTH * size
  const coreRadius = FEATURED_SPARK_CORE_RADIUS * size
  const haloRadius = FEATURED_SPARK_HALO_RADIUS * size
  const headArc = (time / FEATURED_SPARK_TURN_MS) * perimeter
  const head = featuredSparkPoint(geometry, headArc)
  const tip = featuredSparkPoint(geometry, headArc - tailLength)

  const outer = []
  const inner = []
  for (let index = 0; index <= FEATURED_SPARK_POINTS; index++) {
    const u = index / FEATURED_SPARK_POINTS
    const point = featuredSparkPoint(geometry, headArc - tailLength * u)
    const width = tailWidth * (1 - u) ** 1.55
    outer.push(`${(point.x + point.nx * width / 2).toFixed(2)} ${(point.y + point.ny * width / 2).toFixed(2)}`)
    inner.push(`${(point.x - point.nx * width / 2).toFixed(2)} ${(point.y - point.ny * width / 2).toFixed(2)}`)
  }
  tail.setAttribute('d', `M ${outer.join(' L ')} L ${inner.reverse().join(' L ')} Z`)

  const reach = Math.max(0.01, Math.hypot(head.x - tip.x, head.y - tip.y))
  tailGradient.setAttribute('cx', head.x.toFixed(2))
  tailGradient.setAttribute('cy', head.y.toFixed(2))
  tailGradient.setAttribute('r', reach.toFixed(2))

  const place = (circle, gradient, radius) => {
    const x = head.x.toFixed(2)
    const y = head.y.toFixed(2)
    const r = radius.toFixed(2)
    for (const node of [circle, gradient]) {
      node.setAttribute('cx', x)
      node.setAttribute('cy', y)
      node.setAttribute('r', r)
    }
  }
  place(core, coreGradient, coreRadius)
  place(halo, haloGradient, haloRadius)
}

function syncFeaturedSparkGeometry() {
  const pill = document.querySelector('.featured-now-playing')
  const svg = pill?.querySelector('svg.featured-spark')
  if (!pill || !svg) return
  const width = pill.clientWidth
  const height = pill.clientHeight
  if (width < 2 || height < 2) return
  // Match the CSS border-radius:999px capsule and keep the comet on the border midline.
  const border = 1.5
  const inset = border / 2
  const radius = Math.max(0, (height - border) / 2)
  const leftX = inset + radius
  const rightX = width - inset - radius
  const straight = Math.max(0, rightX - leftX)
  const perimeter = 2 * Math.PI * radius + 2 * straight
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  const parts = {
    tail: svg.querySelector('.spark-tail'),
    halo: svg.querySelector('.spark-halo'),
    core: svg.querySelector('.spark-head'),
    tailGradient: svg.querySelector('#featured-spark-tail-fade'),
    coreGradient: svg.querySelector('#featured-spark-core-fade'),
    haloGradient: svg.querySelector('#featured-spark-halo-fade')
  }
  if (!parts.tail || !parts.halo || !parts.core || !parts.tailGradient || !parts.coreGradient || !parts.haloGradient) return
  featuredSparkGeometry = {
    width, height, inset, radius, leftX, rightX, straight, perimeter,
    centerY: height / 2,
    scale: (height / 38) * 0.4,
    ...parts
  }
  renderFeaturedSpark(featuredSparkTime)
}

let featuredSparkObserver = null
function observeFeaturedSpark() {
  const pill = document.querySelector('.featured-now-playing')
  if (!pill) return
  if (!featuredSparkObserver) {
    featuredSparkObserver = new ResizeObserver(() => syncFeaturedSparkGeometry())
    featuredSparkObserver.observe(pill)
  }
  syncFeaturedSparkGeometry()
}

function updateFeaturedSpark(now) {
  const hero = document.querySelector('.hero')
  if (!hero?.classList.contains('is-playing-featured') || reducedMotion.matches) {
    featuredSparkTime = 0
    featuredSparkLastFrame = 0
    return
  }
  if (!featuredSparkGeometry) return
  if (!featuredSparkLastFrame) featuredSparkLastFrame = now
  const delta = Math.min(100, Math.max(0, now - featuredSparkLastFrame))
  featuredSparkTime += delta
  featuredSparkLastFrame = now
  renderFeaturedSpark(featuredSparkTime)
}

// Кольцо на странице радио пульсирует по низким частотам.
function updateRadioOrbit(frequencyData) {
  const orbit = document.querySelector('.orbit-two')
  if (!orbit) return
  // Orbit is radio-only: ignore library / album / mix playback.
  if (!player?.isRadio || !player.isPlaying) {
    orbitLevel = 0
    orbit.style.setProperty('--beat', '0')
    return
  }
  let bass = 0
  if (frequencyData && !reducedMotion.matches) {
    for (let index = 1; index <= 4; index++) bass += frequencyData[index]
    bass = (bass / (4 * 255)) ** 3
  }
  // Растёт сразу, затухает плавно
  orbitLevel = frequencyData ? Math.max(bass, orbitLevel * 0.9) : 0
  orbit.style.setProperty('--beat', orbitLevel.toFixed(3))
}

// Комета мерцает от высоких частот, а её размер «дышит» от средних.
function updateCometLevels(frequencyData) {
  let energy = 0
  let shimmer = 0
  if (frequencyData && !reducedMotion.matches) {
    for (let index = 5; index <= 48; index++) energy += frequencyData[index]
    for (let index = 40; index <= 120; index++) shimmer += frequencyData[index]
    energy = energy / (44 * 255)
    shimmer = shimmer / (81 * 255)
  }
  cometEnergy = frequencyData
    ? Math.max(Math.min(1, energy * 1.35), cometEnergy * 0.93)
    : 0
  cometShimmer = frequencyData
    ? Math.max(Math.min(1, Math.max(0, shimmer - 0.04) * 3.2), cometShimmer * 0.84)
    : 0
  const energyText = cometEnergy.toFixed(3)
  const shimmerText = cometShimmer.toFixed(3)
  document.querySelectorAll('.orbit-two,.featured-spark').forEach(node => {
    node.style.setProperty('--comet-energy', energyText)
    node.style.setProperty('--comet-shimmer', shimmerText)
  })
}

function updateTrackVisualizer(now = performance.now()) {
  trackVisualizerFrame = 0
  if (!player?.isPlaying) {
    updateRadioOrbit(null)
    updateCometLevels(null)
    featuredSparkTime = 0
    featuredSparkLastFrame = 0
    return
  }

  const frequencyData = player.getFrequencyData()
  updateRadioOrbit(frequencyData)
  updateCometLevels(frequencyData)
  updateFeaturedSpark(now)
  if (frequencyData) {
    document.querySelectorAll('.track-row.is-playing .track-visualizer .audio-spectrum').forEach(spectrum => {
      const bars = spectrum.children
      for (let index = 0; index < bars.length; index++) {
        const frequencyIndex = Math.min(
          frequencyData.length - 1,
          Math.floor(((index + 1) / bars.length) ** 2 * frequencyData.length * 0.75)
        )
        const level = frequencyData[frequencyIndex] / 255
        bars[index].style.transform = `scaleY(${0.12 + level * 0.88})`
      }
    })
  }

  trackVisualizerFrame = requestAnimationFrame(updateTrackVisualizer)
}

function scheduleTrackVisualizer() {
  if (player?.isPlaying && !trackVisualizerFrame) {
    trackVisualizerFrame = requestAnimationFrame(updateTrackVisualizer)
  }
}

function renderQueue() {
  const list = document.querySelector('.queue-list')
  const nextTracks = activePlaylist().filter(track => track.id !== player.currentTrack?.id)
  list.replaceChildren()
  for (const [index, track] of nextTracks.entries()) {
    const item = document.createElement('button')
    item.className = 'queue-item local-queue-item'
    item.type = 'button'
    item.setAttribute('aria-label', `Play next: ${track.title}`)
    const number = document.createElement('span')
    number.className = 'queue-num'
    number.textContent = String(index + 1)
    const image = document.createElement('img')
    image.src = coverFor(track)
    image.alt = ''
    const info = document.createElement('span')
    const title = document.createElement('strong')
    title.textContent = track.title
    const artist = document.createElement('small')
    artist.textContent = track.artist
    info.append(title, artist)
    item.append(number, image, info)
    item.addEventListener('click', () => {
      if (player.isRadio) tuneRadio(track)
      else playTrack(track)
    })
    list.append(item)
  }
  if (!activePlaylist().length) {
    const empty = document.createElement('p')
    empty.className = 'queue-empty'
    empty.textContent = 'Up next will appear here.'
    list.append(empty)
  }
}

function getAlbumTracksFor(track) {
  if (!track) return []
  const album = (track.album || '').trim()
  if (!album) return [track]
  const artist = (track.artist || '').trim().toLocaleLowerCase()
  const albumKey = album.toLocaleLowerCase()
  const tracks = localTracks.filter(item =>
    (item.album || '').trim().toLocaleLowerCase() === albumKey
    && (item.artist || '').trim().toLocaleLowerCase() === artist
  )
  return tracks.length ? tracks : [track]
}

function renderVinylPage(track) {
  if (!track) return
  const albumTracks = getAlbumTracksFor(track)
  const albumTitle = (track.album || '').trim() || track.title
  const albumArtist = track.artist || ARTIST
  const cover = featuredAlbum.discCoverUrl || DEFAULT_DISC_COVER

  const titleEl = document.querySelector('#vinyl-album-title')
  const artistEl = document.querySelector('#vinyl-album-artist')
  const labelImg = document.querySelector('#vinyl-label-img')
  const lyricsEl = document.querySelector('#vinyl-lyrics-text')
  const ringsEl = document.querySelector('#vinyl-rings')
  const listEl = document.querySelector('.vinyl-track-list')
  if (!titleEl || !ringsEl || !listEl) return

  document.querySelector('#vinyl-disc')?.classList.toggle('is-spinning', player.isPlaying)
  titleEl.textContent = albumTitle
  artistEl.textContent = albumArtist
  if (labelImg) labelImg.src = cover
  const lyrics = typeof track.lyrics === 'string' ? track.lyrics.trim() : ''
  lyricsEl.textContent = lyrics || 'No lyrics for this track yet.'

  const likeBtn = document.querySelector('#vinyl-like')
  if (likeBtn) {
    const liked = likedTrackIds.includes(track.id)
    likeBtn.classList.toggle('liked', liked)
    likeBtn.setAttribute('aria-pressed', String(liked))
    likeBtn.innerHTML = icon('heart', 20)
    likeBtn.onclick = event => toggleLikedTrack(track, event).then(() => renderVinylPage(track))
  }

  const total = albumTracks.reduce((sum, item) => sum + Math.max(Number(item.duration) || 30, 1), 0)
  /* The first track starts 10px inside the outer edge of the disc. */
  const discSize = document.querySelector('#vinyl-disc')?.clientWidth || 420
  const bandStart = 10 / discSize
  const bandEnd = 0.31 - 20 / discSize
  const band = bandEnd - bandStart
  ringsEl.replaceChildren()
  tonearmTrack = null
  let offset = 0
  albumTracks.forEach((item, index) => {
    const share = (Math.max(Number(item.duration) || 30, 1) / total) * band
    // Place a gap line at the outer edge of this track's band (between tracks)
    if (index > 0) {
      const gap = document.createElement('button')
      gap.type = 'button'
      gap.className = 'vinyl-ring vinyl-gap'
      gap.style.setProperty('--inset', `${((bandStart + offset) * 100).toFixed(2)}%`)
      gap.setAttribute('aria-hidden', 'true')
      gap.tabIndex = -1
      ringsEl.append(gap)
    }
    const ring = document.createElement('button')
    ring.type = 'button'
    ring.className = 'vinyl-ring vinyl-track-hit'
    const inset = bandStart + offset
    ring.style.setProperty('--inset', `${(inset * 100).toFixed(2)}%`)
    ring.setAttribute('aria-label', `Play ${item.title}`)
    ring.addEventListener('click', () => {
      if (pauseIfCurrentTrack(item)) return
      playTrack(item, { openVinyl: true })
    })
    ringsEl.append(ring)
    if (item.id === track.id) {
      // Отступ от линий раздела, чтобы головка целиком стояла на своём кольце
      const pad = Math.min(2 / discSize, share * 0.25)
      tonearmTrack = { id: item.id, inset: inset + pad, share: share - pad * 2 }
      const marker = document.createElement('span')
      marker.className = 'vinyl-current-marker'
      marker.style.setProperty('--marker-top', `${((inset + share / 2) * 100).toFixed(2)}%`)
      marker.dataset.trackTitle = item.title
      marker.setAttribute('aria-label', `Currently playing: ${item.title}`)
      marker.tabIndex = 0
      ringsEl.append(marker)
    }
    offset += share
  })
  updateTonearm()

  listEl.querySelectorAll('.vinyl-track-row').forEach(node => node.remove())
  let heading = listEl.querySelector('h3')
  if (!heading) {
    heading = document.createElement('h3')
    heading.textContent = 'Tracks on this side'
    listEl.prepend(heading)
  }
  albumTracks.forEach((item, index) => {
    const row = document.createElement('button')
    row.type = 'button'
    row.className = 'vinyl-track-row' + (item.id === track.id ? ' is-active' : '')
    row.innerHTML = `<span class="vinyl-track-num">${index + 1}</span><span class="vinyl-track-title"></span><span class="vinyl-track-time"></span>`
    row.querySelector('.vinyl-track-title').textContent = item.title
    row.querySelector('.vinyl-track-time').textContent = formatTime(item.duration || 0)
    row.addEventListener('click', () => playTrack(item, { openVinyl: true }))
    listEl.append(row)
  })

}

function shouldOpenVinylPage(options = {}) {
  if (player.isRadio) return false
  if (options.openVinyl === false) return false
  const mainEl = document.querySelector('.main')
  const onVinyl = mainEl?.dataset.page === 'vinyl'
  if (options.fromAutoNext) return onVinyl
  return true
}

async function playTrack(track, options = {}) {
  if (!track?.audio && !track?.audioUrl) {
    showAdminMessage(canManageMusic
      ? 'This sample track has no audio file. Add your own audio in Manage music.'
      : 'This preview is not part of the published catalog yet.', true)
    if (adminBackdrop) adminBackdrop.hidden = false
    return
  }
  const isNewTrack = player.currentTrack?.id !== track.id
  try {
    await player.play(track, options)
    if (isNewTrack) renderQueue()
    updatePlayer()
    if (shouldOpenVinylPage(options)) {
      showVinylMockPage()
      renderVinylPage(track)
    } else if (document.querySelector('.main')?.dataset.page === 'vinyl') {
      renderVinylPage(track)
    }
  } catch (error) {
    showAdminMessage(`Couldn't play this audio file: ${error.message}`, true)
    if (adminBackdrop) adminBackdrop.hidden = false
  }
}

function playLibraryTrack(track) {
  if (pauseIfCurrentTrack(track)) return
  isFeaturedAlbumActive = false
  activeDailyMixId = null
  player.setLibraryMode()
  renderQueue()
  return playTrack(track)
}

function showAdminMessage(message, isError = false) {
  if (adminMessage) {
    adminMessage.textContent = message
    adminMessage.classList.toggle('error', isError)
  }
  appMessage.textContent = message
  appMessage.classList.toggle('error', isError)
  appMessage.classList.add('visible')
  if (appMessageTimer) clearTimeout(appMessageTimer)
  appMessageTimer = setTimeout(() => appMessage.classList.remove('visible'), 5000)
}

playButton.addEventListener('click', async () => {
  if (!player.currentTrack) {
    if (localTracks.length) await playTrack(localTracks[0])
    else {
      showAdminMessage(canManageMusic
        ? 'Add an audio file to start listening.'
        : 'No music has been published yet.', false)
      if (adminBackdrop) adminBackdrop.hidden = false
    }
    return
  }
  await player.toggle()
})

document.querySelector('#radio-start').addEventListener('click', async () => {
  // Pause / resume only while already in an active radio session.
  if (player.isRadio && player.currentTrack) {
    await player.toggle()
    updatePlayer()
    updateRadioStatus()
    return
  }
  // Leaving library/album/mix playback: start a fresh radio cycle.
  await tuneRadio()
})

document.querySelector('.previous-button').addEventListener('click', async () => {
  if (player.isRadio) {
    const playlist = activePlaylist()
    const currentIndex = playlist.findIndex(track => track.id === player.currentTrack?.id)
    if (currentIndex > 0) await playTrack(playlist[currentIndex - 1])
    else if (playlist.length > 1) await playTrack(playlist[playlist.length - 1])
    return
  }
  const playlist = activePlaylist()
  if (!playlist.length) return
  const currentIndex = playlist.findIndex(track => track.id === player.currentTrack?.id)
  const previous = playlist[currentIndex < 0 ? 0 : (currentIndex + playlist.length - 1) % playlist.length]
  await playTrack(previous)
})
document.querySelector('.next-button').addEventListener('click', async () => {
  if (player.isRadio) {
    await advanceRadio()
    return
  }
  const playlist = activePlaylist()
  if (!playlist.length) return
  const currentIndex = playlist.findIndex(track => track.id === player.currentTrack?.id)
  const shuffled = document.querySelector('.shuffle-button').classList.contains('enabled')
  const nextIndex = shuffled && playlist.length > 1
    ? currentIndex < 0
      ? Math.floor(Math.random() * playlist.length)
      : (currentIndex + 1 + Math.floor(Math.random() * (playlist.length - 1))) % playlist.length
    : currentIndex < 0 ? 0 : (currentIndex + 1) % playlist.length
  const next = playlist[nextIndex]
  await playTrack(next)
})
document.querySelector('.shuffle-button').addEventListener('click', event => {
  event.currentTarget.classList.toggle('enabled')
  event.currentTarget.setAttribute('aria-pressed', event.currentTarget.classList.contains('enabled'))
})
document.querySelector('.seek-slider').addEventListener('input', event => {
  if (Number.isFinite(player.duration)) player.seek(player.duration * Number(event.currentTarget.value) / Number(event.currentTarget.max))
})
// Два регулятора громкости: в плеере и в карточке радио, держим их одинаковыми
const volumeSliders = document.querySelectorAll('.volume-slider,.radio-volume-slider')
const muteButtons = document.querySelectorAll('.mute-button,.radio-mute')
const setMuteLabels = label => muteButtons.forEach(button => button.setAttribute('aria-label', label))
volumeSliders.forEach(slider => slider.addEventListener('input', event => {
  player.setVolume(Number(event.currentTarget.value))
  const { value } = event.currentTarget
  volumeSliders.forEach(other => {
    other.value = value
    other.style.setProperty('--level', `${value * 100}%`)
  })
  setMuteLabels('Mute')
}))
muteButtons.forEach(button => button.addEventListener('click', () => {
  setMuteLabels(player.toggleMute() ? 'Unmute' : 'Mute')
}))

async function handleTrackEnded() {
  if (player.isRadio) {
    advanceRadio()
    return
  }
  const playlist = activePlaylist()
  if (!playlist.length) return
  const currentIndex = playlist.findIndex(track => track.id === player.currentTrack?.id)
  const nextIndex = document.querySelector('.shuffle-button').classList.contains('enabled')
    ? Math.floor(Math.random() * playlist.length)
    : (currentIndex + 1) % playlist.length
  if (currentIndex >= 0 && playlist.length > 1 && nextIndex !== currentIndex) {
    await playTrack(playlist[nextIndex], { fromAutoNext: true })
  }
}

player = createMusicPlayer({
  onChange: () => {
    updatePlayer()
    updateRadioStatus()
    scheduleTrackVisualizer()
  },
  onEnded: handleTrackEnded,
  onStop: track => {
    void recordRecentlyPlayed(track)
  },
  onError: () => {
    showAdminMessage('The browser could not decode this audio format. Try MP3, WAV, or OGG.', true)
    if (adminBackdrop) adminBackdrop.hidden = false
  },
  onVisualizerError: () => {
    showAdminMessage('The audio visualizer is unavailable in this browser; playback will continue.', true)
  }
})
player.setVolume(Number(document.querySelector('.volume-slider').value))
const trackDetails = createTrackDetails({
  getPlayer: () => player,
  getLikedTrackIds: () => likedTrackIds,
  coverFor,
  formatTime,
  icon,
  onToggleLike: toggleLikedTrack
})

const discoveryPages = createDiscoveryPages({
  getTracks: () => localTracks,
  getPlayer: () => player,
  getActivePlaylist: activePlaylist,
  coverFor,
  icon,
  formatTime,
  getLikedTrackIds: () => likedTrackIds,
  shuffledTracks,
  onPlayTrack: playLibraryTrack,
  onPlayLibraryTrack: playLibraryTrack,
  onTuneRadio: tuneRadio,
  onToggleLike: toggleLikedTrack,
  onRenderQueue: renderQueue,
  onError: message => showAdminMessage(message, true)
})
const {
  renderSearchResults,
  renderSearchPage,
  renderRadioPage,
  updateRadioStatus
} = discoveryPages

const searchInput = document.querySelector('#music-search')
searchInput.addEventListener('input', renderSearchResults)
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault()
    openSearchPage(searchInput.value)
  }
  if (event.key === 'Escape') {
    searchInput.value = ''
    renderSearchResults()
  }
})
const searchPageInput = document.querySelector('#search-page-input')
searchPageInput.addEventListener('input', renderSearchPage)
searchPageInput.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    searchPageInput.value = ''
    renderSearchPage()
  }
})
document.addEventListener('click', event => {
  if (!event.target.closest('.top-search-wrap')) {
    document.querySelector('#search-results').hidden = true
    searchInput.setAttribute('aria-expanded', 'false')
  }
})

document.querySelectorAll('.nav-item:not(.admin-entry)').forEach(button => button.addEventListener('click', () => {
  closeMobileMenu()
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'))
  button.classList.add('active')
  if (button.dataset.nav === 'Search') openSearchPage()
  if (button.dataset.nav === 'Home') showHomePage()
  if (button.dataset.nav === 'Radio') showRadioPage()
  if (button.dataset.nav === 'Liked songs') showLikedPage()
  if (button.dataset.nav === 'Albums') showAlbumsPage()
  if (button.dataset.nav === 'Recently played') showRecentlyPlayedPage()
}))

const mobileMenuButton = document.querySelector('#mobile-menu-button')
const mobileNavBackdrop = document.querySelector('#mobile-nav-backdrop')
function closeMobileMenu() {
  document.body.classList.remove('mobile-nav-open')
  mobileMenuButton?.setAttribute('aria-expanded', 'false')
}
mobileMenuButton.addEventListener('click', () => {
  const isOpen = document.body.classList.toggle('mobile-nav-open')
  mobileMenuButton.setAttribute('aria-expanded', String(isOpen))
})
mobileNavBackdrop.addEventListener('click', closeMobileMenu)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMobileMenu()
})
document.querySelector('#create-playlist').addEventListener('click', () => {
  showPlaylistsPage(null, true)
})

async function savePlaylistChanges(nextPlaylists, nextSelectedId = selectedPlaylistId) {
  const previousPlaylists = playlists
  const previousSelectedId = selectedPlaylistId
  playlists = nextPlaylists
  selectedPlaylistId = nextSelectedId
  playlistPages.render(playlists, selectedPlaylistId)
  const message = document.querySelector('#playlist-message')
  message.textContent = ''
  message.classList.remove('error')
  try {
    await savePlaylists(playlists)
    return true
  } catch (error) {
    playlists = previousPlaylists
    selectedPlaylistId = previousSelectedId
    playlistPages.render(playlists, selectedPlaylistId)
    message.textContent = `Couldn't save playlists: ${error.message}`
    message.classList.add('error')
    return false
  }
}

async function createPlaylist(name) {
  const playlist = { id: createId(), name, trackIds: [] }
  if (await savePlaylistChanges([...playlists, playlist], playlist.id)) {
    showPlaylistsPage(playlist.id)
    return true
  }
  return false
}

async function updatePlaylist(updatedPlaylist) {
  const next = playlists.map(playlist =>
    playlist.id === updatedPlaylist.id ? updatedPlaylist : playlist
  )
  await savePlaylistChanges(next)
}

async function deletePlaylist(id) {
  if (await savePlaylistChanges(
    playlists.filter(playlist => playlist.id !== id),
    selectedPlaylistId === id ? null : selectedPlaylistId
  )) {
    const message = document.querySelector('#playlist-message')
    message.textContent = 'Playlist deleted.'
    message.classList.remove('error')
  }
}

function playPlaylistTrack(playlist, startTrack) {
  if (pauseIfCurrentTrack(startTrack)) return
  const trackById = new Map(localTracks.map(track => [track.id, track]))
  const tracks = playlist.trackIds.map(id => trackById.get(id)).filter(Boolean)
  if (!tracks.length) return
  isFeaturedAlbumActive = false
  activeDailyMixId = null
  player.startAlbum(tracks)
  renderQueue()
  playTrack(startTrack)
}

function showPlaylistsPage(playlistId = null, focusCreate = false) {
  selectedPlaylistId = playlistId
  const main = document.querySelector('.main')
  main.dataset.page = 'playlists'
  main.scrollTop = 0
  playlistPages.render(playlists, selectedPlaylistId)
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'))
  if (focusCreate) playlistPages.showCreateForm()
}


function showVinylMockPage() {
  const mainEl = document.querySelector('.main')
  if (!mainEl) return
  mainEl.dataset.page = 'vinyl'
  mainEl.scrollTop = 0
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'))
}

function hideVinylMockPage() {
  const mainEl = document.querySelector('.main')
  if (!mainEl || mainEl.dataset.page !== 'vinyl') return
  mainEl.dataset.page = 'home'
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Home')
  })
}

window.__openVinylMock = showVinylMockPage

document.querySelector('#vinyl-back')?.addEventListener('click', event => {
  event.preventDefault()
  hideVinylMockPage()
})
// Capture phase so disabled state / other handlers cannot block the mock entry.
document.querySelector('#player-track-cover')?.addEventListener('click', event => {
  event.preventDefault()
  event.stopImmediatePropagation()
  const track = player.currentTrack
  if (track) {
    showVinylMockPage()
    renderVinylPage(track)
  }
}, true)
document.querySelector('#now-playing-cover')?.addEventListener('click', event => {
  event.preventDefault()
  event.stopImmediatePropagation()
  const track = player.currentTrack
  if (track) {
    showVinylMockPage()
    renderVinylPage(track)
  }
}, true)


function showRadioPage() {
  const main = document.querySelector('.main')
  main.dataset.page = 'radio'
  main.scrollTop = 0
  renderRadioPage()
  updateRadioStatus()
}

function showLikedPage() {
  const main = document.querySelector('.main')
  main.dataset.page = 'liked'
  main.scrollTop = 0
  renderLikedTracks()
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Liked songs')
  })
}

function showAlbumsPage(trackId = null) {
  const main = document.querySelector('.main')
  main.dataset.page = 'albums'
  main.scrollTop = 0
  selectedAlbumKey = trackId ? libraryPages.findAlbumKeyForTrack(trackId) : null
  renderAlbumsPage()
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Albums')
  })
}

function showRecentlyPlayedPage() {
  const main = document.querySelector('.main')
  main.dataset.page = 'recent'
  main.scrollTop = 0
  renderRecentTracks()
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Recently played')
  })
}

document.querySelector('#albums-back').addEventListener('click', () => {
  selectedAlbumKey = null
  renderAlbumsPage()
  document.querySelector('.main').scrollTop = 0
})

function openFeaturedAlbumPage() {
  const firstTrack = featuredAlbumTracks()[0]
  if (firstTrack) showAlbumsPage(firstTrack.id)
}

document.querySelector('#featured-album-title').addEventListener('click', openFeaturedAlbumPage)
document.querySelector('#featured-album-art-link').addEventListener('click', openFeaturedAlbumPage)
document.querySelector('#featured-album-art-link').addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  openFeaturedAlbumPage()
})

function openSearchPage(query = searchInput.value) {
  const main = document.querySelector('.main')
  main.dataset.page = 'search'
  main.scrollTop = 0
  searchPageInput.value = query
  renderSearchPage()
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Search')
  })
  document.querySelector('#search-results').hidden = true
  searchInput.setAttribute('aria-expanded', 'false')
  searchPageInput.focus()
}

function showHomePage() {
  const main = document.querySelector('.main')
  main.dataset.page = 'home'
  main.scrollTop = 0
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === 'Home')
  })
}
document.querySelector('.player-heart').addEventListener('click', event => {
  if (player.currentTrack) toggleLikedTrack(player.currentTrack, event)
})
document.querySelector('.featured-track-heart').addEventListener('click', event => {
  event.stopPropagation()
  if (isFeaturedAlbumActive && player.currentTrack) toggleLikedTrack(player.currentTrack, event)
})
document.querySelectorAll('.track-row[data-track] .track-play').forEach(button => button.addEventListener('click', () => {
  const track = localTracks.find(item => item.title === button.closest('[data-track]')?.dataset.track)
  if (track) {
    playLibraryTrack(track)
  }
  else {
    showAdminMessage(canManageMusic
      ? 'This sample track has no audio file. Add your own audio in Manage music.'
      : 'This preview is not part of the published catalog yet.', true)
    if (adminBackdrop) adminBackdrop.hidden = false
  }
}))

document.querySelector('#play-featured-album').addEventListener('click', async () => {
  const tracks = featuredAlbumTracks()
  if (!tracks.length) {
    showAlbumMessage(canManageMusic
      ? 'Add tracks in Manage music and select them for this album before playing.'
      : 'No tracks have been added to Album of the Week yet.', true)
    if (adminBackdrop) adminBackdrop.hidden = false
    return
  }
  if (isFeaturedAlbumActive && player.currentTrack &&
    tracks.some(track => track.id === player.currentTrack.id)) {
    try {
      await player.toggle()
    } catch (error) {
      showAlbumMessage(`Couldn't toggle album playback: ${error.message}`, true)
    }
    return
  }
  isFeaturedAlbumActive = true
  activeDailyMixId = null
  player.startAlbum(tracks)
  renderQueue()
  await playTrack(tracks[0], { restart: true })
})

loadStoredTracks().catch(error => {
  showAdminMessage(`Couldn't load music library: ${error.message}`, true)
  if (adminBackdrop) adminBackdrop.hidden = false
}).finally(() => {
  const main = document.querySelector('.main')
  main.removeAttribute('data-loading')
  main.setAttribute('aria-busy', 'false')
  main.querySelector('.hero').removeAttribute('data-loading')
  main.querySelector('#daily-mixes-grid').setAttribute('aria-busy', 'false')
  main.querySelector('#local-track-list').setAttribute('aria-busy', 'false')
  main.querySelectorAll('.skeleton-card,.skeleton-row').forEach(skeleton => skeleton.remove())
})

// Тонарм. Все размеры в долях ширины .vinyl-stage.
// Точки на Tonearm.png (321×1459): ось (183, 335), игла (81, 1445).
var tonearmTrack = null
function updateTonearm() {
  const arm = document.querySelector('.vinyl-tonearm-arm')
  if (!arm) return
  const track = player.currentTrack
  const duration = player.duration || track?.duration || 0
  let angle = 0 // покой: игла за краем пластинки
  const started = player.isPlaying || player.currentTime > 0
  if (tonearmTrack && track?.id === tonearmTrack.id && duration && started) {
    const progress = Math.min(player.currentTime / duration, 1)
    // Радиус, на котором сейчас должна быть игла (пластинка занимает 75% ширины)
    const radius = (0.5 - (tonearmTrack.inset + tonearmTrack.share * progress)) * 0.75
    const dx = 0.5 - 0.894 // от оси до центра пластинки
    const dy = 0.381 - 0.129
    const distance = Math.hypot(dx, dy)
    const length = 0.5 // от оси до иглы
    const toCentre = Math.atan2(-dx, dy)
    const between = Math.acos((distance ** 2 + length ** 2 - radius ** 2) / (2 * distance * length))
    const imageTilt = Math.atan2(183 - 81, 1445 - 335)
    angle = (toCentre - between - imageTilt) * 180 / Math.PI
  }
  arm.style.transform = `rotate(${angle.toFixed(2)}deg)`
}
setInterval(updateTonearm, 250)
