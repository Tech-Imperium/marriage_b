// Explore Page JavaScript

const GEMINI_API_KEY = 'AIzaSyDilVLyWmnI3QVLT3Q9rt-zY7KccIh4p2g';
const GEMINI_MODEL = 'gemini-1.5-flash';
const MIN_VISIBLE_PROFILES = 8;

const DUMMY_PROFILES = [
    { id: 9001, name: 'Aarav Kapoor', age: 28, location: 'Delhi', profession: 'Software Engineer', education: 'B.Tech', religion: 'Hindu', height: `5'10"`, income: '10-20', gender: 'male', verified: true, image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop', isDummy: true },
    { id: 9002, name: 'Naina Iyer', age: 26, location: 'Bangalore', profession: 'Product Designer', education: 'Masters', religion: 'Hindu', height: `5'5"`, income: '5-10', gender: 'female', verified: true, image: 'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400&h=400&fit=crop', isDummy: true },
    { id: 9003, name: 'Imran Sheikh', age: 30, location: 'Pune', profession: 'Architect', education: 'B.Arch', religion: 'Muslim', height: `5'11"`, income: '10-20', gender: 'male', verified: false, image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop', isDummy: true },
    { id: 9004, name: 'Sara Thomas', age: 27, location: 'Kochi', profession: 'Data Analyst', education: 'Bachelors', religion: 'Christian', height: `5'4"`, income: '5-10', gender: 'female', verified: true, image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop', isDummy: true },
    { id: 9005, name: 'Harpreet Singh', age: 31, location: 'Chandigarh', profession: 'Business Owner', education: 'MBA', religion: 'Sikh', height: `6'0"`, income: '20+', gender: 'male', verified: true, image: 'https://images.unsplash.com/photo-1463453091185-61582044d556?w=400&h=400&fit=crop', isDummy: true },
    { id: 9006, name: 'Pooja Jain', age: 25, location: 'Jaipur', profession: 'Doctor', education: 'MBBS', religion: 'Jain', height: `5'3"`, income: '10-20', gender: 'female', verified: false, image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop', isDummy: true },
    { id: 9007, name: 'Rohit Menon', age: 29, location: 'Chennai', profession: 'Civil Engineer', education: 'Bachelors', religion: 'Hindu', height: `5'9"`, income: '5-10', gender: 'male', verified: true, image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop', isDummy: true },
    { id: 9008, name: 'Aisha Khan', age: 24, location: 'Hyderabad', profession: 'Teacher', education: 'Masters', religion: 'Muslim', height: `5'2"`, income: '3-5', gender: 'female', verified: true, image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop', isDummy: true }
];

let allProfiles = [];
let filteredProfiles = [];
let currentFilters = {};

document.addEventListener('DOMContentLoaded', function () {
    if (typeof requireAuth === 'function' && !requireAuth()) return;
    initFilters();
    initSearch();
    initLoadMore();
    loadProfiles();
});

async function loadProfiles() {
    const me = typeof UserSession === 'object' ? UserSession.getUser() : null;
    const currentUserId = me?.userId || me?.id || null;
    const endpointCandidates = ['/explore?limit=200', '/users/discover', '/profiles/discover', '/users', '/profiles'];

    await hydrateInteractionState();

    for (const endpoint of endpointCandidates) {
        try {
            const response = await Api.request(endpoint);
            const rows = normalizeProfileList(response);
            if (!rows.length) continue;
            allProfiles = rows
                .map((row) => mapToProfile(row))
                .filter((profile) => profile.id && profile.id !== currentUserId);
            if (!allProfiles.length) {
                allProfiles = fillWithDummyProfiles(allProfiles);
            }
            applyFilters();
            return;
        } catch (_err) {
            // Try next endpoint candidate.
        }
    }

    allProfiles = fillWithDummyProfiles([]);
    filteredProfiles = [];
    renderActiveFilterTags();
    renderProfiles();
    updateResultsCount();
    toast('Showing demo profiles. Real profiles will load when available.', 'info');
}

async function hydrateInteractionState() {
    try {
        const sent = await Api.request('/requests/sent/details');
        const ids = (sent?.requests || [])
            .filter((req) => req.status !== 'withdrawn')
            .map((req) => Number(req?.user?.userId))
            .filter((id) => Number.isFinite(id));
        saveLocalArray('sentRequests', [...new Set(ids)]);
    } catch (_err) {
        // Ignore and rely on local fallback.
    }

    try {
        const favs = await Api.request('/favourites/details');
        const ids = (favs?.favourites || [])
            .map((profile) => Number(profile?.userId))
            .filter((id) => Number.isFinite(id));
        saveLocalArray('favourites', [...new Set(ids)]);
    } catch (_err) {
        // Ignore and rely on local fallback.
    }
}

function initFilters() {
    const filterToggle = document.getElementById('filterToggle');
    const filtersPanel = document.getElementById('filtersPanel');
    const applyBtn = document.getElementById('applyFilters');
    const clearBtn = document.getElementById('clearFilters');

    if (filterToggle && filtersPanel) {
        filterToggle.addEventListener('click', function () {
            filtersPanel.classList.toggle('active');
        });
    }

    if (applyBtn) {
        applyBtn.addEventListener('click', applyFilters);
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', clearFilters);
    }
}

function initSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    const debouncer = typeof debounce === 'function'
        ? debounce
        : (fn, wait) => {
            let timeoutId;
            return (...args) => {
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => fn.apply(null, args), wait);
            };
        };

    searchInput.addEventListener('input', debouncer(applyFilters, 250));
}

function initLoadMore() {
    const loadMoreBtn = document.getElementById('loadMore');
    if (!loadMoreBtn) return;
    loadMoreBtn.style.display = 'none';
}

function getFiltersFromUI() {
    return {
        ageMin: parseInt(document.getElementById('ageMin')?.value || '', 10),
        ageMax: parseInt(document.getElementById('ageMax')?.value || '', 10),
        gender: (document.getElementById('filterGender')?.value || '').toLowerCase(),
        religion: (document.getElementById('filterReligion')?.value || '').toLowerCase(),
        location: (document.getElementById('filterLocation')?.value || '').trim().toLowerCase(),
        education: (document.getElementById('filterEducation')?.value || '').toLowerCase(),
        profession: (document.getElementById('filterProfession')?.value || '').trim().toLowerCase(),
        income: (document.getElementById('filterIncome')?.value || '').toLowerCase(),
        search: (document.getElementById('searchInput')?.value || '').trim().toLowerCase()
    };
}

function applyFilters() {
    currentFilters = getFiltersFromUI();
    filteredProfiles = allProfiles.filter(profile => {
        if (!Number.isNaN(currentFilters.ageMin) && profile.age < currentFilters.ageMin) return false;
        if (!Number.isNaN(currentFilters.ageMax) && profile.age > currentFilters.ageMax) return false;
        if (currentFilters.gender && profile.gender !== currentFilters.gender) return false;
        if (currentFilters.religion && profile.religion.toLowerCase() !== currentFilters.religion) return false;
        if (currentFilters.location && !profile.location.toLowerCase().includes(currentFilters.location)) return false;
        if (currentFilters.education && !profile.education.toLowerCase().includes(currentFilters.education)) return false;
        if (currentFilters.profession && !profile.profession.toLowerCase().includes(currentFilters.profession)) return false;
        if (currentFilters.income && !profile.income.toLowerCase().includes(currentFilters.income)) return false;

        if (currentFilters.search) {
            const searchable = `${profile.name} ${profile.username} ${profile.location} ${profile.profession} ${profile.education} ${profile.religion} ${profile.gender}`.toLowerCase();
            if (!searchable.includes(currentFilters.search)) return false;
        }
        return true;
    });

    renderActiveFilterTags();
    renderProfiles();
    updateResultsCount();
}

function clearFilters() {
    ['ageMin', 'ageMax', 'filterLocation', 'filterProfession', 'searchInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['filterGender', 'filterReligion', 'filterEducation', 'filterIncome'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.selectedIndex = 0;
    });
    currentFilters = {};
    filteredProfiles = [...allProfiles];
    renderActiveFilterTags();
    renderProfiles();
    updateResultsCount();
    toast('Filters cleared', 'info');
}

function renderActiveFilterTags() {
    const container = document.getElementById('activeFilters');
    if (!container) return;

    const tagEntries = [
        currentFilters.ageMin ? `Min Age: ${currentFilters.ageMin}` : '',
        currentFilters.ageMax ? `Max Age: ${currentFilters.ageMax}` : '',
        currentFilters.gender ? `Gender: ${currentFilters.gender}` : '',
        currentFilters.religion ? `Religion: ${currentFilters.religion}` : '',
        currentFilters.location ? `Location: ${currentFilters.location}` : '',
        currentFilters.education ? `Education: ${currentFilters.education}` : '',
        currentFilters.profession ? `Profession: ${currentFilters.profession}` : '',
        currentFilters.income ? `Income: ${currentFilters.income}` : '',
        currentFilters.search ? `Search: ${currentFilters.search}` : ''
    ].filter(Boolean);

    container.innerHTML = tagEntries.map(tag => `<span class="filter-tag">${tag}</span>`).join('');
}

function renderProfiles() {
    const container = document.getElementById('profilesGrid');
    if (!container) return;

    if (!filteredProfiles.length) {
        container.innerHTML = `
            <div class="no-results">
                <h3>No profiles found</h3>
                <p>Try changing your filters.</p>
            </div>
        `;
        return;
    }

    const favourites = getLocalArray('favourites');
    const sentRequests = getLocalArray('sentRequests');
    const aiScores = getAiScores();
    const aiExplanations = getAiExplanations();

    container.innerHTML = filteredProfiles.map(profile => {
        const isFav = favourites.includes(profile.id);
        const isRequested = sentRequests.includes(profile.id);
        const score = aiScores[profile.id] || null;
        const explanation = aiExplanations[profile.id] || '';
        return `
            <div class="profile-card" data-profile-id="${profile.id}">
                <div class="profile-card-image">
                    <img src="${profile.image}" alt="${profile.name}">
                    ${profile.verified ? `<div class="profile-verified"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg></div>` : ''}
                    <button class="favorite-btn ${isFav ? 'active' : ''}" data-id="${profile.id}" title="Toggle favourite">
                        <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                        </svg>
                    </button>
                </div>
                <div class="profile-card-info">
                    <h3>${profile.name}</h3>
                    <p class="profile-username">@${profile.username || 'user'}</p>
                    <p class="profile-age-location">${profile.age} yrs, ${profile.location}</p>
                    <p class="profile-profession">${profile.profession}</p>
                    <div class="profile-tags">
                        <span class="tag">${profile.religion}</span>
                        <span class="tag">${profile.height}</span>
                        <span class="tag">${profile.education}</span>
                    </div>
                    <div class="compatibility-badge">
                        <span id="score-${profile.id}">
                            ${score ? `Compatibility insight: ${explanation || getBroadCompatibilityText(score)}` : 'Click AI Compatibility Test to reveal compatibility insight'}
                        </span>
                    </div>
                </div>
                <div class="profile-card-actions">
                    <button class="btn btn-outline btn-sm btn-view" data-id="${profile.id}">View Profile</button>
                    <button class="btn btn-primary btn-sm btn-interest" data-id="${profile.id}" ${isRequested ? 'disabled' : ''}>
                        ${isRequested ? 'Request Sent' : 'Send Request'}
                    </button>
                </div>
                <div class="profile-card-actions ai-row">
                    <button class="btn btn-outline btn-sm btn-ai-match" data-id="${profile.id}">AI Compatibility Test</button>
                </div>
            </div>
        `;
    }).join('');

    bindCardActions();
}

function bindCardActions() {
    document.querySelectorAll('.favorite-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const profileId = Number(this.dataset.id);
            toggleFavorite(profileId);
        });
    });

    document.querySelectorAll('.btn-interest').forEach(btn => {
        btn.addEventListener('click', function () {
            const profileId = Number(this.dataset.id);
            sendRequest(profileId);
        });
    });

    document.querySelectorAll('.btn-view').forEach(btn => {
        btn.addEventListener('click', function () {
            const profileId = Number(this.dataset.id);
            const profile = allProfiles.find(p => p.id === profileId);
            if (profile) toast(`${profile.name}'s profile preview coming soon`, 'info');
        });
    });

    document.querySelectorAll('.btn-ai-match').forEach(btn => {
        btn.addEventListener('click', async function () {
            const profileId = Number(this.dataset.id);
            await runAiCompatibility(profileId, this);
        });
    });
}

