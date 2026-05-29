const STORAGE_KEY = 'playlstr_playlists';
const GENRES = ['Pop', 'Hip-Hop', 'Rock', 'Electronic', 'Jazz', 'Classical', 'R&B', 'Metal', 'Country', 'Reggae'];

let playlists = [];
let editingId = null;
let pendingSongs = [];
let selectedGenre = '';
let activeGenreFilter = '';
let isSortedAZ = false;

function loadPlaylists() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    playlists = raw ? JSON.parse(raw) : [];
  } catch {
    playlists = [];
  }
}

function savePlaylists() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById('view-' + id).classList.remove('hidden');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === id);
  });
}

function updateSidebarCount() {
  document.getElementById('playlist-count').textContent =
    playlists.length + ' playlist' + (playlists.length !== 1 ? 's' : '');
}

function sortPlaylistsByName() {
  isSortedAZ = !isSortedAZ;
  document.getElementById('sort-btn').textContent = isSortedAZ ? 'Sort Z–A' : 'Sort A–Z';
  renderPlaylists(document.getElementById('search-input').value);
}

function filterByGenre(genre) {
  activeGenreFilter = activeGenreFilter === genre ? '' : genre;

  document.querySelectorAll('.genre-filter-chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.genre === activeGenreFilter);
  });

  renderPlaylists(document.getElementById('search-input').value);
}

function renderGenreFilterBar() {
  const bar = document.getElementById('genre-filter-bar');
  bar.innerHTML = '';

  const usedGenres = [...new Set(playlists.map(p => p.genre).filter(Boolean))].sort();

  usedGenres.forEach(g => {
    const chip = document.createElement('button');
    chip.className = 'genre-filter-chip' + (activeGenreFilter === g ? ' active' : '');
    chip.textContent = g;
    chip.dataset.genre = g;
    chip.addEventListener('click', () => filterByGenre(g));
    bar.appendChild(chip);
  });
}

function renderPlaylists(filter) {
  const grid = document.getElementById('playlist-grid');
  const empty = document.getElementById('empty-state');

  const query = (filter || '').toLowerCase().trim();

  let list = activeGenreFilter
    ? playlists.filter(p => p.genre === activeGenreFilter)
    : [...playlists];

  if (query) {
    list = list.filter(p => {
      if (p.name.toLowerCase().includes(query)) return true;
      if (p.genre.toLowerCase().includes(query)) return true;
      return p.songs.some(s =>
        s.title.toLowerCase().includes(query) || s.artist.toLowerCase().includes(query)
      );
    });
  }

  if (isSortedAZ) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    list.sort((a, b) => b.name.localeCompare(a.name));
  }

  grid.innerHTML = '';

  if (list.length === 0) {
    empty.style.display = 'block';
    empty.textContent = query || activeGenreFilter ? 'No results found.' : 'No playlists yet. Create your first one!';
    return;
  }

  empty.style.display = 'none';

  list.forEach(pl => {
    const card = document.createElement('div');
    card.className = 'playlist-card';
    card.innerHTML =
      '<div class="card-genre">' + escapeHtml(pl.genre || 'Uncategorized') + '</div>' +
      '<div class="card-name">' + escapeHtml(pl.name) + '</div>' +
      '<div class="card-meta">' +
        '<span>' + pl.songs.length + ' songs</span>' +
        '<span>' + getArtistCount(pl.songs) + ' artists</span>' +
      '</div>';
    card.addEventListener('click', () => openDetail(pl.id));
    grid.appendChild(card);
  });
}

