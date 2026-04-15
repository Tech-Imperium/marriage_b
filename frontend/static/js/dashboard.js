// Dashboard Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;

    // Init dropdown FIRST (so it works even before server refresh)
    initDropdown();

    // Initialize dashboard
    initDashboard();
    initStories();
    initPosts();
    checkProfileCompletion();
    initProfileModalActions();

    refreshFromServer().then(() => {
        initDashboard();
        updateNavbarUser();
        checkProfileCompletion();
        loadUserInfo();
    });
});

function initProfileModalActions() {
    // Use event delegation to survive rerenders and avoid missing bindings.
    document.addEventListener('click', function(e) {
        const target = e.target && e.target.closest ? e.target.closest('#skipProfile') : null;
        if (!target) return;
        e.preventDefault();

        // Remember choice (both session + persistent)
        window.__skipProfilePrompt = true;
        try { sessionStorage.setItem('skipProfilePrompt', '1'); } catch (_) {}
        try { localStorage.setItem('skipProfilePrompt', '1'); } catch (_) {}

        // Hide modal
        if (typeof closeModal === 'function') {
            closeModal('completeProfileModal');
        } else {
            const modal = document.getElementById('completeProfileModal');
            if (modal) modal.classList.remove('show');
        }
    }, true);
}

function checkProfileCompletion() {
    // Override shared helper to use the actual dashboard modal IDs.
    if (window.__skipProfilePrompt) return;
    try {
        if (sessionStorage.getItem('skipProfilePrompt') === '1') return;
    } catch (_) {}
    try {
        if (localStorage.getItem('skipProfilePrompt') === '1') return;
    } catch (_) {}
    const percentage = UserSession.getProfileCompletion();
    if (percentage < 100) {
        const modal = document.getElementById('completeProfileModal');
        const circle = document.getElementById('progressCircle');
        const text = document.getElementById('progressText');

        if (text) text.textContent = percentage + '%';
        if (circle) {
            const circumference = 2 * Math.PI * 45; // r=45
            const offset = circumference - (percentage / 100) * circumference;
            circle.style.strokeDasharray = circumference;
            circle.style.strokeDashoffset = offset;
        }

        if (modal) {
            modal.classList.add('show');
        }
    }
}

async function refreshFromServer() {
    try {
        const me = await Api.request('/me');
        UserSession.setUser(me.user);
    } catch (e) {
        logout();
    }
}

/* ── Dropdown Toggle ── */
function initDropdown() {
    const btn      = document.getElementById('profileDropdownBtn');
    const menu     = document.getElementById('profileDropdown');
    const logoutBtn = document.getElementById('logoutBtn');

    if (!btn || !menu) return;

    // Toggle on button click
    btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isOpen = menu.classList.toggle('active');
        btn.setAttribute('aria-expanded', isOpen);
    });

    // Close on outside click
    document.addEventListener('click', function (e) {
        if (!btn.contains(e.target) && !menu.contains(e.target)) {
            menu.classList.remove('active');
            btn.setAttribute('aria-expanded', 'false');
        }
    });

    // Close on Escape key
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            menu.classList.remove('active');
            btn.setAttribute('aria-expanded', 'false');
        }
    });

    // Logout button
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
            logout();
        });
    }

    // Populate from session immediately
    updateNavbarUser();
}

/* ── Populate navbar with real user data ── */
function updateNavbarUser() {
    const user = UserSession.getUser();
    if (!user) return;

    const profilePic = user.profile && user.profile.profilePic;
    const initials   = getInitials(user.fullName || '');
    const pct        = UserSession.getProfileCompletion();

    // ── Navbar avatar ──
    const avatarImg   = document.getElementById('userAvatar');
    const initialsEl  = document.getElementById('avatarInitials');

    if (avatarImg && initialsEl) {
        if (profilePic) {
            avatarImg.src = profilePic;
            avatarImg.style.display = 'block';
            initialsEl.style.display = 'none';
        } else {
            avatarImg.style.display = 'none';
            initialsEl.style.display = 'flex';
            initialsEl.textContent = initials;
        }
    }

    // ── Dropdown avatar (same) ──
    const dropAvatar = document.getElementById('dropdownAvatar');
    if (dropAvatar) {
        if (profilePic) {
            dropAvatar.src = profilePic;
        } else {
            dropAvatar.style.display = 'none';
        }
    }

    // ── Verified badge ──
    const isVerified = user.profile && user.profile.video;
    const navVBadge = document.getElementById('navVerifiedBadge');
    if (navVBadge) navVBadge.style.display = isVerified ? 'flex' : 'none';

    const sideVBadge = document.getElementById('sidebarVerifiedBadge');
    if (sideVBadge) sideVBadge.style.display = isVerified ? 'flex' : 'none';

    // ── Dropdown name + email ──
    const nameEl  = document.getElementById('dropdownName');
    const emailEl = document.getElementById('dropdownEmail');
    if (nameEl)  nameEl.textContent  = user.fullName  || 'My Account';
    if (emailEl) emailEl.textContent = user.email     || '';

    // ── Progress ring on avatar ──
    const ring = document.getElementById('navProgressRing');
    if (ring) {
        const circumference = 2 * Math.PI * 19; // r=19
        const offset = circumference - (pct / 100) * circumference;
        ring.style.strokeDasharray  = circumference;
        ring.style.strokeDashoffset = offset;
        if (pct === 100) ring.style.stroke = 'var(--success)';
    }

    // ── Update other user avatars ──
    document.querySelectorAll('.user-avatar-img').forEach(img => {
        if (profilePic) {
            img.src = profilePic;
            img.style.display = 'block';
        }
    });
}

