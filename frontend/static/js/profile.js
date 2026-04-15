// Profile Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    initProfileForm();
    refreshFromServer().then(loadProfileData);
    initFileUploads();
    initTabNavigation();
});

async function refreshFromServer() {
    try {
        const me = await Api.request('/me');
        UserSession.setUser(me.user);
    } catch (e) {
        // Token expired or invalid
        logout();
    }
}

function initTabNavigation() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
}

function loadProfileData() {
    const user = UserSession.getUser();
    if (!user) return;
    
    // Load basic info
    document.getElementById('fullName').value = user.fullName || '';
    document.getElementById('email').value = user.email || '';
    document.getElementById('phone').value = user.phone || '';
    
    // Load profile data
    if (user.profile) {
        const profile = user.profile;
        
        // Personal info
        if (profile.gender) document.getElementById('gender').value = profile.gender;
        if (profile.dob) document.getElementById('dob').value = profile.dob;
        if (profile.height) document.getElementById('height').value = profile.height;
        if (profile.weight) document.getElementById('weight').value = profile.weight;
        if (profile.religion) document.getElementById('religion').value = profile.religion;
        if (profile.location) document.getElementById('location').value = profile.location;
        
        // Education & career
        if (profile.education) document.getElementById('education').value = profile.education;
        if (profile.profession) document.getElementById('profession').value = profile.profession;
        if (profile.income) document.getElementById('income').value = profile.income;
        
        // Lifestyle
        if (profile.interests) document.getElementById('interests').value = profile.interests;
        if (profile.lifestyle) document.getElementById('lifestyle').value = profile.lifestyle;
        if (profile.motherTongue) document.getElementById('motherTongue').value = profile.motherTongue;
        if (profile.languages) document.getElementById('languages').value = profile.languages;
        
        // Partner preferences
        if (profile.partnerAgeMin) document.getElementById('partnerAgeMin').value = profile.partnerAgeMin;
        if (profile.partnerAgeMax) document.getElementById('partnerAgeMax').value = profile.partnerAgeMax;
        if (profile.partnerReligion) document.getElementById('partnerReligion').value = profile.partnerReligion;
        if (profile.partnerEducation) document.getElementById('partnerEducation').value = profile.partnerEducation;
        if (profile.partnerLocation) document.getElementById('partnerLocation').value = profile.partnerLocation;
        
        // Profile picture preview
        if (profile.profilePic) {
            const preview = document.querySelector('.profile-pic-preview img');
            if (preview) {
                preview.src = profile.profilePic;
            }
        }
        
        // Biodata preview
        if (profile.biodata) {
            const biodataName = document.querySelector('.biodata-filename');
            if (biodataName) {
                biodataName.textContent = 'Biodata uploaded';
            }
        }
        
        // Video preview
        if (profile.video) {
            const videoPreview = document.querySelector('.video-preview');
            if (videoPreview) {
                videoPreview.innerHTML = '<p>Video uploaded for identity verification</p>';
            }
        }
    }
    
    // Update profile completion
    updateProfileProgress();
}

function initFileUploads() {
    // Profile picture upload
    const profilePicInput = document.getElementById('profilePic');
    if (profilePicInput) {
        profilePicInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                if (!file.type.startsWith('image/')) {
                    showToast('Please select an image file', 'error');
                    return;
                }
                
                if (file.size > 5 * 1024 * 1024) {
                    showToast('Image must be less than 5MB', 'error');
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = async function(e) {
                    const preview = document.querySelector('.profile-pic-preview img');
                    if (preview) {
                        preview.src = e.target.result;
                    }
                    
                    try {
                        await Api.request('/profile', {
                            method: 'PATCH',
                            body: { profilePic: e.target.result }
                        });
                        await refreshFromServer();
                        updateProfileProgress();
                        showToast('Profile picture uploaded!', 'success');
                    } catch (err) {
                        showToast(err.message || 'Upload failed', 'error');
                    }
                };
                reader.readAsDataURL(file);
            }
        });
    }
    
    // Biodata upload
    const biodataInput = document.getElementById('biodata');
    if (biodataInput) {
        biodataInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                if (file.type !== 'application/pdf') {
                    showToast('Please upload a PDF file', 'error');
                    return;
                }
                
                if (file.size > 10 * 1024 * 1024) {
                    showToast('PDF must be less than 10MB', 'error');
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = async function(e) {
                    const biodataName = document.querySelector('.biodata-filename');
                    if (biodataName) {
                        biodataName.textContent = file.name;
                    }
                    
                    try {
                        await Api.request('/profile', {
                            method: 'PATCH',
                            body: { biodata: e.target.result, biodataName: file.name }
                        });
                        await refreshFromServer();
                        updateProfileProgress();
                        showToast('Biodata uploaded!', 'success');
                    } catch (err) {
                        showToast(err.message || 'Upload failed', 'error');
                    }
                };
                reader.readAsDataURL(file);
            }
        });
    }
    
    // Video upload
    const videoInput = document.getElementById('video');
    if (videoInput) {
        videoInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                if (!file.type.startsWith('video/')) {
                    showToast('Please upload a video file', 'error');
                    return;
                }
                
                if (file.size > 50 * 1024 * 1024) {
                    showToast('Video must be less than 50MB', 'error');
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = async function(e) {
                    const videoPreview = document.querySelector('.video-preview');
                    if (videoPreview) {
                        videoPreview.innerHTML = `
                            <video controls width="100%">
                                <source src="${e.target.result}" type="${file.type}">
                            </video>
                        `;
                    }
                    
                    try {
                        await Api.request('/profile', {
                            method: 'PATCH',
                            body: { video: e.target.result }
                        });
                        await refreshFromServer();
                        updateProfileProgress();
                        showToast('Video uploaded for identity verification!', 'success');
                    } catch (err) {
                        showToast(err.message || 'Upload failed', 'error');
                    }
                };
                reader.readAsDataURL(file);
            }
        });
    }
}