function getArtistCount(songs) {
  return new Set(songs.map(s => s.artist.toLowerCase())).size;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openDetail(id) {
  const pl = playlists.find(p => p.id === id);
  if (!pl) return;

  document.getElementById('detail-name').textContent = pl.name;
  document.getElementById('detail-genre').textContent = pl.genre || 'Uncategorized';

  const content = document.getElementById('detail-content');
  content.innerHTML = '';

  if (pl.songs.length === 0) {
    content.innerHTML = '<p class="no-songs">No songs in this playlist yet.</p>';
  } else {
    const byArtist = {};
    pl.songs.forEach(s => {
      const key = s.artist || 'Unknown Artist';
      if (!byArtist[key]) byArtist[key] = [];
      byArtist[key].push(s);
    });

    let idx = 1;
    Object.keys(byArtist).sort().forEach(artist => {
      const group = document.createElement('div');
      group.className = 'artist-group';

      let html = '<div class="artist-heading">' + escapeHtml(artist) + '</div>';
      byArtist[artist].forEach(s => {
        html +=
          '<div class="detail-song-item">' +
            '<span class="detail-song-num">' + idx++ + '</span>' +
            '<span class="detail-song-title">' + escapeHtml(s.title) + '</span>' +
          '</div>';
      });

      group.innerHTML = html;
      content.appendChild(group);
    });
  }

  document.getElementById('edit-btn').onclick = () => openEdit(id);
  document.getElementById('delete-btn').onclick = () => deletePlaylist(id);

  showView('detail');
}

function deletePlaylist(id) {
  if (!confirm('Delete this playlist?')) return;
  playlists = playlists.filter(p => p.id !== id);
  savePlaylists();
  updateSidebarCount();
  renderGenreFilterBar();
  renderPlaylists(document.getElementById('search-input').value);
  showView('playlists');
}

function openCreate() {
  editingId = null;
  pendingSongs = [];
  selectedGenre = '';

  document.getElementById('form-title').textContent = 'Create Playlist';
  document.getElementById('playlist-name').value = '';
  document.getElementById('custom-genre').value = '';
  document.getElementById('song-artist').value = '';
  document.getElementById('song-title').value = '';

  renderGenreChips();
  renderSongList();
  showView('create');
}

function openEdit(id) {
  const pl = playlists.find(p => p.id === id);
  if (!pl) return;

  editingId = id;
  pendingSongs = [...pl.songs];
  selectedGenre = pl.genre;

  document.getElementById('form-title').textContent = 'Edit Playlist';
  document.getElementById('playlist-name').value = pl.name;

  if (GENRES.includes(pl.genre)) {
    selectedGenre = pl.genre;
    document.getElementById('custom-genre').value = '';
  } else {
    selectedGenre = '';
    document.getElementById('custom-genre').value = pl.genre;
  }

  renderGenreChips();
  renderSongList();
  showView('create');
}

function renderGenreChips() {
  const container = document.getElementById('genre-chips');
  container.innerHTML = '';
  GENRES.forEach(g => {
    const chip = document.createElement('button');
    chip.className = 'genre-chip' + (selectedGenre === g ? ' selected' : '');
    chip.textContent = g;
    chip.addEventListener('click', () => {
      selectedGenre = selectedGenre === g ? '' : g;
      if (selectedGenre) document.getElementById('custom-genre').value = '';
      renderGenreChips();
    });
    container.appendChild(chip);
  });
}

function renderSongList() {
  const list = document.getElementById('song-list');
  list.innerHTML = '';
  pendingSongs.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'song-item';
    item.innerHTML =
      '<div class="song-info">' +
        '<span class="song-track">' + escapeHtml(s.title) + '</span>' +
        '<span class="song-artist">' + escapeHtml(s.artist) + '</span>' +
      '</div>' +
      '<button class="song-remove" aria-label="Remove song">&times;</button>';
    item.querySelector('.song-remove').addEventListener('click', () => {
      pendingSongs.splice(i, 1);
      renderSongList();
    });
    list.appendChild(item);
  });
}

function addSong() {
  const artist = document.getElementById('song-artist').value.trim();
  const title = document.getElementById('song-title').value.trim();
  if (!artist || !title) return;

  pendingSongs.push({ artist, title });
  document.getElementById('song-artist').value = '';
  document.getElementById('song-title').value = '';
  renderSongList();
  document.getElementById('song-artist').focus();
}

function savePlaylist() {
  const name = document.getElementById('playlist-name').value.trim();
  const customGenre = document.getElementById('custom-genre').value.trim();
  const genre = customGenre || selectedGenre || 'Uncategorized';

  if (!name) {
    alert('Please give your playlist a name.');
    document.getElementById('playlist-name').focus();
    return;
  }

  if (editingId) {
    const idx = playlists.findIndex(p => p.id === editingId);
    if (idx > -1) {
      playlists[idx] = { id: editingId, name, genre, songs: [...pendingSongs] };
    }
  } else {
    playlists.push({ id: generateId(), name, genre, songs: [...pendingSongs] });
  }

  savePlaylists();
  updateSidebarCount();
  renderGenreFilterBar();
  renderPlaylists(document.getElementById('search-input').value);
  showView('playlists');
}

document.querySelector('[data-view="playlists"]').addEventListener('click', () => {
  showView('playlists');
});

document.querySelector('[data-view="create"]').addEventListener('click', openCreate);

document.getElementById('sort-btn').addEventListener('click', sortPlaylistsByName);

document.getElementById('add-song-btn').addEventListener('click', addSong);

document.getElementById('song-title').addEventListener('keydown', e => {
  if (e.key === 'Enter') addSong();
});

document.getElementById('save-btn').addEventListener('click', savePlaylist);

document.getElementById('cancel-btn').addEventListener('click', () => {
  showView('playlists');
});

document.getElementById('back-btn').addEventListener('click', () => {
  showView('playlists');
});

document.getElementById('search-input').addEventListener('input', e => {
  renderPlaylists(e.target.value);
});

loadPlaylists();
updateSidebarCount();
renderGenreFilterBar();
renderPlaylists();