function getInitials(name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || '?')[0].toUpperCase();
}

async function initDashboard() {
    // Update all .user-avatar-img and .user-name elements
    const user = UserSession.getUser();
    if (user) {
        document.querySelectorAll('.user-name').forEach(el => {
            el.textContent = user.fullName;
        });
        
        const emailEl = document.getElementById('sidebarUserEmail');
        if (emailEl) emailEl.textContent = user.email;

        const pct = UserSession.getProfileCompletion();
        const pctEl = document.getElementById('sidebarCompleteness');
        const barEl = document.getElementById('sidebarCompletenessBar');
        
        if (pctEl) pctEl.textContent = pct + '%';
        if (barEl) barEl.style.width = pct + '%';

        updateNavbarUser();
        loadSuggestedMatches();
    }
}

async function loadSuggestedMatches() {
    try {
        const data = await Api.request('/explore?limit=3');
        const container = document.querySelector('.suggested-profiles');
        if (!container || !data.profiles || data.profiles.length === 0) return;

        container.innerHTML = data.profiles.map(profile => {
            const age = calculateAge(profile.dob);
            return `
                <div class="suggested-profile">
                    <img src="${profile.profilePic || 'static/images/default-avatar.jpg'}" alt="${profile.name}" class="suggested-avatar">
                    <div class="suggested-info">
                        <span class="suggested-name">${profile.name}</span>
                        <span class="suggested-detail">${age ? age + ', ' : ''}${profile.location || 'Location N/A'}</span>
                    </div>
                    <button class="btn btn-sm btn-primary" onclick="window.location.href='explore.html?user=${profile.userId}'">Connect</button>
                </div>
            `;
        }).join('');
    } catch (e) {
        console.error("Failed to load suggested matches", e);
    }
}

