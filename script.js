// TMDB API Configuration
const API_KEY = '97b8f1655c9b83d1172d3c6bbc719bbf'; // Replace with your actual API key
const BASE_URL = 'https://api.themoviedb.org/3';
const IMG_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const PLACEHOLDER_IMG = 'https://via.placeholder.com/500x750/333333/FFFFFF?text=No+Image';

// App State
let currentCategory = 'now_playing';
let currentPage = 1;
let totalPages = 1;
let favorites = JSON.parse(localStorage.getItem('favorites')) || {};
let myList = JSON.parse(localStorage.getItem('myList')) || {};
let alreadyWatched = JSON.parse(localStorage.getItem('alreadyWatched')) || {};
let watchLater = JSON.parse(localStorage.getItem('watchLater')) || {};
let movieCache = {}; // movieId -> minimal movie snapshot for cards
let isDarkMode = localStorage.getItem('darkMode') === 'true' || 
                (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
let genres = [];
let languages = [];

// Default fallback data (merged with API results)
const DEFAULT_GENRES = [
    { id: 28, name: 'Action' },
    { id: 12, name: 'Adventure' },
    { id: 16, name: 'Animation' },
    { id: 35, name: 'Comedy' },
    { id: 80, name: 'Crime' },
    { id: 99, name: 'Documentary' },
    { id: 18, name: 'Drama' },
    { id: 10751, name: 'Family' },
    { id: 14, name: 'Fantasy' },
    { id: 36, name: 'History' },
    { id: 27, name: 'Horror' },
    { id: 10402, name: 'Music' },
    { id: 9648, name: 'Mystery' },
    { id: 10749, name: 'Romance' },
    { id: 878, name: 'Science Fiction' },
    { id: 10770, name: 'TV Movie' },
    { id: 53, name: 'Thriller' },
    { id: 10752, name: 'War' },
    { id: 37, name: 'Western' }
];

const DEFAULT_LANGUAGES = [
    { iso_639_1: 'en', english_name: 'English' },
    { iso_639_1: 'es', english_name: 'Spanish' },
    { iso_639_1: 'fr', english_name: 'French' },
    { iso_639_1: 'de', english_name: 'German' },
    { iso_639_1: 'it', english_name: 'Italian' },
    { iso_639_1: 'pt', english_name: 'Portuguese' },
	{ iso_639_1: 'uk', english_name: 'Persian' },
    { iso_639_1: 'ru', english_name: 'Russian' },
    { iso_639_1: 'ja', english_name: 'Japanese' },
    { iso_639_1: 'ko', english_name: 'Korean' },
    { iso_639_1: 'zh', english_name: 'Chinese' },
    { iso_639_1: 'ar', english_name: 'Arabic' },
    { iso_639_1: 'hi', english_name: 'Hindi' },
    { iso_639_1: 'bn', english_name: 'Bengali' },
    { iso_639_1: 'tr', english_name: 'Turkish' },
    { iso_639_1: 'nl', english_name: 'Dutch' },
    { iso_639_1: 'sv', english_name: 'Swedish' },
    { iso_639_1: 'no', english_name: 'Norwegian' },
    { iso_639_1: 'da', english_name: 'Danish' },
    { iso_639_1: 'fi', english_name: 'Finnish' },
    { iso_639_1: 'pl', english_name: 'Polish' },
    { iso_639_1: 'cs', english_name: 'Czech' },
    { iso_639_1: 'el', english_name: 'Greek' },
    { iso_639_1: 'he', english_name: 'Hebrew' },
    { iso_639_1: 'th', english_name: 'Thai' },
    { iso_639_1: 'vi', english_name: 'Vietnamese' },
    { iso_639_1: 'id', english_name: 'Indonesian' },
    { iso_639_1: 'ro', english_name: 'Romanian' },
    { iso_639_1: 'hu', english_name: 'Hungarian' },
    { iso_639_1: 'uk', english_name: 'Ukrainian' }
];

// DOM Elements
const moviesGrid = document.getElementById('movies-grid');
const sectionTitle = document.getElementById('section-title');
const pageInfo = document.getElementById('page-info');
const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const themeToggle = document.getElementById('theme-toggle');
const searchInput = document.querySelector('.search-input');
const searchBtn = document.querySelector('.search-btn');
const navLinks = document.querySelectorAll('.nav-link');
const favoritesLink = document.getElementById('favorites-link');
// Optional custom list nav links if present in HTML
const myListLink = document.getElementById('mylist-link');
const watchedLink = document.getElementById('watched-link');
const watchingNowLink = document.getElementById('watchingnow-link'); // legacy id if present
const movieModal = document.getElementById('movie-modal');
const closeModalBtn = document.getElementById('close-modal');
const modalBody = document.getElementById('modal-body');
const genreFilter = document.getElementById('genre-filter');
const yearFilter = document.getElementById('year-filter');
const languageFilter = document.getElementById('language-filter');
const applyFiltersBtn = document.querySelector('.apply-filters');
const movieDetailPage = document.getElementById('movie-detail-page');
const movieDetailContent = document.getElementById('movie-detail-content');
const backBtn = document.getElementById('back-btn');
const mainContent = document.querySelector('main');

// Initialize the app
document.addEventListener('DOMContentLoaded', initApp);

async function initApp() {
    // Set initial theme
    setTheme(isDarkMode);
    
    // Load genres and languages
    await loadGenres();
    await loadLanguages();
    
	// Load initial movies
	loadMovies(currentCategory, currentPage);
    
    // Set up event listeners
    setupEventListeners();
}

	function setupEventListeners() {
    // Theme toggle
    themeToggle.addEventListener('click', toggleTheme);
    
    // Navigation
		navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
				if (link.id === 'favorites-link') {
                showFavorites();
            } else {
                const category = link.getAttribute('data-category');
                setActiveCategory(category);
                loadMovies(category, 1);
            }
        });
    });

    // Custom list nav links (if they exist)
        if (myListLink) myListLink.addEventListener('click', (e) => { e.preventDefault(); showCustomList('myList'); });
        if (watchedLink) watchedLink.addEventListener('click', (e) => { e.preventDefault(); showCustomList('alreadyWatched'); });
        if (watchingNowLink) watchingNowLink.addEventListener('click', (e) => { e.preventDefault(); showCustomList('watchLater'); });

        // Account menu interactions
        const accountBtn = document.getElementById('account-button');
        const accountMenu = document.getElementById('account-menu');
        if (accountBtn && accountMenu) {
            accountBtn.addEventListener('click', () => {
                const isOpen = accountMenu.classList.toggle('open');
                accountBtn.setAttribute('aria-expanded', String(isOpen));
                if (isOpen) {
                    // focus first item for accessibility
                    const first = accountMenu.querySelector('.account-item');
                    if (first) first.focus();
                }
            });
            accountBtn.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const first = accountMenu.querySelector('.account-item');
                    accountMenu.classList.add('open');
                    accountBtn.setAttribute('aria-expanded', 'true');
                    if (first) first.focus();
                }
            });
            accountMenu.addEventListener('click', (e) => {
                const link = e.target.closest('.account-item');
                if (!link) return;
                e.preventDefault();
                const action = link.getAttribute('data-action');
                if (action === 'home') { setActiveCategory('now_playing'); loadMovies('now_playing', 1); }
                if (action === 'myList') { showCustomList('myList'); }
                if (action === 'alreadyWatched') { showCustomList('alreadyWatched'); }
                if (action === 'watchLater') { showCustomList('watchLater'); }
                // settings placeholder
                if (action === 'settings') { alert('Settings coming soon'); }
                accountMenu.classList.remove('open');
                accountBtn.setAttribute('aria-expanded', 'false');
            });
            accountMenu.addEventListener('keydown', (e) => {
                const items = Array.from(accountMenu.querySelectorAll('.account-item'));
                const idx = items.indexOf(document.activeElement);
                if (e.key === 'Escape') {
                    accountMenu.classList.remove('open');
                    accountBtn.setAttribute('aria-expanded', 'false');
                    accountBtn.focus();
                } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const next = items[(idx + 1) % items.length] || items[0];
                    if (next) next.focus();
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const prev = items[(idx - 1 + items.length) % items.length] || items[0];
                    if (prev) prev.focus();
                }
            });
            document.addEventListener('click', (e) => {
                if (!accountMenu.contains(e.target) && !accountBtn.contains(e.target)) {
                    accountMenu.classList.remove('open');
                    accountBtn.setAttribute('aria-expanded', 'false');
                }
            });
        }

        // Bottom navigation
        const navHome = document.getElementById('nav-home');
        const navMy = document.getElementById('nav-mylist');
        const navWatched = document.getElementById('nav-watched');
        const navLater = document.getElementById('nav-watchlater');
        const navSettings = document.getElementById('nav-settings');
        if (navHome) navHome.addEventListener('click', () => { setActiveCategory('now_playing'); loadMovies('now_playing', 1); });
        if (navMy) navMy.addEventListener('click', () => { showCustomList('myList'); });
        if (navWatched) navWatched.addEventListener('click', () => { showCustomList('alreadyWatched'); });
        if (navLater) navLater.addEventListener('click', () => { showCustomList('watchLater'); });
        if (navSettings) navSettings.addEventListener('click', () => { alert('Settings coming soon'); });
    
    // Pagination
    prevPageBtn.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            loadMovies(currentCategory, currentPage);
        }
    });
    
    nextPageBtn.addEventListener('click', () => {
        if (currentPage < totalPages) {
            currentPage++;
            loadMovies(currentCategory, currentPage);
        }
    });
    
    // Search
    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            performSearch();
        }
    });
    
	// Modal
    closeModalBtn.addEventListener('click', () => {
        movieModal.style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        if (e.target === movieModal) {
            movieModal.style.display = 'none';
        }
    });
    
	// Filters
    applyFiltersBtn.addEventListener('click', applyFilters);

	// Back button for movie detail page
	if (backBtn) {
		backBtn.addEventListener('click', () => {
			showHomePage();
		});
	}

		// Event delegation for dynamic movie card buttons
		moviesGrid.addEventListener('click', (e) => {
			const target = e.target.closest('button');
			if (!target) return;
			const movieId = target.getAttribute('data-id');
			if (!movieId) return;

			// Handle watch button
			if (target.classList.contains('watch-btn')) {
				showMovieDetails(movieId);
				return;
			}

			// Handle the three "+" buttons FIRST (before favorite-btn check)
			// First "+" button - My List
			if (target.classList.contains('add-mylist')) {
				addToCustomList('myList', movieId, target);
				return;
			}

			// Second "+" button - Already Watched
			if (target.classList.contains('add-watched')) {
				addToCustomList('alreadyWatched', movieId, target);
				return;
			}

			// Third "+" button - Watch Later
			if (target.classList.contains('add-watchlater')) {
				addToCustomList('watchLater', movieId, target);
				return;
			}

			// Handle favorite button (heart icon) - only if not a "+" button
			if (target.classList.contains('favorite-btn') && !target.classList.contains('add-mylist') && !target.classList.contains('add-watched') && !target.classList.contains('add-watchlater')) {
				toggleFavorite(movieId, target);
				return;
			}
		});
}

