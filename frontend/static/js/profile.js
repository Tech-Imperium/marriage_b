/**
 * profile.js — Complete Profile Feature
 * SoulMate Marriage Bureau
 *
 * Mandatory fields: gender, dob, maritalStatus, height, religion, location,
 *                   education, profession, motherTongue, profilePic, biodata
 * Optional fields : weight, income, interests, lifestyle, diet, knownLanguages,
 *                   partnerPreferences, VIDEO
 */

'use strict';

/* ════════════════════════════════════════════════════════════
   MANDATORY FIELD REGISTRY
   ════════════════════════════════════════════════════════════ */
const MANDATORY_FIELDS = [
    { id: 'gender',        label: 'Gender',         section: 'sec-personal'  },
    { id: 'dob',           label: 'Date of Birth',  section: 'sec-personal'  },
    { id: 'maritalStatus', label: 'Marital Status', section: 'sec-personal'  },
    { id: 'height',        label: 'Height',         section: 'sec-personal'  },
    { id: 'religion',      label: 'Religion',       section: 'sec-personal'  },
    { id: 'location',      label: 'Location',       section: 'sec-personal'  },
    { id: 'education',     label: 'Education',      section: 'sec-career'    },
    { id: 'profession',    label: 'Profession',     section: 'sec-career'    },
    { id: 'motherTongue',  label: 'Mother Tongue',  section: 'sec-languages' },
];

// Media mandatory fields tracked separately (files, not inputs)
const MANDATORY_MEDIA = ['profilePic', 'biodata'];

/* Section definitions for badge tracking */
const SECTIONS = {
    'sec-personal':  { total: 6, mandatory: ['gender','dob','maritalStatus','height','religion','location'] },
    'sec-career':    { total: 2, mandatory: ['education','profession'] },
    'sec-lifestyle': { total: 0, mandatory: [] },
    'sec-languages': { total: 1, mandatory: ['motherTongue'] },
    'sec-media':     { total: 2, mandatory: ['profilePic','biodata'] },
    'sec-partner':   { total: 0, mandatory: [] },
};

/* State: track which media files have been uploaded */
const mediaState = {
    profilePic: null,   // base64 data URL or null
    biodata:    null,   // base64 data URL or null
    biodataName: null,  // original filename
    video:      null,   // base64 data URL or null (optional)
};

/* ════════════════════════════════════════════════════════════
   INITIALISE
   ════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {
    if (!requireAuth()) return;

    // Wire section nav clicks
    initSectionNav();

    // Init file upload handlers
    initFileUploads();

    // Load current profile data from server then populate form
    await refreshAndLoad();

    // Wire form submit & draft save
    document.getElementById('profileForm').addEventListener('submit', onFormSubmit);
    document.getElementById('saveDraft').addEventListener('click', onSaveDraft);

    // Live progress update on any input change
    document.getElementById('profileForm').addEventListener('change', () => {
        updateProgress();
    });

    updateProgress();
});

/* ════════════════════════════════════════════════════════════
   LOAD DATA
   ════════════════════════════════════════════════════════════ */
async function refreshAndLoad() {
    try {
        const data = await Api.request('/me');
        UserSession.setUser(data.user);
    } catch (e) {
        logout();
        return;
    }
    populateForm();
}

function populateForm() {
    const user = UserSession.getUser();
    if (!user) return;

    const p = user.profile || {};

    // ── Simple text/select fields ──
    setFieldSafe('gender',        p.gender);
    setFieldSafe('dob',           p.dob);
    setFieldSafe('maritalStatus', p.maritalStatus);
    setFieldSafe('height',        p.height);
    setFieldSafe('weight',        p.weight);
    setFieldSafe('religion',      p.religion);
    setFieldSafe('location',      p.location);
    setFieldSafe('education',     p.education);
    setFieldSafe('profession',    p.profession);
    setFieldSafe('income',        p.income);
    setFieldSafe('lifestyle',     p.lifestyle);
    setFieldSafe('diet',          p.diet);
    setFieldSafe('motherTongue',  p.motherTongue);

    // Partner preferences
    setFieldSafe('partnerAgeMin',    p.partnerAgeMin);
    setFieldSafe('partnerAgeMax',    p.partnerAgeMax);
    setFieldSafe('partnerReligion',  p.partnerReligion);
    setFieldSafe('partnerEducation', p.partnerEducation);
    setFieldSafe('partnerLocation',  p.partnerLocation);

    // ── Checkbox groups ──
    if (p.interests) restoreCheckboxGroup('interests', p.interests);
    if (p.languages) restoreCheckboxGroup('knownLanguages', p.languages);

    // ── Media previews ──
    if (p.profilePic) {
        mediaState.profilePic = p.profilePic;
        showPhotoPreview(p.profilePic);
    }
    if (p.biodata) {
        mediaState.biodata    = p.biodata;
        mediaState.biodataName = p.biodataName || 'biodata.pdf';
        showBiodataPreview(p.biodataName || 'biodata.pdf');
    }
    if (p.video) {
        mediaState.video = p.video;
        showVideoPreview(p.video);
    }

    updateProgress();
}