function initStories() {
    const storiesContainer = document.getElementById('storiesContainer');
    if (!storiesContainer) return;
    
    const user = UserSession.getUser();
    const userPic = (user && user.profile && user.profile.profilePic) || 'static/images/default-avatar.jpg';

    // We keep the "Add Story" item and add some fake ones for now, 
    // but update the "Add Story" avatar.
    const addStoryImg = document.getElementById('addStoryAvatar');
    if (addStoryImg) addStoryImg.src = userPic;

    // Sample stories data
    const otherStories = [
        { id: 2, name: 'Priya S.', image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop' },
        { id: 3, name: 'Rahul M.', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop' },
        { id: 4, name: 'Anita K.', image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop' },
        { id: 5, name: 'Vikram P.', image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop' },
        { id: 6, name: 'Sneha R.', image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop' }
    ];
    
    // Append other stories after the "Add Story" div
    otherStories.forEach(story => {
        const storyDiv = document.createElement('div');
        storyDiv.className = 'story';
        storyDiv.innerHTML = `
            <div class="story-avatar">
                <img src="${story.image}" alt="${story.name}">
            </div>
            <span class="story-name">${story.name}</span>
        `;
        storiesContainer.appendChild(storyDiv);
    });
}

function initPosts() {
    const postsContainer = document.querySelector('.posts-feed');
    if (!postsContainer) return;
    
    // Sample posts data
    const posts = [
        {
            id: 1,
            user: {
                name: 'Priya Sharma',
                avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop',
                verified: true
            },
            image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600&h=600&fit=crop',
            caption: 'Excited to start this new journey! Looking for my life partner who shares my values and dreams. Family-oriented and career-focused.',
            likes: 234,
            comments: 45,
            time: '2 hours ago',
            liked: false
        },
        {
            id: 2,
            user: {
                name: 'Rahul Mehta',
                avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
                verified: true
            },
            image: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600&h=600&fit=crop',
            caption: 'Just completed my MBA from IIM. Looking forward to finding someone who appreciates ambition and family values equally.',
            likes: 189,
            comments: 32,
            time: '5 hours ago',
            liked: true
        },
        {
            id: 3,
            user: {
                name: 'Anita Kulkarni',
                avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop',
                verified: false
            },
            image: 'https://images.unsplash.com/photo-1529636798458-92182e662485?w=600&h=600&fit=crop',
            caption: 'Weekend getaway with family! Nothing beats quality time with loved ones. Seeking a partner who values family as much as I do.',
            likes: 156,
            comments: 28,
            time: '1 day ago',
            liked: false
        }
    ];
    
    postsContainer.innerHTML = posts.map(post => `
        <div class="post-card" data-post-id="${post.id}">
            <div class="post-header">
                <div class="post-user">
                    <img src="${post.user.avatar}" alt="${post.user.name}" class="post-avatar">
                    <div class="post-user-info">
                        <span class="post-username">
                            ${post.user.name}
                            ${post.user.verified ? '<svg class="verified-badge" viewBox="0 0 24 24" fill="#C1A77D"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>' : ''}
                        </span>
                        <span class="post-time">${post.time}</span>
                    </div>
                </div>
                <button class="post-menu-btn">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
                </button>
            </div>
            <div class="post-image">
                <img src="${post.image}" alt="Post image">
            </div>
            <div class="post-actions">
                <div class="post-actions-left">
                    <button class="action-btn like-btn ${post.liked ? 'liked' : ''}" data-post-id="${post.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="${post.liked ? '#C1A77D' : 'none'}" stroke="${post.liked ? '#C1A77D' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    </button>
                    <button class="action-btn comment-btn">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                    </button>
                    <button class="action-btn share-btn">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                    </button>
                </div>
                <button class="action-btn save-btn">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                </button>
            </div>
            <div class="post-likes">
                <span class="likes-count">${post.likes.toLocaleString()} likes</span>
            </div>
            <div class="post-caption">
                <span class="caption-username">${post.user.name}</span>
                <span class="caption-text">${post.caption}</span>
            </div>
            <a href="#" class="view-comments">View all ${post.comments} comments</a>
            <div class="add-comment">
                <input type="text" placeholder="Add a comment..." class="comment-input">
                <button class="post-comment-btn">Post</button>
            </div>
        </div>
    `).join('');
    
    // Initialize post interactions
    initPostInteractions();
}

function initPostInteractions() {
    // Like button functionality
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const postId = this.dataset.postId;
            const isLiked = this.classList.toggle('liked');
            const svg = this.querySelector('svg');
            const likesCount = this.closest('.post-card').querySelector('.likes-count');
            
            svg.setAttribute('fill', isLiked ? '#C1A77D' : 'none');
            svg.setAttribute('stroke', isLiked ? '#C1A77D' : 'currentColor');
            
            // Update likes count
            let count = parseInt(likesCount.textContent.replace(/,/g, ''));
            count = isLiked ? count + 1 : count - 1;
            likesCount.textContent = count.toLocaleString() + ' likes';
        });
    });
    
    // Double-click to like on post image
    document.querySelectorAll('.post-image').forEach(img => {
        img.addEventListener('dblclick', function() {
            const likeBtn = this.closest('.post-card').querySelector('.like-btn');
            if (!likeBtn.classList.contains('liked')) {
                likeBtn.click();
                showHeartAnimation(this);
            }
        });
    });
    
    // Comment button
    document.querySelectorAll('.comment-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const commentInput = this.closest('.post-card').querySelector('.comment-input');
            commentInput.focus();
        });
    });
    
    // Post comment
    document.querySelectorAll('.post-comment-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const input = this.previousElementSibling;
            if (input.value.trim()) {
                showToast('Comment posted!', 'success');
                input.value = '';
            }
        });
    });
    
    // Save button
    document.querySelectorAll('.save-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const isSaved = this.classList.toggle('saved');
            const svg = this.querySelector('svg');
            svg.setAttribute('fill', isSaved ? 'currentColor' : 'none');
            showToast(isSaved ? 'Post saved!' : 'Post unsaved', 'info');
        });
    });
}

function showHeartAnimation(element) {
    const heart = document.createElement('div');
    heart.className = 'heart-animation';
    heart.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 24 24" fill="#C1A77D" stroke="#C1A77D" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>';
    element.appendChild(heart);
    
    setTimeout(() => {
        heart.remove();
    }, 1000);
}
