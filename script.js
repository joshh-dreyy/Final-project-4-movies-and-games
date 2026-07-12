// W35 Project 04 — API Showcase Portfolio (capstone)
// Pick 2+ APIs and replace the sample data + stub TODOs with real integrations.
// 8 TODOs total — see README.md for the full picture.

// ===================================
// API Configuration (PRE-BUILT)
// ===================================

const API_CONFIGS = {
    'cheapshark': {
        primary: {
            name: 'CheapShark - Steam Deals',
            apiKey: '',
            baseUrl: 'https://www.cheapshark.com/api/1.0/deals?storeID=1&upperPrice=15'
        },
        secondary: {
            name: 'CheapShark - All Stores',
            apiKey: '',
            baseUrl: 'https://www.cheapshark.com/api/1.0/deals?upperPrice=15'
        }
    },
    'omdb': {
        primary: {
            name: 'OMDB - Movies',
            apiKey: 'd8b0bfcb',
            baseUrl: 'http://www.omdbapi.com/'
        },
        secondary: {
            name: 'OMDB - TV Series',
            apiKey: 'd8b0bfcb',
            baseUrl: 'http://www.omdbapi.com/'
        }
    }
};

// ===================================
// State Management (PRE-BUILT)
// ===================================

const state = {
    currentCombo: 'cheapshark',
    theme: 'light',
    view: 'grid',

    // Primary API state
    primaryData: [],
    primaryPage: 1,
    primaryTotalPages: 1,
    primaryFiltered: [],

    // Secondary API state
    secondaryData: [],
    secondaryPage: 1,
    secondaryTotalPages: 1,
    secondaryFiltered: [],

    // Search & Filter state
    searchQuery: '',
    filterCategory: 'all',
    sortBy: 'date-desc',

    // User data
    favorites: [],

    // Statistics
    stats: {
        itemsViewed: 0,
        searches: 0,
        cacheHits: 0,
        totalFavorites: 0
    }
};

// ===================================
// Cache Management (PRE-BUILT)
// ===================================

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

class CacheManager {
    // TODO 5: read localStorage[key], return parsed data if younger than
    // CACHE_DURATION, else clean up + return null.
    // Verify: re-fetching within 5 min increments stats.cacheHits.
    static get(key) {
        const cached = localStorage.getItem(key);
        if (!cached) return null;

        const { data, timestamp } = JSON.parse(cached);
        const now = Date.now();

        if (now - timestamp < CACHE_DURATION) {
            return data;
        }

        localStorage.removeItem(key);
        return null;
    }

    // TODO 5: write { data, timestamp } JSON to localStorage[key].
    static set(key, data) {
        const cacheEntry = {
            data: data,
            timestamp: Date.now()
        };
        localStorage.setItem(key, JSON.stringify(cacheEntry));
    }

    static clear(key) {
        localStorage.removeItem(key);
    }

    static clearAll() {
        Object.keys(localStorage)
            .filter(key => key.startsWith('cache_'))
            .forEach(key => localStorage.removeItem(key));
    }
}

// ===================================
// API Fetch Functions (PARTIAL - NEEDS TODO)
// ===================================

