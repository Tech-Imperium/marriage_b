/**
 * my-profile.js — My Profile View Page
 * Loads the current user's profile from session/server and renders it.
 */
'use strict';

/* Label maps for display */
const GENDER_LABELS        = { male: 'Male', female: 'Female', other: 'Other' };
const MARITAL_LABELS       = { 'never-married': 'Never Married', divorced: 'Divorced', widowed: 'Widowed', 'awaiting-divorce': 'Awaiting Divorce' };
const RELIGION_LABELS      = { hindu: 'Hindu', muslim: 'Muslim', christian: 'Christian', sikh: 'Sikh', buddhist: 'Buddhist', jain: 'Jain', parsi: 'Parsi', jewish: 'Jewish', other: 'Other', 'no-religion': 'No Religion' };
const EDUCATION_LABELS     = { 'high-school': 'High School', diploma: 'Diploma', bachelors: "Bachelor's Degree", masters: "Master's Degree", doctorate: 'Doctorate / PhD', professional: 'Professional Degree', other: 'Other' };
const INCOME_LABELS        = { '0-3': 'Below ₹3 Lakhs', '3-5': '₹3–5 Lakhs', '5-10': '₹5–10 Lakhs', '10-20': '₹10–20 Lakhs', '20-30': '₹20–30 Lakhs', '30-50': '₹30–50 Lakhs', '50+': '₹50+ Lakhs', 'prefer-not': 'Prefer not to say' };
const LIFESTYLE_LABELS     = { simple: 'Simple & Modest', moderate: 'Moderate', lavish: 'Lavish & Luxurious' };
const DIET_LABELS          = { vegetarian: 'Vegetarian', 'non-vegetarian': 'Non-Vegetarian', eggetarian: 'Eggetarian', vegan: 'Vegan', jain: 'Jain' };
const MOTHER_TONGUE_LABELS = { hindi: 'Hindi', english: 'English', bengali: 'Bengali', telugu: 'Telugu', marathi: 'Marathi', tamil: 'Tamil', gujarati: 'Gujarati', urdu: 'Urdu', kannada: 'Kannada', malayalam: 'Malayalam', punjabi: 'Punjabi', odia: 'Odia', assamese: 'Assamese', other: 'Other' };
const PROFILE_FOR_LABELS   = { self: 'Myself', son: 'Son', daughter: 'Daughter', brother: 'Brother', sister: 'Sister', friend: 'Friend', relative: 'Relative' };

/* ──────────────────────────────────────────────
   INIT
────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
    if (!requireAuth()) return;
    await loadAndRender();
    initTabs();
});

/* ──────────────────────────────────────────────
   LOAD DATA
────────────────────────────────────────────── */
async function loadAndRender() {
    try {
        const data = await Api.request('/me');
        UserSession.setUser(data.user);
    } catch (e) {
        logout();
        return;
    }

    const user = UserSession.getUser();
    if (!user) { logout(); return; }

    renderProfile(user);

    // Hide spinner, show content
    document.getElementById('profileLoading').style.display = 'none';
    document.getElementById('profileViewInner').style.display = 'block';
}