function initProfileForm() {
    const profileForm = document.getElementById('profileForm');
    if (!profileForm) return;
    
    profileForm.addEventListener('submit', function(e) {
        e.preventDefault();
        saveProfile();
    });
    
    // Auto-save on input change
    const inputs = profileForm.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
        input.addEventListener('change', debounce(function() {
            // Don't auto-save file inputs
            if (input.type !== 'file') {
                saveFieldValue(input.id, input.value);
            }
        }, 500));
    });
}

function saveFieldValue(fieldId, value) {
    // Map field IDs to profile properties
    const fieldMap = {
        'gender': 'gender',
        'dob': 'dob',
        'height': 'height',
        'weight': 'weight',
        'religion': 'religion',
        'location': 'location',
        'education': 'education',
        'profession': 'profession',
        'income': 'income',
        'interests': 'interests',
        'lifestyle': 'lifestyle',
        'motherTongue': 'motherTongue',
        'languages': 'languages',
        'partnerAgeMin': 'partnerAgeMin',
        'partnerAgeMax': 'partnerAgeMax',
        'partnerReligion': 'partnerReligion',
        'partnerEducation': 'partnerEducation',
        'partnerLocation': 'partnerLocation'
    };
    
    if (fieldMap[fieldId]) {
        Api.request('/profile', {
            method: 'PATCH',
            body: { [fieldMap[fieldId]]: value }
        }).then(async () => {
            await refreshFromServer();
            updateProfileProgress();
        }).catch(() => {});
    }
}

function saveProfile() {
    const patch = {
        gender: document.getElementById('gender').value,
        dob: document.getElementById('dob').value,
        height: document.getElementById('height').value,
        weight: document.getElementById('weight').value,
        religion: document.getElementById('religion').value,
        location: document.getElementById('location').value,
        education: document.getElementById('education').value,
        profession: document.getElementById('profession').value,
        income: document.getElementById('income').value,
        interests: document.getElementById('interests').value,
        lifestyle: document.getElementById('lifestyle').value,
        motherTongue: document.getElementById('motherTongue').value,
        languages: document.getElementById('languages').value,
        partnerAgeMin: document.getElementById('partnerAgeMin').value,
        partnerAgeMax: document.getElementById('partnerAgeMax').value,
        partnerReligion: document.getElementById('partnerReligion').value,
        partnerEducation: document.getElementById('partnerEducation').value,
        partnerLocation: document.getElementById('partnerLocation').value,
    };
    
    Api.request('/profile', { method: 'PATCH', body: patch })
        .then(async () => {
            await refreshFromServer();
            updateProfileProgress();
            showToast('Profile saved successfully!', 'success');
        })
        .catch((err) => showToast(err.message || 'Save failed', 'error'));
}

function updateProfileProgress() {
    const percentage = UserSession.getProfileCompletion();
    
    // Update progress circle
    const progressCircle = document.querySelector('.profile-progress-circle');
    const progressText = document.querySelector('.profile-progress-text');
    
    if (progressCircle) {
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (percentage / 100) * circumference;
        progressCircle.style.strokeDasharray = circumference;
        progressCircle.style.strokeDashoffset = offset;
    }
    
    if (progressText) {
        progressText.textContent = percentage + '% Complete';
    }
    
    // Update completion status
    const statusBadge = document.querySelector('.completion-status');
    if (statusBadge) {
        if (percentage === 100) {
            statusBadge.textContent = 'Profile Complete';
            statusBadge.classList.add('complete');
        } else {
            statusBadge.textContent = 'Profile Incomplete';
            statusBadge.classList.remove('complete');
        }
    }
}