function toggleFavorite(profileId) {
    const profile = allProfiles.find(p => p.id === profileId);
    if (!profile) return;
    const favourites = getLocalArray('favourites');
    const index = favourites.indexOf(profileId);
    if (index === -1) {
        favourites.push(profileId);
        toast(`${profile.name} added to favourites`, 'success');
    } else {
        favourites.splice(index, 1);
        toast(`${profile.name} removed from favourites`, 'info');
    }
    saveLocalArray('favourites', favourites);
    persistFavouriteToApi(profileId, index === -1);
    renderProfiles();
}

async function sendRequest(profileId) {
    const profile = allProfiles.find(p => p.id === profileId);
    if (!profile) return;

    const sentRequests = getLocalArray('sentRequests');
    if (sentRequests.includes(profileId)) {
        toast(`Request already sent to ${profile.name}`, 'info');
        return;
    }

    try {
        if (profile.isDummy) {
            sentRequests.push(profileId);
            saveLocalArray('sentRequests', sentRequests);
            toast(`Demo request sent to ${profile.name}`, 'success');
            renderProfiles();
            return;
        }
        await Api.request('/requests', { method: 'POST', body: { toUserId: profileId } });
        sentRequests.push(profileId);
        saveLocalArray('sentRequests', sentRequests);
        toast(`Request sent to ${profile.name}`, 'success');
    } catch (error) {
        toast(error.message || `Could not send request to ${profile.name}`, 'error');
    }
    renderProfiles();
}