// Theme functions
	function toggleTheme() {
    isDarkMode = !isDarkMode;
    setTheme(isDarkMode);
    localStorage.setItem('darkMode', isDarkMode);
}

	function setTheme(dark) {
    if (dark) {
        document.body.classList.remove('light-mode');
			// swap icon safely
			themeToggle.setAttribute('aria-label', 'Switch to light theme');
			themeToggle.innerHTML = '<i class="fas fa-sun" aria-hidden="true"></i>';
    } else {
        document.body.classList.add('light-mode');
			themeToggle.setAttribute('aria-label', 'Switch to dark theme');
			themeToggle.innerHTML = '<i class="fas fa-moon" aria-hidden="true"></i>';
    }
}

// API functions
async function fetchWithTimeout(resource, options = {}) {
	const { timeoutMs = 12000, ...rest } = options;
	const controller = new AbortController();
	const id = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetch(resource, { ...rest, signal: controller.signal });
		return response;
	} finally {
		clearTimeout(id);
	}
}

function buildUrl(path, params = {}) {
	const url = new URL(`${BASE_URL}${path}`);
	url.searchParams.set('api_key', API_KEY);
	Object.entries(params).forEach(([k, v]) => {
		if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
	});
	return url.toString();
}

async function fetchFromAPI(path, params = {}) {
	try {
		const url = buildUrl(path, params);
		const response = await fetchWithTimeout(url, { timeoutMs: 12000 });
		if (!response.ok) {
			throw new Error(`API error: ${response.status}`);
		}
		return await response.json();
	} catch (error) {
		console.error('Error fetching data:', error);
		moviesGrid.innerHTML = '<p class="error">Failed to load movies. Please try again later.</p>';
		return null;
	}
}