/* ──────────────────────────────────────────────
   RENDER
────────────────────────────────────────────── */
function renderProfile(user) {
    const p = user.profile || {};

    /* ── Hero ── */
    // Name
    setText('heroName', user.fullName || 'Your Name');

    // Age from DOB
    if (p.dob) {
        const age = calculateAge(p.dob);
        setText('heroAge', age + ' yrs');
    }

    // Profession
    if (p.profession) {
        document.getElementById('heroProfession').style.display = 'inline-flex';
        setText('heroProfessionText', p.profession);
    }

    // Location
    if (p.location) {
        document.getElementById('heroLocation').style.display = 'inline-flex';
        setText('heroLocationText', p.location);
    }

    // Religion
    if (p.religion) {
        document.getElementById('heroReligion').style.display = 'inline-flex';
        setText('heroReligionText', RELIGION_LABELS[p.religion] || capitalize(p.religion));
    }

    // Profile For tag
    if (user.profileFor) {
        document.getElementById('profileForTag').style.display = 'inline-block';
        setText('profileForText', PROFILE_FOR_LABELS[user.profileFor] || capitalize(user.profileFor));
    }

    // Profile Photo
    if (p.profilePic) {
        const img = document.getElementById('heroAvatar');
        img.src = p.profilePic;
        img.classList.add('visible');
        document.getElementById('avatarPlaceholder').style.display = 'none';
    }

    // Verified badge (only if video uploaded)
    if (p.video) {
        document.getElementById('verifiedBadge').style.display = 'inline-flex';
    }

    /* ── Completion Ring ── */
    const pct = UserSession.getProfileCompletion();
    updateAvatarRing(pct);

    /* ── Completion Banner ── */
    if (pct < 100) {
        document.getElementById('completionBanner').style.display = 'flex';
        setText('completionPct', pct);
        document.getElementById('completionFill').style.width = pct + '%';
    }

    /* ── Personal Tab ── */
    const personalData = [
        { label: 'Gender',         value: GENDER_LABELS[p.gender] || p.gender },
        { label: 'Date of Birth',  value: p.dob ? formatDate(p.dob) : null },
        { label: 'Age',            value: p.dob ? calculateAge(p.dob) + ' years' : null },
        { label: 'Marital Status', value: MARITAL_LABELS[p.maritalStatus] || p.maritalStatus },
        { label: 'Height',         value: p.height ? p.height + '"' : null },
        { label: 'Weight',         value: p.weight ? p.weight + ' kg' : null },
        { label: 'Religion',       value: RELIGION_LABELS[p.religion] || p.religion },
        { label: 'Location',       value: p.location },
    ];
    renderInfoGrid('personalGrid', personalData);

    /* ── Career Tab ── */
    const careerData = [
        { label: 'Education',    value: EDUCATION_LABELS[p.education] || p.education },
        { label: 'Profession',   value: p.profession },
        { label: 'Annual Income',value: INCOME_LABELS[p.income] || p.income },
    ];
    renderInfoGrid('careerGrid', careerData);

    /* ── Lifestyle Tab ── */
    const lifestyleData = [
        { label: 'Lifestyle',     value: LIFESTYLE_LABELS[p.lifestyle] || p.lifestyle },
        { label: 'Diet',          value: DIET_LABELS[p.diet] || p.diet },
        { label: 'Mother Tongue', value: MOTHER_TONGUE_LABELS[p.motherTongue] || p.motherTongue },
    ];
    renderInfoGrid('lifestyleGrid', lifestyleData);

    // Interests
    if (p.interests) {
        const values = p.interests.split(',').map(v => v.trim()).filter(Boolean);
        if (values.length > 0) {
            document.getElementById('interestsArea').style.display = 'block';
            document.getElementById('interestsTags').innerHTML = values
                .map(v => `<span class="interest-tag">${capitalize(v)}</span>`)
                .join('');
        }
    }

    // Known Languages
    if (p.languages) {
        const langs = p.languages.split(',').map(v => v.trim()).filter(Boolean);
        if (langs.length > 0) {
            document.getElementById('languagesArea').style.display = 'block';
            document.getElementById('languagesTags').innerHTML = langs
                .map(v => `<span class="language-tag">${capitalize(v)}</span>`)
                .join('');
        }
    }

    /* ── Partner Tab ── */
    const ageRangeVal = (p.partnerAgeMin && p.partnerAgeMax)
        ? `${p.partnerAgeMin} – ${p.partnerAgeMax} years`
        : (p.partnerAgeMin ? `${p.partnerAgeMin}+ years` : null);

    const partnerData = [
        { label: 'Age Range',   value: ageRangeVal },
        { label: 'Religion',    value: RELIGION_LABELS[p.partnerReligion] || p.partnerReligion },
        { label: 'Education',   value: EDUCATION_LABELS[p.partnerEducation] || p.partnerEducation },
        { label: 'Location',    value: p.partnerLocation },
    ];
    renderInfoGrid('partnerGrid', partnerData);

    /* ── Media Tab ── */
    // Profile photo
    if (p.profilePic) {
        const box = document.getElementById('mediaPicPreview');
        box.innerHTML = `<img src="${p.profilePic}" alt="Profile Photo">`;
    }

    // Biodata
    if (p.biodata) {
        const box = document.getElementById('mediaBiodataPreview');
        box.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;gap:0.625rem;padding:1rem;">
                <div style="width:52px;height:60px;background:linear-gradient(135deg,#e84040,#c53030);border-radius:8px;display:flex;align-items:center;justify-content:center;color:white;font-size:0.75rem;font-weight:700;">PDF</div>
                <span style="font-size:0.75rem;color:var(--text-secondary);text-align:center;">${p.biodataName || 'biodata.pdf'}</span>
            </div>`;

        const btn = document.getElementById('biodataActionBtn');
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Update Biodata`;
    }

    // Video
    if (p.video) {
        const box = document.getElementById('mediaVideoPreview');
        box.innerHTML = `<video src="${p.video}" controls style="width:100%;height:100%;object-fit:cover;"></video>`;

        const btn = document.getElementById('videoActionBtn');
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Update Video`;
    }
}

/* ──────────────────────────────────────────────
   HELPERS
────────────────────────────────────────────── */
function renderInfoGrid(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = items.map(item => `
        <div class="info-card">
            <span class="info-card-label">${item.label}</span>
            ${item.value
                ? `<span class="info-card-value">${item.value}</span>`
                : `<span class="info-card-value empty">Not specified</span>`}
        </div>
    `).join('');
}

function updateAvatarRing(percent) {
    const ring = document.getElementById('avatarRingFill');
    if (!ring) return;
    const circumference = 2 * Math.PI * 54; // r=54
    ring.style.strokeDasharray  = circumference;
    ring.style.strokeDashoffset = circumference - (percent / 100) * circumference;
    // Change colour when complete
    if (percent === 100) ring.style.stroke = 'var(--success)';
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function capitalize(str) {
    if (!str) return '';
    return str.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/* ──────────────────────────────────────────────
   TABS
────────────────────────────────────────────── */
function initTabs() {
    const btns = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');

    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;

            btns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));

            btn.classList.add('active');
            const panel = document.getElementById(target);
            if (panel) panel.classList.add('active');
        });
    });
}
