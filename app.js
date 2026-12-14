const APP_NAME = 'MonsoonMusic';
const GENRES = ['All', 'Electronic', 'Hip-Hop/Rap', 'Pop', 'Rock', 'Ambient', 'R&B/Soul'];

// State
let audiusHost = '';
let currentTracks = [];
let queue = [];
let likedTracks = JSON.parse(localStorage.getItem('liked_tracks') || '[]');
let currentTrack = null;
let activeTab = 'home';
let selectedGenre = 'All';
let isPlaying = false;
let isShuffle = false;
let isRepeat = false;
let isSeeking = false;

// DOM Elements
const audio = document.getElementById('audio-player');
const tracksGrid = document.getElementById('tracks-grid');
const genreBar = document.getElementById('genre-bar');
const sectionTitle = document.getElementById('section-title');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');

const navHome = document.getElementById('nav-home');
const navSearch = document.getElementById('nav-search');
const navLiked = document.getElementById('nav-liked');
const mobHome = document.getElementById('mob-home');
const mobLiked = document.getElementById('mob-liked');
const likedCountEl = document.getElementById('liked-count');
const mobLikedCountEl = document.getElementById('mob-liked-count');

const playerArt = document.getElementById('player-art');
const playerPlaceholder = document.getElementById('player-placeholder');
const playerTitle = document.getElementById('player-title');
const playerArtist = document.getElementById('player-artist');
const playerLikeBtn = document.getElementById('player-like-btn');

const btnPlay = document.getElementById('btn-play');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnShuffle = document.getElementById('btn-shuffle');
const btnRepeat = document.getElementById('btn-repeat');

const seekBar = document.getElementById('seek-bar');
const currentTimeEl = document.getElementById('current-time');
const totalTimeEl = document.getElementById('total-time');

const btnMute = document.getElementById('btn-mute');
const iconVol = document.getElementById('icon-vol');
const iconMuted = document.getElementById('icon-muted');
const volumeBar = document.getElementById('volume-bar');