async function loadGenres() {
    const data = await fetchFromAPI('/genre/movie/list');
    const apiGenres = data && data.genres ? data.genres : [];
    // merge defaults with API, avoid duplicates by id
    const byId = new Map();
    [...DEFAULT_GENRES, ...apiGenres].forEach(g => {
        if (!byId.has(g.id)) byId.set(g.id, g);
    });
    genres = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));

    // Populate genre filter safely
    while (genreFilter.firstChild) genreFilter.removeChild(genreFilter.firstChild);
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'All Genres';
    genreFilter.appendChild(defaultOpt);
    const frag = document.createDocumentFragment();
    genres.forEach((genre) => {
        const opt = document.createElement('option');
        opt.value = String(genre.id);
        opt.textContent = genre.name;
        frag.appendChild(opt);
    });
    genreFilter.appendChild(frag);
}

async function loadLanguages() {
    const data = await fetchFromAPI('/configuration/languages');
    const apiLangs = Array.isArray(data) ? data : [];
    // merge defaults with API, avoid duplicates by code, filter missing english_name
    const byCode = new Map();
    [...DEFAULT_LANGUAGES, ...apiLangs].forEach(l => {
        const code = l.iso_639_1;
        const name = l.english_name || l.name;
        if (!code || !name) return;
        if (!byCode.has(code)) byCode.set(code, { iso_639_1: code, english_name: name });
    });
    languages = Array.from(byCode.values()).sort((a, b) => a.english_name.localeCompare(b.english_name));

    while (languageFilter.firstChild) languageFilter.removeChild(languageFilter.firstChild);
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'All Languages';
    languageFilter.appendChild(defaultOpt);
    const frag = document.createDocumentFragment();
    languages.forEach((lang) => {
        const opt = document.createElement('option');
        opt.value = lang.iso_639_1;
        opt.textContent = lang.english_name;
        frag.appendChild(opt);
    });
    languageFilter.appendChild(frag);
}