// Safely set a field value only if element exists and value is truthy
function setFieldSafe(id, value) {
    const el = document.getElementById(id);
    if (el && value !== null && value !== undefined && value !== '') {
        el.value = value;
    }
}

// Restore checkbox group from comma-separated string
function restoreCheckboxGroup(name, csvString) {
    if (!csvString) return;
    const values = csvString.split(',').map(v => v.trim()).filter(Boolean);
    document.querySelectorAll(`input[name="${name}"]`).forEach(cb => {
        cb.checked = values.includes(cb.value);
    });
}

// Collect checked values from a checkbox group → comma-separated string
function collectCheckboxGroup(name) {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
        .map(cb => cb.value)
        .join(',');
}

/* ════════════════════════════════════════════════════════════
   FILE UPLOADS
   ════════════════════════════════════════════════════════════ */
function initFileUploads() {

    /* ── Profile Photo ── */
    document.getElementById('profilePic').addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
            this.value = '';
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Profile photo must be under 5 MB.', 'error');
            this.value = '';
            return;
        }
        readFileAsDataURL(file, async (dataURL) => {
            mediaState.profilePic = dataURL;
            showPhotoPreview(dataURL);
            clearFieldError('profilePic');
            document.getElementById('grp-profilePic').classList.remove('has-error');
            updateProgress();
            // Auto-save immediately
            await patchProfile({ profilePic: dataURL }, 'Profile photo uploaded!');
        });
    });

    document.getElementById('removePhoto').addEventListener('click', async () => {
        mediaState.profilePic = null;
        document.getElementById('photoPreviewImg').src = '';
        document.getElementById('photoPreviewImg').classList.remove('visible');
        document.getElementById('removePhoto').style.display = 'none';
        document.getElementById('photoPreviewBox').classList.remove('has-file');
        document.getElementById('profilePic').value = '';
        updateProgress();
        await patchProfile({ profilePic: '' }, 'Profile photo removed.');
    });

    /* ── Biodata PDF ── */
    document.getElementById('biodata').addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (!file) return;
        if (file.type !== 'application/pdf') {
            showToast('Please upload a PDF file.', 'error');
            this.value = '';
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('Biodata PDF must be under 10 MB.', 'error');
            this.value = '';
            return;
        }
        readFileAsDataURL(file, async (dataURL) => {
            mediaState.biodata     = dataURL;
            mediaState.biodataName = file.name;
            showBiodataPreview(file.name);
            clearFieldError('biodata');
            document.getElementById('grp-biodata').classList.remove('has-error');
            updateProgress();
            await patchProfile({ biodata: dataURL, biodataName: file.name }, 'Biodata uploaded!');
        });
    });

    document.getElementById('removeBiodata').addEventListener('click', async () => {
        mediaState.biodata     = null;
        mediaState.biodataName = null;
        document.getElementById('pdfUploaded').style.display = 'none';
        document.getElementById('biodataPreviewBox').querySelector('.upload-icon').style.display = '';
        document.getElementById('removeBiodata').style.display = 'none';
        document.getElementById('biodataPreviewBox').classList.remove('has-file');
        document.getElementById('biodata').value = '';
        updateProgress();
        await patchProfile({ biodata: '', biodataName: '' }, 'Biodata removed.');
    });

    /* ── Identity Video (OPTIONAL) ── */
    document.getElementById('video').addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('video/')) {
            showToast('Please upload a valid video file (MP4, MOV, WebM).', 'error');
            this.value = '';
            return;
        }
        if (file.size > 50 * 1024 * 1024) {
            showToast('Identity video must be under 50 MB.', 'error');
            this.value = '';
            return;
        }
        showToast('Uploading video, please wait…', 'info');
        readFileAsDataURL(file, async (dataURL) => {
            mediaState.video = dataURL;
            showVideoPreview(dataURL);
            updateProgress();
            await patchProfile({ video: dataURL }, '✅ Identity video uploaded! You earned a Verified badge.');
        });
    });

    document.getElementById('removeVideo').addEventListener('click', async () => {
        mediaState.video = null;
        const videoEl = document.getElementById('videoEl');
        videoEl.src = '';
        videoEl.style.display = 'none';
        document.getElementById('videoPreviewBox').querySelector('.upload-icon').style.display = '';
        document.getElementById('removeVideo').style.display = 'none';
        document.getElementById('videoPreviewBox').classList.remove('has-file');
        document.getElementById('video').value = '';
        updateProgress();
        await patchProfile({ video: '' }, 'Video removed.');
    });
}