// TODO 2: fetchPrimaryAPI — build the URL from API_CONFIGS[state.currentCombo].primary,
// include the page param, hit the cache first, then the network. Update
// state.primaryData / primaryPage / primaryTotalPages and call displayPrimaryData.
// Verify: paging shows different items in DevTools Network; second fetch of the
// same page logs a cache hit.
async function fetchPrimaryAPI(page = 1) {
    const panelId = 'primary';
    showLoading(panelId);
    hideError(panelId);
    showSkeletonLoaders(panelId);

    try {
        const config = API_CONFIGS[state.currentCombo].primary;
        const cacheKey = `cache_primary_${state.currentCombo}_${page}`;

        // Check cache first
        const cachedData = CacheManager.get(cacheKey);
        if (cachedData) {
            state.primaryData = cachedData;
            state.primaryPage = page;
            state.primaryTotalPages = 1;
            state.stats.cacheHits++;
            displayPrimaryData();
            hideLoading(panelId);
            updateStats();
            return;
        }

        // Fetch from API
        let url;
        let data;

        if (state.currentCombo === 'cheapshark') {
            url = config.baseUrl;
            const response = await fetch(url);
            if (!response.ok) throw new Error(`API Error: ${response.status}`);
            data = await response.json();

            // Transform CheapShark data
            data = data.map(deal => ({
                id: deal.dealID,
                title: deal.title,
                description: `Sale: $${deal.salePrice} (was $${deal.normalPrice}) - ${deal.savings}% off`,
                image: deal.thumb || `https://via.placeholder.com/300x180?text=${encodeURIComponent(deal.title)}`,
                category: 'Game Deal',
                date: deal.releaseDate ? new Date(deal.releaseDate * 1000).toISOString().split('T')[0] : 'Unknown',
                author: 'Steam',
                url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
                salePrice: deal.salePrice,
                normalPrice: deal.normalPrice,
                savings: deal.savings,
                metacriticScore: deal.metacriticScore,
                steamRatingPercent: deal.steamRatingPercent
            }));
        } else if (state.currentCombo === 'omdb') {
            // Search for popular movies
            url = `${config.baseUrl}?apikey=${config.apiKey}&s=marvel&type=movie`;
            const response = await fetch(url);
            if (!response.ok) throw new Error(`API Error: ${response.status}`);
            const responseData = await response.json();

            if (responseData.Response === 'False') {
                throw new Error(responseData.Error || 'OMDB API Error');
            }

            // Transform OMDB data
            data = responseData.Search.map(movie => ({
                id: movie.imdbID,
                title: movie.Title,
                description: 'Click to view details',
                image: movie.Poster !== 'N/A' ? movie.Poster : `https://via.placeholder.com/300x180?text=${encodeURIComponent(movie.Title)}`,
                category: movie.Type || 'Movie',
                date: movie.Year || 'Unknown',
                author: 'Unknown',
                url: `https://www.imdb.com/title/${movie.imdbID}`,
                year: movie.Year
            }));
        }

        state.primaryData = data;
        state.primaryPage = page;
        state.primaryTotalPages = 1;

        // Cache the data
        CacheManager.set(cacheKey, data);

        displayPrimaryData();
        hideLoading(panelId);
    } catch (error) {
        console.error('Primary API Error:', error);
        showError(panelId, error.message);
        hideLoading(panelId);
    }
}

// TODO 2 (cont.): fetchSecondaryAPI — same shape as fetchPrimaryAPI, but pulls
// from .secondary in the active config. Reuse the cache via a different key
// prefix (e.g. `cache_secondary_${page}`).
async function fetchSecondaryAPI(page = 1) {
    const panelId = 'secondary';
    showLoading(panelId);
    hideError(panelId);
    showSkeletonLoaders(panelId);

    try {
        const config = API_CONFIGS[state.currentCombo].secondary;
        const cacheKey = `cache_secondary_${state.currentCombo}_${page}`;

        // Check cache first
        const cachedData = CacheManager.get(cacheKey);
        if (cachedData) {
            state.secondaryData = cachedData;
            state.secondaryPage = page;
            state.secondaryTotalPages = 1;
            state.stats.cacheHits++;
            displaySecondaryData();
            hideLoading(panelId);
            updateStats();
            return;
        }

        // Fetch from API
        let url;
        let data;

        if (state.currentCombo === 'cheapshark') {
            url = config.baseUrl;
            const response = await fetch(url);
            if (!response.ok) throw new Error(`API Error: ${response.status}`);
            data = await response.json();

            // Transform CheapShark data
            data = data.map(deal => ({
                id: deal.dealID,
                title: deal.title,
                description: `Sale: $${deal.salePrice} (was $${deal.normalPrice}) - ${deal.savings}% off`,
                image: deal.thumb || `https://via.placeholder.com/300x180?text=${encodeURIComponent(deal.title)}`,
                category: 'Game Deal',
                date: deal.releaseDate ? new Date(deal.releaseDate * 1000).toISOString().split('T')[0] : 'Unknown',
                author: 'Steam',
                url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
                salePrice: deal.salePrice,
                normalPrice: deal.normalPrice,
                savings: deal.savings,
                metacriticScore: deal.metacriticScore,
                steamRatingPercent: deal.steamRatingPercent
            }));
        } else if (state.currentCombo === 'omdb') {
            // Search for TV series
            url = `${config.baseUrl}?apikey=${config.apiKey}&s=star&type=series`;
            const response = await fetch(url);
            if (!response.ok) throw new Error(`API Error: ${response.status}`);
            const responseData = await response.json();

            if (responseData.Response === 'False') {
                throw new Error(responseData.Error || 'OMDB API Error');
            }

            // Transform OMDB data
            data = responseData.Search.map(series => ({
                id: series.imdbID,
                title: series.Title,
                description: 'Click to view details',
                image: series.Poster !== 'N/A' ? series.Poster : `https://via.placeholder.com/300x180?text=${encodeURIComponent(series.Title)}`,
                category: series.Type || 'Series',
                date: series.Year || 'Unknown',
                author: 'Unknown',
                url: `https://www.imdb.com/title/${series.imdbID}`,
                year: series.Year
            }));
        }

        state.secondaryData = data;
        state.secondaryPage = page;
        state.secondaryTotalPages = 1;

        // Cache the data
        CacheManager.set(cacheKey, data);

        displaySecondaryData();
        hideLoading(panelId);
    } catch (error) {
        console.error('Secondary API Error:', error);
        showError(panelId, error.message);
        hideLoading(panelId);
    }
}