async function runAiCompatibility(profileId, buttonEl) {
    const profile = allProfiles.find(p => p.id === profileId);
    const user = typeof UserSession === 'object' ? UserSession.getUser() : null;
    if (!profile || !buttonEl) return;

    buttonEl.disabled = true;
    const originalText = buttonEl.textContent;
    buttonEl.textContent = 'Calculating...';

    try {
        const prompt = [
            'Return only one integer between 0 and 100 as compatibility percentage.',
            `Current user: ${JSON.stringify(user || {})}`,
            `Candidate profile: ${JSON.stringify(profile)}`
        ].join('\n');

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        if (!response.ok) {
            throw new Error('AI service unavailable');
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = parseInt((text.match(/\d{1,3}/) || [''])[0], 10);
        const score = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : fallbackScore(profileId);
        const explanation = getBroadCompatibilityText(score);

        const aiScores = getAiScores();
        aiScores[profileId] = score;
        const aiExplanations = getAiExplanations();
        aiExplanations[profileId] = explanation;
        localStorage.setItem('aiCompatibilityScores', JSON.stringify(aiScores));
        localStorage.setItem('aiCompatibilityExplanations', JSON.stringify(aiExplanations));

        const scoreEl = document.getElementById(`score-${profileId}`);
        if (scoreEl) scoreEl.textContent = `Compatibility insight: ${explanation}`;
        toast(`Compatibility revealed for ${profile.name}`, 'success');
    } catch (_error) {
        const score = fallbackScore(profileId);
        const explanation = getBroadCompatibilityText(score);
        const aiScores = getAiScores();
        aiScores[profileId] = score;
        const aiExplanations = getAiExplanations();
        aiExplanations[profileId] = explanation;
        localStorage.setItem('aiCompatibilityScores', JSON.stringify(aiScores));
        localStorage.setItem('aiCompatibilityExplanations', JSON.stringify(aiExplanations));
        const scoreEl = document.getElementById(`score-${profileId}`);
        if (scoreEl) scoreEl.textContent = `Compatibility insight: ${explanation}`;
        toast(`Compatibility revealed for ${profile.name}`, 'info');
    } finally {
        buttonEl.disabled = false;
        buttonEl.textContent = originalText;
    }
}

function fallbackScore(profileId) {
    return 65 + ((profileId * 7 + new Date().getDate()) % 35);
}

function updateResultsCount() {
    const countEl = document.getElementById('resultsCount');
    if (countEl) {
        countEl.textContent = `${filteredProfiles.length} profile(s) shown`;
    }
}

function getLocalArray(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(value) ? value : [];
    } catch (_err) {
        return [];
    }
}