async function loadMovies(category, page = 1) {
	// loading state
	setGridLoading();

	let endpoint = '';
	switch(category) {
		case 'now_playing':
			endpoint = '/movie/now_playing';
			sectionTitle.textContent = 'Now Playing Movies';
			break;
		case 'popular':
			endpoint = '/movie/popular';
			sectionTitle.textContent = 'Popular Movies';
			break;
		case 'top_rated':
			endpoint = '/movie/top_rated';
			sectionTitle.textContent = 'Top Rated Movies';
			break;
		case 'upcoming':
			endpoint = '/movie/upcoming';
			sectionTitle.textContent = 'Upcoming Movies';
			break;
		default:
			endpoint = '/movie/now_playing';
	}

	const data = await fetchFromAPI(endpoint, { page });

	if (data) {
		currentPage = data.page;
		totalPages = data.total_pages;
		updatePagination();
		displayMovies(data.results);
	}
}

async function searchMovies(query, page = 1) {
	setGridLoading();
	const data = await fetchFromAPI('/search/movie', { query: query, page });
	if (data) {
		currentPage = data.page;
		totalPages = data.total_pages;
		updatePagination();
		sectionTitle.textContent = `Search Results for "${query}"`;
		displayMovies(data.results);
	}
}

async function getMovieDetails(movieId) {
	const data = await fetchFromAPI(`/movie/${movieId}`);
	return data;
}

async function getMovieTranslations(movieId) {
	const data = await fetchFromAPI(`/movie/${movieId}/translations`);
	return data;
}

async function getMovieVideos(movieId) {
	const data = await fetchFromAPI(`/movie/${movieId}/videos`);
	return data;
}

// Display functions
function displayMovies(movies) {
	if (!movies || movies.length === 0) {
		while (moviesGrid.firstChild) moviesGrid.removeChild(moviesGrid.firstChild);
		const p = document.createElement('p');
		p.className = 'no-results';
		p.textContent = 'No movies found.';
		moviesGrid.appendChild(p);
		return;
	}

	// cache minimal movie snapshots for lists (use string keys for consistency)
	const frag = document.createDocumentFragment();
	movies.forEach((movie) => {
		const movieIdStr = String(movie.id);
		movieCache[movieIdStr] = movieCache[movieIdStr] || {
			id: movie.id,
			title: movie.title,
			poster_path: movie.poster_path,
			release_date: movie.release_date,
			vote_average: movie.vote_average,
			genre_ids: movie.genre_ids || []
		};
		const movieCard = createMovieCard(movie);
		frag.appendChild(movieCard);
	});
	while (moviesGrid.firstChild) moviesGrid.removeChild(moviesGrid.firstChild);
	moviesGrid.appendChild(frag);
}