// Helpers
function formatTime(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function updateLikedCounts() {
  likedCountEl.textContent = likedTracks.length;
  mobLikedCountEl.textContent = likedTracks.length;
}

function isTrackLiked(trackId) {
  return likedTracks.some((t) => t.id === trackId);
}

// Audius API (with automatic fallback if a node is offline)
let hostList = [];

async function getAudiusHosts() {
  if (hostList.length > 0) return hostList;
  const res = await fetch('https://api.audius.co');
  if (!res.ok) throw new Error('Failed to fetch Audius node list');
  const json = await res.json();
  hostList = json.data || [];
  return hostList;
}

async function fetchFromAudius(path) {
  const hosts = await getAudiusHosts();

  // Try up to 5 different servers until one works
  for (const host of hosts.slice(0, 5)) {
    try {
      const res = await fetch(`${host}${path}`, {
  headers: { 'x-api-key': '3917ec05bedad63eaee661f229b63dd12722012e' }
});
      if (res.ok) {
        audiusHost = host; // Save the working server for streaming
        return await res.json();
      }
    } catch (err) {
      console.warn(`Node ${host} failed, trying next...`);
    }
  }
  throw new Error('All Audius nodes failed to respond');
}

async function fetchTrending(genre = 'All') {
  showSkeletons();
  try {
    const params = new URLSearchParams({ app_name: APP_NAME, limit: '24' });
    if (genre !== 'All') params.append('genre', genre);

    const json = await fetchFromAudius(`/v1/tracks/trending?${params.toString()}`);
    currentTracks = json.data || [];
    renderTracks(currentTracks);
  } catch (err) {
    console.error(err);
    tracksGrid.innerHTML = `<div class="empty-state">Could not connect to Audius. Check your internet or press F12 to view Console errors.</div>`;
  }
}

async function searchAudius(query) {
  if (!query.trim()) return;
  showSkeletons();
  try {
    const params = new URLSearchParams({ app_name: APP_NAME, query: query.trim() });
    const json = await fetchFromAudius(`/v1/tracks/search?${params.toString()}`);
    currentTracks = json.data || [];
    renderTracks(currentTracks);
  } catch (err) {
    console.error(err);
    tracksGrid.innerHTML = `<div class="empty-state">Search failed. Please try again.</div>`;
  }
}

function getStreamUrl(trackId) {
  return `${audiusHost}/v1/tracks/${trackId}/stream?app_name=${APP_NAME}`;
}

// Rendering
function renderGenres() {
  genreBar.innerHTML = '';
  GENRES.forEach((genre) => {
    const btn = document.createElement('button');
    btn.className = `genre-pill ${selectedGenre === genre ? 'active' : ''}`;
    btn.textContent = genre;
    btn.addEventListener('click', () => {
      selectedGenre = genre;
      sectionTitle.textContent = genre === 'All' ? 'Trending Now' : `Trending ${genre}`;
      renderGenres();
      fetchTrending(genre);
    });
    genreBar.appendChild(btn);
  });
}

function showSkeletons() {
  tracksGrid.innerHTML = '';
  for (let i = 0; i < 12; i++) {
    const skel = document.createElement('div');
    skel.className = 'skeleton';
    skel.innerHTML = `
      <div class="skeleton-img"></div>
      <div class="skeleton-line"></div>
      <div class="skeleton-line short"></div>
    `;
    tracksGrid.appendChild(skel);
  }
}

function renderTracks(tracksList) {
  tracksGrid.innerHTML = '';

  if (!tracksList || tracksList.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No tracks found. Try another search or genre!';
    tracksGrid.appendChild(empty);
    return;
  }

  tracksList.forEach((track) => {
    const isCurrent = currentTrack && currentTrack.id === track.id;
    const liked = isTrackLiked(track.id);
    const artwork = track.artwork?.['480x480'] || track.artwork?.['150x150'] || '';

    const card = document.createElement('div');
    card.className = `track-card ${isCurrent ? 'playing' : ''}`;
    card.addEventListener('click', () => playTrack(track, tracksList));

    // Artwork container
    const artWrap = document.createElement('div');
    artWrap.className = 'artwork-wrap';

    if (artwork) {
      const img = document.createElement('img');
      img.src = artwork;
      img.alt = track.title;
      img.loading = 'lazy';
      artWrap.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className = 'artwork-fallback';
      fallback.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 18V5l12-2v13"></path>
          <circle cx="6" cy="18" r="3"></circle>
          <circle cx="18" cy="16" r="3"></circle>
        </svg>`;
      artWrap.appendChild(fallback);
    }

    const playBtn = document.createElement('button');
    playBtn.className = 'card-play-btn';
    playBtn.innerHTML =
      isCurrent && isPlaying
        ? `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`
        : `<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
    artWrap.appendChild(playBtn);

    // Card info
    const info = document.createElement('div');
    info.className = 'card-info';

    const textWrap = document.createElement('div');
    textWrap.className = 'card-text';

    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = track.title;

    const artistEl = document.createElement('div');
    artistEl.className = 'card-artist';
    artistEl.textContent = track.user?.name || 'Unknown Artist';

    textWrap.appendChild(titleEl);
    textWrap.appendChild(artistEl);

    const likeBtn = document.createElement('button');
    likeBtn.className = `card-like-btn ${liked ? 'liked' : ''}`;
    likeBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
      </svg>`;
    likeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleLike(track);
    });

    info.appendChild(textWrap);
    info.appendChild(likeBtn);

    card.appendChild(artWrap);
    card.appendChild(info);
    tracksGrid.appendChild(card);
  });
}

// Playback Controls
function playTrack(track, list) {
  if (!audiusHost) return;

  if (currentTrack && currentTrack.id === track.id) {
    togglePlayPause();
    return;
  }

  queue = list;
  currentTrack = track;
  audio.src = getStreamUrl(track.id);
  audio.play().then(() => {
    isPlaying = true;
    updatePlayerUI();
    updateMediaSession();
    renderActiveList();
  }).catch(console.error);
}

function togglePlayPause() {
  if (!currentTrack) return;
  if (isPlaying) {
    audio.pause();
    isPlaying = false;
  } else {
    audio.play().catch(console.error);
    isPlaying = true;
  }
  updatePlayerUI();
  renderActiveList();
}

function playNext() {
  if (!currentTrack || queue.length === 0) return;
  if (isShuffle) {
    const rand = Math.floor(Math.random() * queue.length);
    playTrack(queue[rand], queue);
    return;
  }
  const idx = queue.findIndex((t) => t.id === currentTrack.id);
  const nextIdx = (idx + 1) % queue.length;
  playTrack(queue[nextIdx], queue);
}

function playPrev() {
  if (!currentTrack || queue.length === 0) return;
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  const idx = queue.findIndex((t) => t.id === currentTrack.id);
  const prevIdx = (idx - 1 + queue.length) % queue.length;
  playTrack(queue[prevIdx], queue);
}

function toggleLike(track) {
  if (isTrackLiked(track.id)) {
    likedTracks = likedTracks.filter((t) => t.id !== track.id);
  } else {
    likedTracks = [track, ...likedTracks];
  }
  localStorage.setItem('liked_tracks', JSON.stringify(likedTracks));
  updateLikedCounts();
  updatePlayerUI();
  renderActiveList();
}

function updatePlayerUI() {
  btnPlay.disabled = !currentTrack;

  if (isPlaying) {
    iconPlay.classList.add('hidden');
    iconPause.classList.remove('hidden');
  } else {
    iconPlay.classList.remove('hidden');
    iconPause.classList.add('hidden');
  }

  if (currentTrack) {
    const art = currentTrack.artwork?.['150x150'] || currentTrack.artwork?.['480x480'];
    if (art) {
      playerArt.src = art;
      playerArt.classList.remove('hidden');
      playerPlaceholder.classList.add('hidden');
    } else {
      playerArt.classList.add('hidden');
      playerPlaceholder.classList.remove('hidden');
    }

    playerTitle.textContent = currentTrack.title;
    playerArtist.textContent = currentTrack.user?.name || 'Unknown Artist';
    playerLikeBtn.classList.remove('hidden');
    playerLikeBtn.classList.toggle('liked', isTrackLiked(currentTrack.id));
  }
}

function updateMediaSession() {
  if (!currentTrack || !('mediaSession' in navigator)) return;
  const art = currentTrack.artwork?.['480x480'] || currentTrack.artwork?.['150x150'];
  navigator.mediaSession.metadata = new MediaMetadata({
    title: currentTrack.title,
    artist: currentTrack.user?.name || 'Audius Artist',
    artwork: art ? [{ src: art, sizes: '480x480', type: 'image/jpeg' }] : [],
  });
  navigator.mediaSession.setActionHandler('play', togglePlayPause);
  navigator.mediaSession.setActionHandler('pause', togglePlayPause);
  navigator.mediaSession.setActionHandler('previoustrack', playPrev);
  navigator.mediaSession.setActionHandler('nexttrack', playNext);
}

function renderActiveList() {
  renderTracks(activeTab === 'liked' ? likedTracks : currentTracks);
}

// Navigation
function switchTab(tab) {
  activeTab = tab;

  [navHome, navSearch, navLiked].forEach((b) => b.classList.remove('active'));
  [mobHome, mobLiked].forEach((b) => b.classList.remove('active'));

  if (tab === 'home') {
    navHome.classList.add('active');
    mobHome.classList.add('active');
    genreBar.classList.remove('hidden');
    sectionTitle.textContent = selectedGenre === 'All' ? 'Trending Now' : `Trending ${selectedGenre}`;
    fetchTrending(selectedGenre);
  } else if (tab === 'search') {
    navSearch.classList.add('active');
    genreBar.classList.add('hidden');
    sectionTitle.textContent = searchInput.value ? `Results for "${searchInput.value}"` : 'Search Audius';
    searchInput.focus();
  } else if (tab === 'liked') {
    navLiked.classList.add('active');
    mobLiked.classList.add('active');
    genreBar.classList.add('hidden');
    sectionTitle.textContent = 'Your Liked Songs';
    renderTracks(likedTracks);
  }
}

// Event Listeners
navHome.addEventListener('click', () => switchTab('home'));
navSearch.addEventListener('click', () => switchTab('search'));
navLiked.addEventListener('click', () => switchTab('liked'));
mobHome.addEventListener('click', () => switchTab('home'));
mobLiked.addEventListener('click', () => switchTab('liked'));

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (!q) return;
  activeTab = 'search';
  [navHome, navSearch, navLiked].forEach((b) => b.classList.remove('active'));
  navSearch.classList.add('active');
  genreBar.classList.add('hidden');
  sectionTitle.textContent = `Results for "${q}"`;
  searchAudius(q);
});

btnPlay.addEventListener('click', togglePlayPause);
btnNext.addEventListener('click', playNext);
btnPrev.addEventListener('click', playPrev);

btnShuffle.addEventListener('click', () => {
  isShuffle = !isShuffle;
  btnShuffle.classList.toggle('active-green', isShuffle);
});

btnRepeat.addEventListener('click', () => {
  isRepeat = !isRepeat;
  btnRepeat.classList.toggle('active-green', isRepeat);
});

playerLikeBtn.addEventListener('click', () => {
  if (currentTrack) toggleLike(currentTrack);
});

// Audio Events
audio.addEventListener('loadedmetadata', () => {
  seekBar.max = audio.duration || 100;
  totalTimeEl.textContent = formatTime(audio.duration);
});

audio.addEventListener('timeupdate', () => {
  if (!isSeeking) {
    seekBar.value = audio.currentTime || 0;
    currentTimeEl.textContent = formatTime(audio.currentTime);
  }
});

audio.addEventListener('ended', () => {
  if (isRepeat) {
    audio.currentTime = 0;
    audio.play();
  } else {
    playNext();
  }
});

// Seek Slider Events
seekBar.addEventListener('input', () => {
  isSeeking = true;
  currentTimeEl.textContent = formatTime(seekBar.value);
});

seekBar.addEventListener('change', () => {
  audio.currentTime = Number(seekBar.value);
  isSeeking = false;
});

// Volume Events
audio.volume = Number(volumeBar.value);

volumeBar.addEventListener('input', () => {
  audio.muted = false;
  audio.volume = Number(volumeBar.value);
  iconVol.classList.remove('hidden');
  iconMuted.classList.add('hidden');
});

btnMute.addEventListener('click', () => {
  audio.muted = !audio.muted;
  iconVol.classList.toggle('hidden', audio.muted);
  iconMuted.classList.toggle('hidden', !audio.muted);
});

// Init App
updateLikedCounts();
renderGenres();
fetchTrending('All');