// ===================================
// Display Functions (PRE-BUILT)
// ===================================

function displayPrimaryData() {
    const grid = document.getElementById('primaryGrid');
    const countEl = document.getElementById('primaryCount');

    // Apply filters and search
    const filteredData = applyFiltersAndSearch(state.primaryData);
    state.primaryFiltered = filteredData;

    // Update count
    countEl.textContent = `${filteredData.length} items`;

    // Clear grid
    grid.innerHTML = '';

    // Display items
    if (filteredData.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = 'No items found';
        grid.appendChild(emptyMsg);
        return;
    }

    filteredData.forEach(item => {
        const card = createDataCard(item, 'primary');
        grid.appendChild(card);
    });

    updatePagination('primary');
}

function showSkeletonLoaders(panelId) {
    const grid = document.getElementById(`${panelId}Grid`);
    grid.innerHTML = '';

    for (let i = 0; i < 6; i++) {
        const skeletonCard = document.createElement('div');
        skeletonCard.className = 'skeleton-card';
        skeletonCard.innerHTML = `
            <div class="skeleton skeleton-image"></div>
            <div class="skeleton skeleton-title"></div>
            <div class="skeleton skeleton-text"></div>
            <div class="skeleton skeleton-text"></div>
            <div class="skeleton skeleton-text-short"></div>
        `;
        grid.appendChild(skeletonCard);
    }
}

function displaySecondaryData() {
    const grid = document.getElementById('secondaryGrid');
    const countEl = document.getElementById('secondaryCount');

    // Apply filters and search
    const filteredData = applyFiltersAndSearch(state.secondaryData);
    state.secondaryFiltered = filteredData;

    // Update count
    countEl.textContent = `${filteredData.length} items`;

    // Clear grid
    grid.innerHTML = '';

    // Display items
    if (filteredData.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = 'No items found';
        grid.appendChild(emptyMsg);
        return;
    }

    filteredData.forEach(item => {
        const card = createDataCard(item, 'secondary');
        grid.appendChild(card);
    });

    updatePagination('secondary');
}

function createDataCard(item, source) {
    const card = document.createElement('div');
    card.className = 'data-card';
    card.dataset.id = item.id;

    const isFavorite = state.favorites.some(fav => fav.id === item.id && fav.source === source);

    // Favorite button
    const favoriteBtn = document.createElement('button');
    favoriteBtn.className = `favorite-btn ${isFavorite ? 'active' : ''}`;
    favoriteBtn.textContent = isFavorite ? '⭐' : '☆';
    favoriteBtn.onclick = (e) => toggleFavorite(e, item.id, source);

    // Image
    const img = document.createElement('img');
    img.src = item.image || 'https://via.placeholder.com/300x180?text=No+Image';
    img.alt = item.title || 'Item image';
    img.className = 'card-image';
    img.onerror = function() { this.src = 'https://via.placeholder.com/300x180?text=No+Image'; };

    // Title
    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.title;

    // Description
    const description = document.createElement('p');
    description.className = 'card-description';
    description.textContent = item.description || 'No description available';

    // Meta
    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const dateSpan = document.createElement('span');
    dateSpan.textContent = item.date || 'Recent';
    const categorySpan = document.createElement('span');
    categorySpan.textContent = item.category || 'General';
    meta.appendChild(dateSpan);
    meta.appendChild(categorySpan);

    // Assemble card
    card.appendChild(favoriteBtn);
    card.appendChild(img);
    card.appendChild(title);
    card.appendChild(description);
    card.appendChild(meta);

    // Click handler for detail view
    card.addEventListener('click', (e) => {
        if (!e.target.classList.contains('favorite-btn')) {
            showDetailModal(item);
            state.stats.itemsViewed++;
            updateStats();
        }
    });

    return card;
}

