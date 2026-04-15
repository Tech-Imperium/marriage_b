// Favourites Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    loadFavourites();
});

let favouriteProfiles = [];

async function loadFavourites() {
    const container = document.getElementById('favouritesGrid');
    if (!container) return;

    try {
        const res = await Api.request('/favourites/details');
        favouriteProfiles = (res.favourites || []).map(p => ({
            id: p.userId,
            name: p.name || 'Unknown',
            age: p.dob ? calculateAge(p.dob) : null,
            location: p.location || '',
            profession: p.profession || '',
            education: p.education || '',
            religion: p.religion || '',
            height: p.height || '',
            verified: !!p.verified,
            image: p.profilePic || 'static/images/default-avatar.jpg',
            compatibility: p.compatibility || 80,
            addedOn: p.addedOn || ''
        }));
        renderFavourites(favouriteProfiles);
        updateFavouritesCount();
    } catch (e) {
        showToast(e.message || 'Failed to load favourites', 'error');
        renderFavourites([]);
        updateFavouritesCount();
    }
}

function renderFavourites(profiles) {
    const container = document.getElementById('favouritesGrid');
    if (!container) return;
    
    if (profiles.length === 0) {
        container.innerHTML = `
            <div class="no-favourites">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                <h3>No favourites yet</h3>
                <p>Save profiles you like to view them here</p>
                <a href="explore.html" class="btn-primary">Explore Profiles</a>
            </div>
        `;
        return;
    }
    
    container.innerHTML = profiles.map(profile => `
        <div class="favourite-card" data-id="${profile.id}">
            <div class="favourite-image">
                <img src="${profile.image}" alt="${profile.name}">
                <button class="remove-favourite" onclick="removeFavourite('${profile.id}')" title="Remove from favourites">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
                <div class="compatibility-badge">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="#C1A77D" stroke="#C1A77D" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    ${profile.compatibility}%
                </div>
                ${profile.verified ? '<span class="verified-tag">Verified</span>' : ''}
            </div>
            <div class="favourite-info">
                <h3 class="favourite-name">
                    ${profile.name}
                    ${profile.verified ? '<svg class="verified-icon" viewBox="0 0 24 24" fill="#C1A77D"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>' : ''}
                </h3>
                <p class="favourite-details">${profile.age ? profile.age + ' yrs | ' : ''}${profile.height || ''} ${profile.location ? '| ' + profile.location : ''}</p>
                <p class="favourite-profession">${profile.profession} | ${profile.education}</p>
                <p class="favourite-added">Added ${profile.addedOn}</p>
            </div>
            <div class="favourite-actions">
                <button class="btn-interest" onclick="sendInterest('${profile.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    Send Interest
                </button>
                <button class="btn-view" onclick="viewProfile('${profile.id}')">View Profile</button>
            </div>
        </div>
    `).join('');
}

function updateFavouritesCount() {
    const countEl = document.getElementById('favouritesCount');
    if (countEl) {
        countEl.textContent = `${favouriteProfiles.length} Saved Profiles`;
    }
}

async function removeFavourite(id) {
    const index = favouriteProfiles.findIndex(p => p.id === id);
    if (index !== -1) {
        const profile = favouriteProfiles.splice(index, 1)[0];
        try {
            await Api.request(`/favourites?profileUserId=${encodeURIComponent(id)}`, { method: 'DELETE' });
            showToast(`${profile.name} removed from favourites`, 'info');
            renderFavourites(favouriteProfiles);
            updateFavouritesCount();
        } catch (e) {
            showToast(e.message || 'Failed to remove favourite', 'error');
        }
    }
}

async function sendInterest(id) {
    const profile = favouriteProfiles.find(p => p.id === id);
    try {
        await Api.request('/requests', { method: 'POST', body: { toUserId: id } });
        showToast(`Interest sent to ${profile ? profile.name : 'user'}!`, 'success');
    } catch (e) {
        showToast(e.message || 'Failed to send interest', 'error');
    }
}

function viewProfile(id) {
    showToast('Profile view coming soon!', 'info');
}

// Sort favourites
function sortFavourites(sortBy) {
    switch(sortBy) {
        case 'recent':
            // Already sorted by recent
            break;
        case 'compatibility':
            favouriteProfiles.sort((a, b) => b.compatibility - a.compatibility);
            break;
        case 'name':
            favouriteProfiles.sort((a, b) => a.name.localeCompare(b.name));
            break;
    }
    renderFavourites(favouriteProfiles);
}