/* ── Preview helpers ── */
function showPhotoPreview(src) {
    const img  = document.getElementById('photoPreviewImg');
    const box  = document.getElementById('photoPreviewBox');
    const rmBtn = document.getElementById('removePhoto');
    img.src = src;
    img.classList.add('visible');
    box.classList.add('has-file');
    rmBtn.style.display = 'flex';
    // Hide upload icon
    box.querySelector('.upload-icon').style.display = 'none';
}

function showBiodataPreview(filename) {
    const box    = document.getElementById('biodataPreviewBox');
    const icon   = box.querySelector('.upload-icon');
    const pdfDiv = document.getElementById('pdfUploaded');
    const rmBtn  = document.getElementById('removeBiodata');
    document.getElementById('biodataFileName').textContent = filename;
    icon.style.display   = 'none';
    pdfDiv.style.display = 'flex';
    box.classList.add('has-file');
    rmBtn.style.display  = 'flex';
}

function showVideoPreview(src) {
    const box   = document.getElementById('videoPreviewBox');
    const video = document.getElementById('videoEl');
    const rmBtn = document.getElementById('removeVideo');
    const icon  = box.querySelector('.upload-icon');
    video.src = src;
    video.style.display = 'block';
    icon.style.display = 'none';
    box.classList.add('has-file');
    rmBtn.style.display = 'flex';
}

/* ── File reader ── */
function readFileAsDataURL(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => callback(e.target.result);
    reader.readAsDataURL(file);
}

/* ════════════════════════════════════════════════════════════
   SECTION NAV
   ════════════════════════════════════════════════════════════ */
function initSectionNav() {
    document.querySelectorAll('.section-nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const target = document.getElementById(item.dataset.section);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    // Highlight active section on scroll
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                document.querySelectorAll('.section-nav-item').forEach(n => n.classList.remove('active'));
                const nav = document.querySelector(`.section-nav-item[data-section="${entry.target.id}"]`);
                if (nav) nav.classList.add('active');
            }
        });
    }, { rootMargin: '-30% 0px -60% 0px' });

    document.querySelectorAll('.form-section').forEach(sec => observer.observe(sec));
}

/* ════════════════════════════════════════════════════════════
   PROGRESS CALCULATION
   ════════════════════════════════════════════════════════════ */
function updateProgress() {
    let filled = 0;
    let total  = 0;

    // Count mandatory text/select fields
    MANDATORY_FIELDS.forEach(f => {
        total++;
        const el = document.getElementById(f.id);
        if (el && el.value && el.value.trim() !== '') filled++;
    });

    // Count mandatory media
    MANDATORY_MEDIA.forEach(key => {
        total++;
        if (mediaState[key]) filled++;
    });

    const percent = total > 0 ? Math.round((filled / total) * 100) : 0;

    // Update bar
    const bar = document.getElementById('progressBar');
    if (bar) bar.style.width = percent + '%';

    const txt = document.getElementById('progressPercent');
    if (txt) txt.textContent = percent + '% Complete';

    // Update ring
    updateRing(percent);

    // Update section badges & dots
    updateSectionBadges();

    // Update progress in UserSession so dashboard can read it
    const user = UserSession.getUser();
    if (user) {
        if (!user.profile) user.profile = {};
        user.profile._completionPercent = percent;
        UserSession.setUser(user);
    }
}

function updateRing(percent) {
    const circumference = 2 * Math.PI * 52; // r=52
    const ring = document.getElementById('ringFill');
    const label = document.getElementById('ringPercent');
    if (!ring || !label) return;
    ring.style.strokeDashoffset = circumference - (percent / 100) * circumference;
    label.textContent = percent + '%';
}