// ===================================
// Filter and Search Functions (NEEDS TODO)
// ===================================

function applyFiltersAndSearch(data) {
    let filtered = [...data];

    // Search functionality
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(item =>
            item.title.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query)
        );
    }

    // Category filtering
    if (state.filterCategory !== 'all') {
        filtered = filtered.filter(item =>
            item.category.toLowerCase().includes(state.filterCategory.toLowerCase())
        );
    }

    // Sorting
    switch (state.sortBy) {
        case 'date-desc':
            filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
            break;
        case 'date-asc':
            filtered.sort((a, b) => new Date(a.date) - new Date(b.date));
            break;
        case 'name-asc':
            filtered.sort((a, b) => a.title.localeCompare(b.title));
            break;
        case 'name-desc':
            filtered.sort((a, b) => b.title.localeCompare(a.title));
            break;
        case 'price-asc':
            filtered.sort((a, b) => (parseFloat(a.salePrice) || 0) - (parseFloat(b.salePrice) || 0));
            break;
        case 'price-desc':
            filtered.sort((a, b) => (parseFloat(b.salePrice) || 0) - (parseFloat(a.salePrice) || 0));
            break;
        case 'savings-desc':
            filtered.sort((a, b) => (parseFloat(b.savings) || 0) - (parseFloat(a.savings) || 0));
            break;
        case 'relevance':
            // Sort by title alphabetically as fallback
            filtered.sort((a, b) => a.title.localeCompare(b.title));
            break;
    }

    return filtered;
}

function handleSearch() {
    const searchInput = document.getElementById('searchInput');
    state.searchQuery = searchInput.value.trim();
    state.stats.searches++;

    // Re-display both panels with new search
    displayPrimaryData();
    displaySecondaryData();
    updateStats();
}

function handleFilterChange() {
    const categorySelect = document.getElementById('filterCategory');
    const sortSelect = document.getElementById('sortBy');

    state.filterCategory = categorySelect.value;
    state.sortBy = sortSelect.value;

    // Re-display both panels with new filters
    displayPrimaryData();
    displaySecondaryData();
}

// ===================================
// Pagination Functions (NEEDS TODO)
// ===================================

function updatePagination(panelId) {
    const paginationEl = document.getElementById(`${panelId}Pagination`);
    const prevBtn = document.getElementById(`${panelId}PrevBtn`);
    const nextBtn = document.getElementById(`${panelId}NextBtn`);
    const pageInfo = document.getElementById(`${panelId}PageInfo`);

    const currentPage = state[`${panelId}Page`];
    const totalPages = state[`${panelId}TotalPages`];

    // Show/hide pagination
    if (totalPages <= 1) {
        paginationEl.classList.add('hidden');
        return;
    }

    paginationEl.classList.remove('hidden');

    // Update page info
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;

    // Update button states
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPages;
}

function changePage(panelId, direction) {
    const currentPage = state[`${panelId}Page`];
    const totalPages = state[`${panelId}TotalPages`];
    const newPage = currentPage + direction;

    if (newPage < 1 || newPage > totalPages) return;

    state[`${panelId}Page`] = newPage;

    if (panelId === 'primary') {
        fetchPrimaryAPI(newPage);
    } else {
        fetchSecondaryAPI(newPage);
    }
}

// ===================================
// Favorites System (NEEDS TODO)
// ===================================

function toggleFavorite(event, itemId, source) {
    event.stopPropagation();

    const dataSource = source === 'primary' ? state.primaryData : state.secondaryData;
    const item = dataSource.find(i => i.id === itemId);

    if (!item) return;

    const existingIndex = state.favorites.findIndex(fav => fav.id === itemId && fav.source === source);

    if (existingIndex > -1) {
        state.favorites.splice(existingIndex, 1);
    } else {
        state.favorites.push({ ...item, source });
    }

    saveFavorites();
    displayFavorites();
    displayPrimaryData();
    displaySecondaryData();
}