function createMovieCard(movie) {
	const card = document.createElement('div');
	card.className = 'movie-card';
	card.setAttribute('data-id', movie.id);

	const posterUrl = movie.poster_path ? `${IMG_BASE_URL}${movie.poster_path}` : PLACEHOLDER_IMG;
	const releaseYear = movie.release_date ? new Date(movie.release_date).getFullYear() : 'TBA';
	const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
	const isFavorite = !!favorites[movie.id];

	// poster
	const img = document.createElement('img');
	img.src = posterUrl;
	img.alt = movie.title;
	img.className = 'movie-poster';
	img.onerror = () => { img.src = PLACEHOLDER_IMG; };
	card.appendChild(img);

	// info container
	const info = document.createElement('div');
	info.className = 'movie-info';
	card.appendChild(info);

	const title = document.createElement('h3');
	title.className = 'movie-title';
	title.textContent = movie.title;
	info.appendChild(title);

	const meta = document.createElement('div');
	meta.className = 'movie-meta';
	info.appendChild(meta);

	const yearSpan = document.createElement('span');
	yearSpan.className = 'movie-year';
	yearSpan.textContent = String(releaseYear);
	meta.appendChild(yearSpan);

	const ratingSpan = document.createElement('span');
	ratingSpan.className = 'movie-rating';
	ratingSpan.innerHTML = '<i class="fas fa-star" aria-hidden="true"></i> ' + rating;
	meta.appendChild(ratingSpan);

	const genresWrap = document.createElement('div');
	genresWrap.className = 'movie-genres';
	info.appendChild(genresWrap);

	const names = (movie.genre_ids || []).map((id) => {
		const g = genres.find((gg) => gg.id === id);
		return g ? g.name : '';
	}).filter(Boolean).slice(0, 2);
	names.forEach((name) => {
		const tag = document.createElement('span');
		tag.className = 'genre-tag';
		tag.textContent = name;
		genresWrap.appendChild(tag);
	});

	const actions = document.createElement('div');
	actions.className = 'movie-actions';
	info.appendChild(actions);

	const watchBtn = document.createElement('button');
	watchBtn.className = 'watch-btn';
	watchBtn.setAttribute('data-id', movie.id);
	watchBtn.setAttribute('aria-label', `Watch ${movie.title}`);
	watchBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i> Watch';
	actions.appendChild(watchBtn);

	const favoriteBtn = document.createElement('button');
	favoriteBtn.className = 'favorite-btn' + (isFavorite ? ' active' : '');
	favoriteBtn.setAttribute('data-id', movie.id);
	favoriteBtn.setAttribute('aria-pressed', String(isFavorite));
	favoriteBtn.setAttribute('aria-label', `Toggle favorite for ${movie.title}`);
	favoriteBtn.innerHTML = '<i class="fas fa-heart" aria-hidden="true"></i>';
	actions.appendChild(favoriteBtn);

	// Custom list "+" buttons container
	const addWrap = document.createElement('div');
	addWrap.className = 'movie-additions';
	info.appendChild(addWrap);

	// Check if movie is already in lists (use string key for consistency with localStorage)
	const movieIdStr = String(movie.id);
	const isInMyList = !!myList[movieIdStr];
	const isInWatched = !!alreadyWatched[movieIdStr];
	const isInWatchLater = !!watchLater[movieIdStr];

	// First "+" button - My List
	const myBtn = document.createElement('button');
	myBtn.className = 'favorite-btn add-mylist' + (isInMyList ? ' active' : '');
	myBtn.setAttribute('data-id', movie.id);
	myBtn.setAttribute('aria-label', isInMyList ? `${movie.title} is in My List` : `Add ${movie.title} to My List`);
	myBtn.setAttribute('aria-pressed', String(isInMyList));
	myBtn.innerHTML = '<i class="fas fa-plus" aria-hidden="true"></i> <span class="sr-only">My List</span>';
	addWrap.appendChild(myBtn);

	// Second "+" button - Already Watched
	const watchedBtn = document.createElement('button');
	watchedBtn.className = 'favorite-btn add-watched' + (isInWatched ? ' active' : '');
	watchedBtn.setAttribute('data-id', movie.id);
	watchedBtn.setAttribute('aria-label', isInWatched ? `${movie.title} is in Already Watched` : `Add ${movie.title} to Already Watched`);
	watchedBtn.setAttribute('aria-pressed', String(isInWatched));
	watchedBtn.innerHTML = '<i class="fas fa-plus" aria-hidden="true"></i> <span class="sr-only">Already Watched</span>';
	addWrap.appendChild(watchedBtn);

	// Third "+" button - Watch Later
	const watchLaterBtn = document.createElement('button');
    watchLaterBtn.className = 'favorite-btn add-watchlater' + (isInWatchLater ? ' active' : '');
    watchLaterBtn.setAttribute('data-id', movie.id);
    watchLaterBtn.setAttribute('aria-label', isInWatchLater ? `${movie.title} is in Watch Later` : `Add ${movie.title} to Watch Later`);
    watchLaterBtn.setAttribute('aria-pressed', String(isInWatchLater));
    watchLaterBtn.innerHTML = '<i class="fas fa-plus" aria-hidden="true"></i> <span class="sr-only">Watch Later</span>';
    addWrap.appendChild(watchLaterBtn);

	// Make the card clickable (but allow buttons to work independently)
	card.style.cursor = 'pointer';
	card.addEventListener('click', (e) => {
		// Don't navigate if clicking on buttons
		if (e.target.closest('button')) {
			return;
		}
		showMovieDetailPage(movie.id);
	});

	return card;
}