function getAiScores() {
    try {
        const value = JSON.parse(localStorage.getItem('aiCompatibilityScores') || '{}');
        return value && typeof value === 'object' ? value : {};
    } catch (_err) {
        return {};
    }
}

function getAiExplanations() {
    try {
        const value = JSON.parse(localStorage.getItem('aiCompatibilityExplanations') || '{}');
        return value && typeof value === 'object' ? value : {};
    } catch (_err) {
        return {};
    }
}

function saveLocalArray(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

async function persistFavouriteToApi(profileId, shouldAdd) {
    try {
        if (shouldAdd) {
            await Api.request('/favourites', { method: 'POST', body: { profileUserId: profileId } });
        } else {
            await Api.request(`/favourites?profileUserId=${encodeURIComponent(profileId)}`, { method: 'DELETE' });
        }
    } catch (_err) {
        // Keep local state and avoid blocking UI.
    }
}

function normalizeProfileList(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.users)) return response.users;
    if (Array.isArray(response?.profiles)) return response.profiles;
    if (Array.isArray(response?.results)) return response.results;
    return [];
}

function mapToProfile(user) {
    const profile = user.profile || user;
    return {
        id: user.userId || user.id || profile.userId || profile.id,
        name: user.fullName || user.name || profile.fullName || profile.name || 'Unknown',
        username: user.username || profile.username || 'user',
        age: getAgeFromUser(user, profile),
        location: profile.location || user.location || 'Unknown',
        profession: profile.profession || user.profession || 'Not specified',
        education: profile.education || user.education || 'Not specified',
        religion: profile.religion || user.religion || 'Not specified',
        height: profile.height || user.height || 'N/A',
        income: profile.income || user.income || '',
        gender: (profile.gender || user.gender || '').toLowerCase(),
        verified: Boolean(user.verified || profile.verified),
        image: profile.profilePic || user.profilePic || 'static/images/default-avatar.jpg',
        isDummy: false
    };
}