function displayFavorites() {
    const favoritesList = document.getElementById('favoritesList');

    if (state.favorites.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = 'No favorites yet. Click the ⭐ on items to save them!';
        favoritesList.innerHTML = '';
        favoritesList.appendChild(emptyMsg);
        return;
    }

    favoritesList.innerHTML = '';
    state.favorites.forEach(item => {
        const favItem = document.createElement('div');
        favItem.className = 'favorite-item';
        favItem.onclick = () => showDetailModal(item);

        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = item.title;
        const br = document.createElement('br');
        const meta = document.createElement('small');
        meta.textContent = `${item.source} - ${item.category || 'General'}`;

        info.appendChild(title);
        info.appendChild(br);
        info.appendChild(meta);

        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn-icon';
        removeBtn.textContent = '✕';
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            removeFavorite(item.id, item.source);
        };

        favItem.appendChild(info);
        favItem.appendChild(removeBtn);
        favoritesList.appendChild(favItem);
    });

    state.stats.totalFavorites = state.favorites.length;
    updateStats();
}

function removeFavorite(itemId, source) {
    const index = state.favorites.findIndex(fav => fav.id === itemId && fav.source === source);
    if (index > -1) {
        state.favorites.splice(index, 1);
        saveFavorites();
        displayFavorites();
        displayPrimaryData();
        displaySecondaryData();
    }
}

function saveFavorites() {
    localStorage.setItem('favorites', JSON.stringify(state.favorites));
}

function loadFavorites() {
    const saved = localStorage.getItem('favorites');
    if (saved) {
        state.favorites = JSON.parse(saved);
        displayFavorites();
    }
}

function clearFavorites() {
    if (confirm('Clear all favorites?')) {
        state.favorites = [];
        saveFavorites();
        displayFavorites();
        displayPrimaryData();
        displaySecondaryData();
    }
}

// ===================================
// Modal Functions (PRE-BUILT)
// ===================================

function showDetailModal(item) {
    const modal = document.getElementById('detailModal');
    const detailContent = document.getElementById('detailContent');

    // Clear content
    detailContent.innerHTML = '';

    // Title
    const title = document.createElement('h2');
    title.textContent = item.title;
    detailContent.appendChild(title);

    // Image
    if (item.image) {
        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.title;
        img.style.cssText = 'width: 100%; max-height: 400px; object-fit: cover; border-radius: 12px; margin: 1rem 0;';
        detailContent.appendChild(img);
    }

    // Category
    const categoryP = document.createElement('p');
    const categoryStrong = document.createElement('strong');
    categoryStrong.textContent = 'Category: ';
    categoryP.appendChild(categoryStrong);
    categoryP.appendChild(document.createTextNode(item.category || 'General'));
    detailContent.appendChild(categoryP);

    // Date
    const dateP = document.createElement('p');
    const dateStrong = document.createElement('strong');
    dateStrong.textContent = 'Date: ';
    dateP.appendChild(dateStrong);
    dateP.appendChild(document.createTextNode(item.date || 'Recent'));
    detailContent.appendChild(dateP);

    // Description
    const descP = document.createElement('p');
    descP.textContent = item.description || 'No description available';
    detailContent.appendChild(descP);

    // Author (if exists)
    if (item.author) {
        const authorP = document.createElement('p');
        const authorStrong = document.createElement('strong');
        authorStrong.textContent = 'Author: ';
        authorP.appendChild(authorStrong);
        authorP.appendChild(document.createTextNode(item.author));
        detailContent.appendChild(authorP);
    }

    // URL (if exists)
    if (item.url && item.url !== '#') {
        const linkP = document.createElement('p');
        const link = document.createElement('a');
        link.href = item.url;
        link.target = '_blank';
        link.className = 'btn-primary';
        link.textContent = 'View Source →';
        linkP.appendChild(link);
        detailContent.appendChild(linkP);
    }

    modal.classList.remove('hidden');
}

function closeDetailModal() {
    document.getElementById('detailModal').classList.add('hidden');
}

// ===================================
// UI Helper Functions (PRE-BUILT)
// ===================================

function showLoading(panelId) {
    document.getElementById(`${panelId}Loading`).classList.remove('hidden');
    document.getElementById(`${panelId}Grid`).style.opacity = '0.3';
}

function hideLoading(panelId) {
    document.getElementById(`${panelId}Loading`).classList.add('hidden');
    document.getElementById(`${panelId}Grid`).style.opacity = '1';
}

function showError(panelId, message) {
    const errorEl = document.getElementById(`${panelId}Error`);
    errorEl.querySelector('.error-message').textContent = message;
    errorEl.classList.remove('hidden');
}