async function showMovieDetails(movieId) {
	setModalLoading();
	movieModal.style.display = 'block';

	const [movie, translations] = await Promise.all([
		getMovieDetails(movieId),
		getMovieTranslations(movieId)
	]);

	if (!movie) {
		while (modalBody.firstChild) modalBody.removeChild(modalBody.firstChild);
		const p = document.createElement('p');
		p.textContent = 'Failed to load movie details.';
		modalBody.appendChild(p);
		return;
	}

	const posterUrl = movie.poster_path ? `${IMG_BASE_URL}${movie.poster_path}` : PLACEHOLDER_IMG;
	const releaseYear = movie.release_date ? new Date(movie.release_date).getFullYear() : 'TBA';
	const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
	const runtime = movie.runtime ? `${movie.runtime} min` : 'N/A';

	const movieGenres = movie.genres ? movie.genres.map(g => g.name) : [];
	const availableLanguages = translations && translations.translations ? translations.translations.map(t => ({
		code: t.iso_639_1,
		name: t.english_name,
		nativeName: (t.data && t.data.name) || t.english_name
	})) : [];

	// Build modal content safely
	while (modalBody.firstChild) modalBody.removeChild(modalBody.firstChild);
	const wrap = document.createElement('div');
	wrap.className = 'movie-detail';
	modalBody.appendChild(wrap);

	const img = document.createElement('img');
	img.src = posterUrl;
	img.alt = movie.title;
	img.className = 'detail-poster';
	wrap.appendChild(img);

	const info = document.createElement('div');
	info.className = 'detail-info';
	wrap.appendChild(info);

	const h2 = document.createElement('h2');
	h2.textContent = movie.title;
	info.appendChild(h2);   

	const meta = document.createElement('div');
	meta.className = 'detail-meta';
	info.appendChild(meta);

	const year = document.createElement('span');
	year.className = 'detail-year';
	year.textContent = String(releaseYear);
	meta.appendChild(year);

	const rat = document.createElement('span');
	rat.className = 'detail-rating';
	rat.innerHTML = '<i class="fas fa-star" aria-hidden="true"></i> ' + rating;
	meta.appendChild(rat);

	const run = document.createElement('span');
	run.className = 'detail-runtime';
	run.textContent = runtime;
	meta.appendChild(run);

	const genreWrap = document.createElement('div');
	genreWrap.className = 'detail-genres';
	info.appendChild(genreWrap);
	movieGenres.forEach((g) => {
		const tag = document.createElement('span');
		tag.className = 'genre-tag';
		tag.textContent = g;
		genreWrap.appendChild(tag);
	});

	const overview = document.createElement('p');
	overview.className = 'detail-overview';
	overview.textContent = movie.overview || 'No overview available.';
	info.appendChild(overview);

	const langSel = document.createElement('div');
	langSel.className = 'language-selection';
	info.appendChild(langSel);

	const audioOpt = document.createElement('div');
	audioOpt.className = 'language-option';
	langSel.appendChild(audioOpt);
	const audioLabel = document.createElement('label');
	audioLabel.htmlFor = 'audio-language';
	audioLabel.textContent = 'Audio Language';
	audioOpt.appendChild(audioLabel);
	const audioSelect = document.createElement('select');
	audioSelect.className = 'language-select';
	audioSelect.id = 'audio-language';
	const optEn = document.createElement('option'); optEn.value = 'en'; optEn.textContent = 'English'; audioSelect.appendChild(optEn);
	availableLanguages.filter(l => l.code !== 'en').forEach((l) => { const o = document.createElement('option'); o.value = l.code; o.textContent = l.name; audioSelect.appendChild(o); });
	audioOpt.appendChild(audioSelect);

	const subOpt = document.createElement('div');
	subOpt.className = 'language-option';
	langSel.appendChild(subOpt);
	const subLabel = document.createElement('label');
	subLabel.htmlFor = 'subtitle-language';
	subLabel.textContent = 'Subtitle Language';
	subOpt.appendChild(subLabel);
	const subSelect = document.createElement('select');
	subSelect.className = 'language-select';
	subSelect.id = 'subtitle-language';
	const subEn = document.createElement('option'); subEn.value = 'en'; subEn.textContent = 'English'; subSelect.appendChild(subEn);
	const subNone = document.createElement('option'); subNone.value = 'none'; subNone.textContent = 'None'; subSelect.appendChild(subNone);
	availableLanguages.filter(l => l.code !== 'en').forEach((l) => { const o = document.createElement('option'); o.value = l.code; o.textContent = l.name; subSelect.appendChild(o); });
	subOpt.appendChild(subSelect);

	const playBtn = document.createElement('button');
	playBtn.className = 'play-btn';
	playBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i> Play Movie';
	playBtn.addEventListener('click', () => {
		const audioLang = document.getElementById('audio-language').value;
		const subtitleLang = document.getElementById('subtitle-language').value;
		alert(`Playing "${movie.title}" with audio: ${audioLang}, subtitles: ${subtitleLang}`);
	});
	info.appendChild(playBtn);
}

