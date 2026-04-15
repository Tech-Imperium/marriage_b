// Requests Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    initTabs();
    loadRequests();
});

let receivedRequests = [];
let sentRequests = [];
let activeTab = 'received';

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.dataset.tab;
            activeTab = tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            tabContents.forEach(content => {
                content.classList.toggle('active', content.id === tab);
            });
            
            loadRequests();
        });
    });
}

function loadRequests() {
    loadReceived();
    loadSent();
}

async function loadReceived() {
    try {
        const res = await Api.request('/requests/received/details');
        receivedRequests = res.requests || [];
        renderReceivedRequests();
        updateCounts();
    } catch (e) {
        showToast(e.message || 'Failed to load requests', 'error');
        receivedRequests = [];
        renderReceivedRequests();
        updateCounts();
    }
}

async function loadSent() {
    try {
        const res = await Api.request('/requests/sent/details');
        sentRequests = res.requests || [];
        renderSentRequests();
        renderAcceptedRequests();
        updateCounts();
    } catch (e) {
        showToast(e.message || 'Failed to load requests', 'error');
        sentRequests = [];
        renderSentRequests();
        renderAcceptedRequests();
        updateCounts();
    }
}

function renderReceivedRequests() {
    const container = document.querySelector('#received .requests-list');
    if (!container) return;

    if (receivedRequests.length === 0) {
        container.innerHTML = `
            <div class="no-requests">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                <h3>No requests yet</h3>
                <p>When someone sends you an interest, it will appear here</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = receivedRequests.map(req => `
        <div class="request-card" data-id="${req.id}">
            <div class="request-user">
                <img src="${req.user.profilePic || 'static/images/default-avatar.jpg'}" alt="${req.user.name}" class="request-avatar">
                <div class="request-user-info">
                    <h3 class="request-name">
                        ${req.user.name}
                        ${req.user.verified ? '<svg class="verified-badge-small" viewBox="0 0 24 24" fill="#C1A77D"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>' : ''}
                    </h3>
                    <p class="request-details">${req.user.age ? req.user.age + ' yrs | ' : ''}${req.user.location || ''} | ${req.user.profession || ''}</p>
                    <p class="request-time">${req.createdAt ? formatDate(req.createdAt) : ''}</p>
                </div>
            </div>
            <div class="request-message">
                <p>"${req.message || ''}"</p>
            </div>
            <div class="request-actions">
                <button class="btn-accept" onclick="acceptRequest('${req.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    Accept
                </button>
                <button class="btn-decline" onclick="declineRequest('${req.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    Decline
                </button>
                <button class="btn-view-profile" onclick="viewProfile('${req.user.userId}')">View Profile</button>
            </div>
        </div>
    `).join('');
}

function renderSentRequests() {
    const container = document.querySelector('#sent .requests-list');
    if (!container) return;

    if (sentRequests.length === 0) {
        container.innerHTML = `
            <div class="no-requests">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                <h3>No sent requests</h3>
                <p>Explore profiles and send interests to connect</p>
                <a href="explore.html" class="btn-primary">Explore Profiles</a>
            </div>
        `;
        return;
    }
    
    container.innerHTML = sentRequests.map(req => `
        <div class="request-card sent ${req.status}" data-id="${req.id}">
            <div class="request-user">
                <img src="${req.user.profilePic || 'static/images/default-avatar.jpg'}" alt="${req.user.name}" class="request-avatar">
                <div class="request-user-info">
                    <h3 class="request-name">
                        ${req.user.name}
                        ${req.user.verified ? '<svg class="verified-badge-small" viewBox="0 0 24 24" fill="#C1A77D"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>' : ''}
                    </h3>
                    <p class="request-details">${req.user.age ? req.user.age + ' yrs | ' : ''}${req.user.location || ''} | ${req.user.profession || ''}</p>
                    <p class="request-time">${req.createdAt ? 'Sent ' + formatDate(req.createdAt) : ''}</p>
                </div>
            </div>
            <div class="request-status">
                <span class="status-badge status-${req.status}">
                    ${req.status === 'accepted' ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                    ${req.status === 'pending' ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>' : ''}
                    ${req.status === 'declined' ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' : ''}
                    ${req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                </span>
            </div>
            <div class="request-actions">
                ${req.status === 'accepted' ? '<button class="btn-chat" onclick="startChat(\\'' + req.user.userId + '\\')"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>Chat</button>' : ''}
                ${req.status === 'pending' ? '<button class="btn-withdraw" onclick="withdrawRequest(\\'' + req.id + '\\')">Withdraw</button>' : ''}
                <button class="btn-view-profile" onclick="viewProfile('${req.user.userId}')">View Profile</button>
            </div>
        </div>
    `).join('');
}

function renderAcceptedRequests() {
    const container = document.querySelector('#accepted .requests-list');
    if (!container) return;

    const accepted = sentRequests.filter((req) => req.status === 'accepted');
    if (accepted.length === 0) {
        container.innerHTML = `
            <div class="no-requests">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"></path></svg>
                <h3>No accepted requests yet</h3>
                <p>Your successful matches will appear here</p>
            </div>
        `;
        return;
    }

    container.innerHTML = accepted.map(req => `
        <div class="request-card accepted" data-id="${req.id}">
            <div class="request-user">
                <img src="${req.user.profilePic || 'static/images/default-avatar.jpg'}" alt="${req.user.name}" class="request-avatar">
                <div class="request-user-info">
                    <h3 class="request-name">${req.user.name}</h3>
                    <p class="request-details">${req.user.age ? req.user.age + ' yrs | ' : ''}${req.user.location || ''} | ${req.user.profession || ''}</p>
                </div>
            </div>
            <div class="request-status">
                <span class="status-badge status-accepted">Connected</span>
            </div>
            <div class="request-actions">
                <button class="btn-chat" onclick="startChat('${req.user.userId}')">Chat</button>
                <button class="btn-view-profile" onclick="viewProfile('${req.user.userId}')">View Profile</button>
            </div>
        </div>
    `).join('');
}

function updateCounts() {
    const receivedCount = document.querySelector('.tab-btn[data-tab="received"] .tab-count');
    const sentCount = document.querySelector('.tab-btn[data-tab="sent"] .tab-count');
    const acceptedCount = document.querySelector('.tab-btn[data-tab="accepted"] .tab-count');
    
    if (receivedCount) receivedCount.textContent = receivedRequests.length;
    if (sentCount) sentCount.textContent = sentRequests.length;
    if (acceptedCount) acceptedCount.textContent = sentRequests.filter((req) => req.status === 'accepted').length;
}

async function acceptRequest(id) {
    try {
        await Api.request(`/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'accepted' } });
        showToast('Request accepted! You can now chat.', 'success');
        loadRequests();
    } catch (e) {
        showToast(e.message || 'Failed to accept', 'error');
    }
}

async function declineRequest(id) {
    try {
        await Api.request(`/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'declined' } });
        showToast('Request declined.', 'info');
        loadRequests();
    } catch (e) {
        showToast(e.message || 'Failed to decline', 'error');
    }
}

async function withdrawRequest(id) {
    try {
        await Api.request(`/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'withdrawn' } });
        showToast('Request withdrawn.', 'info');
        loadRequests();
    } catch (e) {
        showToast(e.message || 'Failed to withdraw', 'error');
    }
}

async function startChat(otherUserId) {
    try {
        const res = await Api.request('/chats', { method: 'POST', body: { otherUserId } });
        window.location.href = `chat.html?chatId=${encodeURIComponent(res.chat.id)}`;
    } catch (e) {
        showToast(e.message || 'Failed to start chat', 'error');
    }
}

function viewProfile(id) {
    showToast('Profile view coming soon!', 'info');
}