function hideError(panelId) {
    document.getElementById(`${panelId}Error`).classList.add('hidden');
}

function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('themeToggle').textContent = state.theme === 'light' ? '🌙' : '☀️';
    localStorage.setItem('theme', state.theme);
}

function updateStats() {
    document.getElementById('totalItemsViewed').textContent = state.stats.itemsViewed;
    document.getElementById('totalSearches').textContent = state.stats.searches;
    document.getElementById('totalFavorites').textContent = state.stats.totalFavorites;
    document.getElementById('cacheHits').textContent = state.stats.cacheHits;
}

// ===================================
// Sample Data Generator (FOR TESTING)
// Remove this after implementing real API calls
// ===================================

function generateSampleData(source, count) {
    const titles = [
        'Breaking News: Technology Advances',
        'Weather Update: Sunny Skies Ahead',
        'Latest Trends in Web Development',
        'Health Tips for Modern Living',
        'Entertainment News: New Releases',
        'Sports Highlights: Championship Games',
        'Science Discovery: Amazing Findings',
        'Travel Destinations: Top Picks'
    ];

    const categories = ['Technology', 'Weather', 'Health', 'Entertainment', 'Sports', 'Science', 'Travel'];

    return Array.from({ length: count }, (_, i) => ({
        id: `${source}-${Date.now()}-${i}`,
        title: titles[i % titles.length],
        description: 'This is sample data for UI testing. Replace with real API data in TODO 2.',
        image: `https://picsum.photos/300/180?random=${i}`,
        category: categories[i % categories.length],
        date: new Date(Date.now() - i * 86400000).toLocaleDateString(),
        author: `Author ${i + 1}`,
        url: '#'
    }));
}

// ===================================
// Event Listeners (PRE-BUILT)
// ===================================

document.addEventListener('DOMContentLoaded', () => {
    // API selection buttons
    document.querySelectorAll('.api-option').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.api-option').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.currentCombo = btn.dataset.combo;

            // Update panel titles
            const config = API_CONFIGS[state.currentCombo];
            document.getElementById('primaryApiTitle').textContent = config.primary.name;
            document.getElementById('secondaryApiTitle').textContent = config.secondary.name;

            // Fetch new data
            fetchPrimaryAPI(1);
            fetchSecondaryAPI(1);
        });
    });

    // Search functionality
    document.getElementById('searchBtn').addEventListener('click', handleSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('clearSearchBtn').addEventListener('click', () => {
        document.getElementById('searchInput').value = '';
        state.searchQuery = '';
        displayPrimaryData();
        displaySecondaryData();
    });

    // Filters
    document.getElementById('filterCategory').addEventListener('change', handleFilterChange);
    document.getElementById('sortBy').addEventListener('change', handleFilterChange);

    // View toggle
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.view = btn.id === 'gridViewBtn' ? 'grid' : 'list';
            // TODO 8: Implement list view layout
        });
    });

    // Pagination
    document.getElementById('primaryPrevBtn').addEventListener('click', () => changePage('primary', -1));
    document.getElementById('primaryNextBtn').addEventListener('click', () => changePage('primary', 1));
    document.getElementById('secondaryPrevBtn').addEventListener('click', () => changePage('secondary', -1));
    document.getElementById('secondaryNextBtn').addEventListener('click', () => changePage('secondary', 1));

    // Favorites
    document.getElementById('clearFavoritesBtn').addEventListener('click', clearFavorites);

    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);

    // Refresh button
    document.getElementById('refreshBtn').addEventListener('click', () => {
        CacheManager.clearAll();
        fetchPrimaryAPI(state.primaryPage);
        fetchSecondaryAPI(state.secondaryPage);
    });

    // Modal close
    document.querySelector('.modal-close').addEventListener('click', closeDetailModal);
    document.querySelector('.modal-overlay').addEventListener('click', closeDetailModal);

    // Error retry buttons
    document.querySelectorAll('.btn-retry').forEach(btn => {
        btn.addEventListener('click', () => {
            fetchPrimaryAPI(state.primaryPage);
            fetchSecondaryAPI(state.secondaryPage);
        });
    });

    // Initialize
    loadFavorites();
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        state.theme = savedTheme;
        document.documentElement.setAttribute('data-theme', savedTheme);
        document.getElementById('themeToggle').textContent = savedTheme === 'light' ? '🌙' : '☀️';
    }

    // Load initial data
    fetchPrimaryAPI(1);
    fetchSecondaryAPI(1);
});