// Show movie detail page with description and trailer
async function showMovieDetailPage(movieId) {
	if (!movieDetailPage || !movieDetailContent) return;

	// Show loading state
	movieDetailContent.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
	
	// Hide main content and show detail page
	if (mainContent) mainContent.style.display = 'none';
	movieDetailPage.style.display = 'block';
	window.scrollTo(0, 0);

	// Fetch movie details and videos
	const [movie, videos] = await Promise.all([
		getMovieDetails(movieId),
		getMovieVideos(movieId)
	]);

	if (!movie) {
		movieDetailContent.innerHTML = '<p class="error">Failed to load movie details. Please try again later.</p>';
		return;
	}

	// Find trailer video (prefer YouTube official trailer or first trailer)
	let trailerKey = null;
	if (videos && videos.results && videos.results.length > 0) {
		// Look for official trailer first
		const officialTrailer = videos.results.find(v => 
			v.type === 'Trailer' && v.official === true && v.site === 'YouTube'
		);
		
		// If no official trailer, get first trailer
		const trailer = officialTrailer || videos.results.find(v => 
			v.type === 'Trailer' && v.site === 'YouTube'
		);
		
		if (trailer) {
			trailerKey = trailer.key;
		}
	}

	// Build detail page content
	const posterUrl = movie.poster_path ? `${IMG_BASE_URL}${movie.poster_path}` : PLACEHOLDER_IMG;
	const releaseYear = movie.release_date ? new Date(movie.release_date).getFullYear() : 'TBA';
	const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
	const runtime = movie.runtime ? `${movie.runtime} min` : 'N/A';
	const movieGenres = movie.genres ? movie.genres.map(g => g.name) : [];
	const description = movie.overview || 'No description available.';

	let contentHTML = `
		<div class="detail-page-wrapper">
			<div class="detail-page-header">
				<img src="${posterUrl}" alt="${movie.title}" class="detail-page-poster" onerror="this.src='${PLACEHOLDER_IMG}'">
				<div class="detail-page-info">
					<h1 class="detail-page-title">${movie.title}</h1>
					<div class="detail-page-meta">
						<span class="detail-page-year">${releaseYear}</span>
						<span class="detail-page-rating"><i class="fas fa-star" aria-hidden="true"></i> ${rating}</span>
						<span class="detail-page-runtime">${runtime}</span>
					</div>
					<div class="detail-page-genres">
						${movieGenres.map(g => `<span class="genre-tag">${g}</span>`).join('')}
					</div>
				</div>
			</div>
			<div class="detail-page-description">
				<h2>Description</h2>
				<p>${description}</p>
			</div>
	`;

	// Add trailer section if available
	if (trailerKey) {
		contentHTML += `
			<div class="detail-page-trailer">
				<h2>Trailer</h2>
				<div class="trailer-container">
					<iframe 
						width="100%" 
						height="500" 
						src="https://www.youtube.com/embed/${trailerKey}" 
						title="${movie.title} Trailer"
						frameborder="0" 
						allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
						allowfullscreen>
					</iframe>
				</div>
			</div>
		`;
	} else {
		contentHTML += `
			<div class="detail-page-trailer">
				<h2>Trailer</h2>
				<p class="no-trailer">Trailer not available for this movie.</p>
			</div>
		`;
	}

	contentHTML += '</div>';
	movieDetailContent.innerHTML = contentHTML;
}

// Show home page (hide detail page)
function showHomePage() {
	if (movieDetailPage) movieDetailPage.style.display = 'none';
	if (mainContent) mainContent.style.display = 'block';
	window.scrollTo(0, 0);
}

// Favorites functionality
function toggleFavorite(movieId, button) {
	if (favorites[movieId]) {
		delete favorites[movieId];
		button.classList.remove('active');
		button.setAttribute('aria-pressed', 'false');
	} else {
		favorites[movieId] = true;
		button.classList.add('active');
		button.setAttribute('aria-pressed', 'true');
		// store snapshot for favorites as well
		if (movieCache[movieId]) {
			// noop, already cached
		}
	}
	localStorage.setItem('favorites', JSON.stringify(favorites));
}

function addToCustomList(listKey, movieId, button) {
    // Convert movieId to string for consistency
    movieId = String(movieId);
    
    const listsMap = { myList, alreadyWatched, watchLater };
	const storeKey = listKey;
	const map = listsMap[listKey];
	
	// Get movie title from cache or button's aria-label
	let movieTitle = movieCache[movieId]?.title;
	if (!movieTitle) {
		// Try to extract from button's aria-label
		const ariaLabel = button.getAttribute('aria-label') || '';
		const match = ariaLabel.match(/(?:Add|is in)\s+(.+?)\s+(?:to|in)/);
		if (match) movieTitle = match[1];
	}
	if (!movieTitle) movieTitle = 'this movie';
	
	// Toggle: if already in list, remove it; otherwise add it
	if (map[movieId]) {
		delete map[movieId];
		button.classList.remove('active');
		button.setAttribute('aria-pressed', 'false');
		// Update aria-label
		const listName = listKey === 'myList' ? 'My List' : listKey === 'alreadyWatched' ? 'Already Watched' : 'Watch Later';
		button.setAttribute('aria-label', `Add ${movieTitle} to ${listName}`);
	} else {
		map[movieId] = true;
		button.classList.add('active');
		button.setAttribute('aria-pressed', 'true');
		// Update aria-label
		const listName = listKey === 'myList' ? 'My List' : listKey === 'alreadyWatched' ? 'Already Watched' : 'Watch Later';
		button.setAttribute('aria-label', `${movieTitle} is in ${listName}`);
	}
	
	// Persist to localStorage
	if (storeKey === 'myList') localStorage.setItem('myList', JSON.stringify(myList));
	if (storeKey === 'alreadyWatched') localStorage.setItem('alreadyWatched', JSON.stringify(alreadyWatched));
    if (storeKey === 'watchLater') localStorage.setItem('watchLater', JSON.stringify(watchLater));
	
	// Ensure snapshot exists for offline render - try to get from current movie data first
	if (!movieCache[movieId]) {
		// Try to find the movie card element to get movie data
		const movieCard = button.closest('.movie-card');
		if (movieCard) {
			const movieData = {
				id: parseInt(movieId),
				title: movieTitle !== 'this movie' ? movieTitle : movieCard.querySelector('.movie-title')?.textContent || 'Unknown',
				poster_path: movieCard.querySelector('.movie-poster')?.src?.replace(IMG_BASE_URL, '').replace(PLACEHOLDER_IMG, '') || null,
				release_date: movieCard.querySelector('.movie-year')?.textContent || null,
				vote_average: parseFloat(movieCard.querySelector('.movie-rating')?.textContent?.replace(/[^\d.]/g, '') || '0'),
				genre_ids: []
			};
			// movieId is already a string at this point
			movieCache[movieId] = movieData;
		} else {
			// Fallback: fetch from API
			getMovieDetails(movieId).then((m) => {
				if (!m) return;
				const movieIdStr = String(m.id);
				movieCache[movieIdStr] = {
					id: m.id,
					title: m.title,
					poster_path: m.poster_path,
					release_date: m.release_date,
					vote_average: m.vote_average,
					genre_ids: (m.genres || []).map(g => g.id)
				};
			});
		}
	}
}