function updateSectionBadges() {
    Object.entries(SECTIONS).forEach(([sectionId, cfg]) => {
        const badge = document.getElementById(`badge-${sectionId}`);
        const dot   = document.getElementById(`dot-${sectionId}`);

        const allDone = cfg.mandatory.every(f => {
            if (f === 'profilePic' || f === 'biodata') return !!mediaState[f];
            const el = document.getElementById(f);
            return el && el.value && el.value.trim() !== '';
        });

        if (cfg.mandatory.length === 0) {
            // Optional section — just mark dot as neutral
            if (dot) { dot.classList.remove('filled', 'error'); }
            return;
        }

        const count = cfg.mandatory.filter(f => {
            if (f === 'profilePic' || f === 'biodata') return !!mediaState[f];
            const el = document.getElementById(f);
            return el && el.value && el.value.trim() !== '';
        }).length;

        if (badge) badge.textContent = `${count}/${cfg.mandatory.length}`;

        if (dot) {
            dot.classList.remove('filled', 'error');
            if (allDone) {
                dot.classList.add('filled');
                if (badge) badge.classList.add('complete-badge');
            } else {
                if (badge) badge.classList.remove('complete-badge');
            }
        }
    });
}

/* ════════════════════════════════════════════════════════════
   VALIDATION
   ════════════════════════════════════════════════════════════ */
function validateForm() {
    clearAllErrors();
    const errors = [];

    // Text / select mandatory fields
    MANDATORY_FIELDS.forEach(f => {
        const el = document.getElementById(f.id);
        if (!el || !el.value || el.value.trim() === '') {
            errors.push(f.label);
            setFieldError(f.id, `${f.label} is required.`);
        }
    });

    // DOB — must be 18+
    const dobEl = document.getElementById('dob');
    if (dobEl && dobEl.value) {
        const age = calculateAge(dobEl.value);
        if (age < 18) {
            errors.push('Age (must be 18+)');
            setFieldError('dob', 'You must be at least 18 years old.');
        }
    }

    // Partner age range validation
    const ageMin = parseInt(document.getElementById('partnerAgeMin').value, 10);
    const ageMax = parseInt(document.getElementById('partnerAgeMax').value, 10);
    if (document.getElementById('partnerAgeMin').value && document.getElementById('partnerAgeMax').value) {
        if (!isNaN(ageMin) && !isNaN(ageMax) && ageMin > ageMax) {
            document.getElementById('err-partnerAge').textContent = 'Min age cannot be greater than max age.';
            errors.push('Partner Age Range');
        }
    }

    // Mandatory media
    if (!mediaState.profilePic) {
        errors.push('Profile Photo');
        setMediaError('profilePic', 'A profile photo is required.');
    }
    if (!mediaState.biodata) {
        errors.push('Biodata PDF');
        setMediaError('biodata', 'A biodata PDF is required.');
    }

    return errors;
}

function setFieldError(id, message) {
    const errEl  = document.getElementById(`err-${id}`);
    const grpEl  = document.getElementById(`grp-${id}`);
    if (errEl) errEl.textContent = message;
    if (grpEl) grpEl.classList.add('has-error');

    // Also mark section nav dot red
    MANDATORY_FIELDS.forEach(f => {
        if (f.id === id) {
            const dot = document.getElementById(`dot-${f.section}`);
            if (dot) dot.classList.add('error');
        }
    });
}

function setMediaError(key, message) {
    const errEl = document.getElementById(`err-${key}`);
    const box   = document.getElementById(key === 'profilePic' ? 'photoPreviewBox' : 'biodataPreviewBox');
    if (errEl) errEl.textContent = message;
    if (box)   box.classList.add('error-state');
}

function clearFieldError(id) {
    const errEl = document.getElementById(`err-${id}`);
    const grpEl = document.getElementById(`grp-${id}`);
    if (errEl) errEl.textContent = '';
    if (grpEl) grpEl.classList.remove('has-error');
}

function clearAllErrors() {
    document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
    document.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
    document.querySelectorAll('.error-state').forEach(el => el.classList.remove('error-state'));
    document.querySelectorAll('.nav-dot').forEach(d => d.classList.remove('error'));
    hideBanner();
}

/* ════════════════════════════════════════════════════════════
   BUILD PATCH PAYLOAD
   ════════════════════════════════════════════════════════════ */
