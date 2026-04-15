// Explore Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    initFilters();
    loadProfilesFromServer();
    initSearch();
});

let allProfiles = [];

let filteredProfiles = [];
let currentFilters = {
    ageMin: '',
    ageMax: '',
    religion: '',
    location: '',
    education: '',
    verified: false
};

async function loadProfilesFromServer() {
    try {
        const res = await Api.request('/explore');
        allProfiles = (res.profiles || []).map(p => ({
            id: p.userId,
            name: p.name || 'Unknown',
            location: p.location || '',
            profession: p.profession || '',
            education: p.education || '',
            religion: p.religion || '',
            height: p.height || '',
            verified: !!p.verified,
            image: p.profilePic || 'static/images/default-avatar.jpg',
            dob: p.dob || null,
            compatibility: 80
        }));

        // derive age from dob if present
        allProfiles.forEach(p => {
            p.age = p.dob ? calculateAge(p.dob) : null;
        });

        filteredProfiles = [...allProfiles];
        renderProfiles();
        updateResultsCount();
    } catch (e) {
        showToast(e.message || 'Failed to load profiles', 'error');
    }
}

function initFilters() {
    const clearBtn = document.getElementById('clearFilters');
    if (clearBtn) {
        clearBtn.addEventListener('click', clearFilters);
    }
    
    const applyBtn = document.getElementById('applyFilters');
    if (applyBtn) {
        applyBtn.addEventListener('click', applyFilters);
    } else {
        // fallback: apply on input changes if button absent
        document.querySelectorAll('input, select').forEach(el => {
            el.addEventListener('change', applyFilters);
        });
    }
}

function applyFilters() {
    currentFilters.ageMin = document.getElementById('ageMin')?.value || '';
    currentFilters.ageMax = document.getElementById('ageMax')?.value || '';
    currentFilters.religion = document.getElementById('filterReligion')?.value || '';
    currentFilters.location = document.getElementById('filterLocation')?.value || '';
    currentFilters.education = document.getElementById('filterEducation')?.value || '';
    currentFilters.verified = false;
    
    filteredProfiles = allProfiles.filter(profile => {
        // Age filter
        if (currentFilters.ageMin && profile.age !== null && profile.age < parseInt(currentFilters.ageMin)) return false;
        if (currentFilters.ageMax && profile.age !== null && profile.age > parseInt(currentFilters.ageMax)) return false;
        
        // Religion filter
        if (currentFilters.religion && (profile.religion || '').toLowerCase() !== currentFilters.religion.toLowerCase()) return false;
        
        // Location filter
        if (currentFilters.location && !(profile.location || '').toLowerCase().includes(currentFilters.location.toLowerCase())) return false;
        
        // Education filter
        if (currentFilters.education && !(profile.education || '').toLowerCase().includes(currentFilters.education.toLowerCase())) return false;
        
        return true;
    });
    
    renderProfiles();
    updateResultsCount();
}

function clearFilters() {
    document.getElementById('ageMin').value = '';
    document.getElementById('ageMax').value = '';
    const r = document.getElementById('filterReligion'); if (r) r.value = '';
    const l = document.getElementById('filterLocation'); if (l) l.value = '';
    const e = document.getElementById('filterEducation'); if (e) e.value = '';
    
    currentFilters = {
        ageMin: '',
        ageMax: '',
        religion: '',
        location: '',
        education: '',
        verified: false
    };
    
    filteredProfiles = [...allProfiles];
    renderProfiles();
    updateResultsCount();
    showToast('Filters cleared', 'info');
}

function renderProfiles() {
    const container = document.getElementById('profilesGrid');
    if (!container) return;
    
    if (filteredProfiles.length === 0) {
        container.innerHTML = `
            <div class="no-results">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <h3>No profiles found</h3>
                <p>Try adjusting your filters to see more results</p>
                <button class="btn-primary" onclick="clearFilters()">Clear Filters</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredProfiles.map(profile => `
        <div class="profile-card" data-profile-id="${profile.id}">
            <div class="profile-image">
                <img src="${profile.image}" alt="${profile.name}">
                <div class="compatibility-badge">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="#C1A77D" stroke="#C1A77D" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    ${profile.compatibility}% Match
                </div>
                ${profile.verified ? '<span class="verified-tag">Verified</span>' : ''}
            </div>
            <div class="profile-info">
                <h3 class="profile-name">
                    ${profile.name}
                    ${profile.verified ? '<svg class="verified-icon" viewBox="0 0 24 24" fill="#C1A77D"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>' : ''}
                </h3>
                <p class="profile-details">${profile.age ? profile.age + ' yrs | ' : ''}${profile.height || ''} ${profile.location ? '| ' + profile.location : ''}</p>
                <p class="profile-profession">${profile.profession} | ${profile.education}</p>
                <p class="profile-religion">${profile.religion}</p>
            </div>
            <div class="profile-actions">
                <button class="btn-interest" onclick="sendInterest('${profile.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    Interest
                </button>
                <button class="btn-shortlist" onclick="addToShortlist('${profile.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                </button>
                <button class="btn-view" onclick="viewProfile('${profile.id}')">View</button>
            </div>
        </div>
    `).join('');
}

function updateResultsCount() {
    const countEl = document.getElementById('resultsCount');
    if (countEl) {
        countEl.textContent = `${filteredProfiles.length} profiles found`;
    }
}

function initSearch() {
    const searchInput = document.getElementById('searchInput') || document.getElementById('searchProfiles');
    if (!searchInput) return;
    searchInput.addEventListener('input', debounce(function() {
        const query = this.value.toLowerCase().trim();
        if (!query) {
            applyFilters();
            return;
        }
        filteredProfiles = allProfiles.filter(profile => {
            return (profile.name || '').toLowerCase().includes(query) ||
                   (profile.location || '').toLowerCase().includes(query) ||
                   (profile.profession || '').toLowerCase().includes(query);
        });
        renderProfiles();
        updateResultsCount();
    }, 300));
}

async function sendInterest(profileId) {
    const profile = allProfiles.find(p => p.id === profileId);
    try {
        await Api.request('/requests', { method: 'POST', body: { toUserId: profileId } });
        showToast(`Interest sent to ${profile ? profile.name : 'user'}!`, 'success');
    } catch (e) {
        showToast(e.message || 'Failed to send interest', 'error');
    }
}

async function addToShortlist(profileId) {
    const profile = allProfiles.find(p => p.id === profileId);
    try {
        await Api.request('/favourites', { method: 'POST', body: { profileUserId: profileId } });
        showToast(`${profile ? profile.name : 'Profile'} added to favourites!`, 'success');
    } catch (e) {
        showToast(e.message || 'Failed to add favourite', 'error');
    }
}

function viewProfile(profileId) {
    showToast('Profile view coming soon!', 'info');
}