function showFavorites() {
	setActiveCategory('favorites');
	sectionTitle.textContent = 'Your Favorite Movies';
	prevPageBtn.style.display = 'none';
	nextPageBtn.style.display = 'none';
	pageInfo.textContent = '';
	renderListFromMap(favorites);
}

function showCustomList(key) {
	setActiveCategory(key);
	if (key === 'myList') sectionTitle.textContent = 'My List';
	if (key === 'alreadyWatched') sectionTitle.textContent = 'Already Watched';
    if (key === 'watchLater') sectionTitle.textContent = 'Watch Later';
	prevPageBtn.style.display = 'none';
	nextPageBtn.style.display = 'none';
	pageInfo.textContent = '';
    const map = key === 'myList' ? myList : key === 'alreadyWatched' ? alreadyWatched : watchLater;
	renderListFromMap(map);
}

function renderListFromMap(map) {
	const ids = Object.keys(map);
	if (ids.length === 0) {
		while (moviesGrid.firstChild) moviesGrid.removeChild(moviesGrid.firstChild);
		const p = document.createElement('p'); p.className = 'no-results'; p.textContent = 'Nothing here yet.'; moviesGrid.appendChild(p);
		return;
	}
	const items = ids.map((id) => movieCache[id]).filter(Boolean);
	if (items.length === 0) {
		// Fallback: fetch details for each id briefly (best effort)
		Promise.all(ids.slice(0, 20).map((id) => getMovieDetails(id))).then((arr) => {
			arr.filter(Boolean).forEach((m) => {
				const movieIdStr = String(m.id);
				movieCache[movieIdStr] = movieCache[movieIdStr] || {
					id: m.id,
					title: m.title,
					poster_path: m.poster_path,
					release_date: m.release_date,
					vote_average: m.vote_average,
					genre_ids: (m.genres || []).map(g => g.id)
				};
			});
			displayMovies(ids.map((id) => movieCache[id]).filter(Boolean));
		});
		return;
	}
	displayMovies(items);
}

// Utility functions
	function setActiveCategory(category) {
    navLinks.forEach(link => {
        if (link.getAttribute('data-category') === category) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
	
    currentCategory = category;
    currentPage = 1;
		
    // Show pagination controls for non-favorites categories
    if (category !== 'favorites') {
        prevPageBtn.style.display = 'inline-block';
        nextPageBtn.style.display = 'inline-block';
    }
}

	function updatePagination() {
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
    prevPageBtn.disabled = currentPage === 1;
    nextPageBtn.disabled = currentPage === totalPages;
}

	function performSearch() {
    const query = searchInput.value.trim();
    if (query) {
        searchMovies(query, 1);
        setActiveCategory('search');
    }
}

	function applyFilters() {
    const genre = genreFilter.value;
    const year = yearFilter.value;
    const language = languageFilter.value;
		// Apply filters to current category via discover endpoint
		const params = { with_genres: genre || undefined, primary_release_year: year || undefined, with_original_language: language || undefined, page: 1 };
		sectionTitle.textContent = 'Filtered Results';
		setActiveCategory('filtered');
		setGridLoading();
		fetchFromAPI('/discover/movie', params).then((data) => {
			if (data) {
				currentPage = data.page;
				totalPages = data.total_pages;
				updatePagination();
				displayMovies(data.results);
			}
		});
}

// Populate year filter with recent years
	function populateYearFilter() {
    const currentYear = new Date().getFullYear();
		for (let year = currentYear; year >= currentYear - 10; year--) {
			const opt = document.createElement('option');
			opt.value = String(year);
			opt.textContent = String(year);
			yearFilter.appendChild(opt);
		}
}

// Initialize year filter
populateYearFilter();

// helpers for loading states
function setGridLoading() {
	while (moviesGrid.firstChild) moviesGrid.removeChild(moviesGrid.firstChild);
	const l = document.createElement('div'); l.className = 'loading';
	const s = document.createElement('div'); s.className = 'spinner'; l.appendChild(s);
	moviesGrid.appendChild(l);
}

function setModalLoading() {
	while (modalBody.firstChild) modalBody.removeChild(modalBody.firstChild);
	const l = document.createElement('div'); l.className = 'loading';
	const s = document.createElement('div'); s.className = 'spinner'; l.appendChild(s);
	modalBody.appendChild(l);
}