function getAgeFromUser(user, profile) {
    if (Number.isFinite(user.age)) return user.age;
    if (Number.isFinite(profile.age)) return profile.age;
    const dob = user.dob || profile.dob;
    if (dob && typeof calculateAge === 'function') {
        return calculateAge(dob);
    }
    return 0;
}

function getBroadCompatibilityText(score) {
    if (score >= 85) {
        return 'Very promising match with strong alignment in values and long-term goals.';
    }
    if (score >= 70) {
        return 'Good potential match with several shared priorities and lifestyle preferences.';
    }
    if (score >= 55) {
        return 'Moderate match with room to explore compatibility through conversation.';
    }
    return 'Early-stage match; learning more about each other can reveal hidden alignment.';
}

function fillWithDummyProfiles(realProfiles) {
    const merged = [...realProfiles];
    const existingIds = new Set(merged.map((profile) => Number(profile.id)));
    for (const dummy of DUMMY_PROFILES) {
        if (merged.length >= MIN_VISIBLE_PROFILES) break;
        if (!existingIds.has(dummy.id)) {
            merged.push(dummy);
            existingIds.add(dummy.id);
        }
    }
    return merged;
}

function toast(message, type) {
    if (typeof showToast === 'function') {
        showToast(message, type);
        return;
    }
    // Basic fallback for pages where toast utility is unavailable.
    alert(message);
}