function buildPatch() {
    return {
        gender:           document.getElementById('gender').value          || null,
        dob:              document.getElementById('dob').value             || null,
        maritalStatus:    document.getElementById('maritalStatus').value   || null,
        height:           document.getElementById('height').value          || null,
        weight:           document.getElementById('weight').value          || null,
        religion:         document.getElementById('religion').value        || null,
        location:         document.getElementById('location').value.trim() || null,
        education:        document.getElementById('education').value       || null,
        profession:       document.getElementById('profession').value.trim() || null,
        income:           document.getElementById('income').value          || null,
        lifestyle:        document.getElementById('lifestyle').value       || null,
        diet:             document.getElementById('diet').value            || null,
        motherTongue:     document.getElementById('motherTongue').value    || null,
        interests:        collectCheckboxGroup('interests')                || null,
        languages:        collectCheckboxGroup('knownLanguages')           || null,
        partnerAgeMin:    document.getElementById('partnerAgeMin').value   || null,
        partnerAgeMax:    document.getElementById('partnerAgeMax').value   || null,
        partnerReligion:  document.getElementById('partnerReligion').value || null,
        partnerEducation: document.getElementById('partnerEducation').value || null,
        partnerLocation:  document.getElementById('partnerLocation').value.trim() || null,
    };
}

/* ════════════════════════════════════════════════════════════
   FORM SUBMIT  (Save & Complete Profile)
   ════════════════════════════════════════════════════════════ */
async function onFormSubmit(e) {
    e.preventDefault();

    const errors = validateForm();
    if (errors.length > 0) {
        showBanner(`Please fill in the following required fields: ${errors.slice(0, 4).join(', ')}${errors.length > 4 ? ` and ${errors.length - 4} more` : ''}.`);
        // Scroll to first error
        const firstError = document.querySelector('.has-error, .error-state');
        if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    showLoading('Saving your profile…');

    try {
        const patch = buildPatch();
        await Api.request('/profile', { method: 'PATCH', body: patch });
        // Refresh from server
        const data = await Api.request('/me');
        UserSession.setUser(data.user);
        updateProgress();
        hideLoading();
        showToast('🎉 Profile saved successfully!', 'success');
        // Redirect to dashboard after a short delay
        setTimeout(() => { window.location.href = 'dashboard.html'; }, 1800);
    } catch (err) {
        hideLoading();
        showBanner(err.message || 'Failed to save profile. Please try again.');
        showToast(err.message || 'Save failed.', 'error');
    }
}

/* ════════════════════════════════════════════════════════════
   SAVE DRAFT  (no validation, just saves what's filled)
   ════════════════════════════════════════════════════════════ */
async function onSaveDraft() {
    showLoading('Saving draft…');
    try {
        const patch = buildPatch();
        await Api.request('/profile', { method: 'PATCH', body: patch });
        const data = await Api.request('/me');
        UserSession.setUser(data.user);
        updateProgress();
        hideLoading();
        showToast('Draft saved!', 'success');
    } catch (err) {
        hideLoading();
        showToast(err.message || 'Could not save draft.', 'error');
    }
}

/* ════════════════════════════════════════════════════════════
   SINGLE-FIELD AUTO-PATCH HELPER
   ════════════════════════════════════════════════════════════ */
async function patchProfile(partialPatch, successMsg) {
    try {
        await Api.request('/profile', { method: 'PATCH', body: partialPatch });
        const data = await Api.request('/me');
        UserSession.setUser(data.user);
        if (successMsg) showToast(successMsg, 'success');
    } catch (err) {
        showToast(err.message || 'Could not save.', 'error');
    }
}

/* ════════════════════════════════════════════════════════════
   UI HELPERS
   ════════════════════════════════════════════════════════════ */
function showBanner(msg) {
    const banner = document.getElementById('errorBanner');
    const text   = document.getElementById('errorBannerText');
    if (!banner || !text) return;
    text.textContent = msg;
    banner.style.display = 'flex';
    banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideBanner() {
    const banner = document.getElementById('errorBanner');
    if (banner) banner.style.display = 'none';
}

function showLoading(msg) {
    const overlay = document.getElementById('loadingOverlay');
    const txt     = document.getElementById('loadingText');
    if (overlay) overlay.style.display = 'flex';
    if (txt && msg) txt.textContent = msg;

    const btn = document.getElementById('submitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
}

function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.style.display = 'none';

    const btn = document.getElementById('submitBtn');
    if (btn) { btn.disabled = false; btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="20 6 9 17 4 12"/></svg> Save &amp; Complete Profile`; }
}
