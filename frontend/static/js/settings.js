// Settings Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    initSettings();
    refreshFromServer().then(loadSettings);
    initAccountSettings();
});

async function refreshFromServer() {
    try {
        const me = await Api.request('/me');
        UserSession.setUser(me.user);
    } catch (e) {
        logout();
    }
}

function initSettings() {
    // Settings navigation
    const settingsNavItems = document.querySelectorAll('.settings-nav-item');
    const settingsSections = document.querySelectorAll('.settings-section');
    
    settingsNavItems.forEach(item => {
        item.addEventListener('click', function() {
            const section = this.dataset.section;
            
            settingsNavItems.forEach(nav => nav.classList.remove('active'));
            settingsSections.forEach(sec => sec.classList.remove('active'));
            
            this.classList.add('active');
            document.getElementById(section).classList.add('active');
        });
    });
    
    // Toggle switches
    const toggleSwitches = document.querySelectorAll('.toggle-switch input');
    toggleSwitches.forEach(toggle => {
        toggle.addEventListener('change', function() {
            saveSetting(this.id, this.checked);
        });
    });
}

function loadSettings() {
    const user = UserSession.getUser();
    if (!user) return;
    
    // Load user settings
    const settings = JSON.parse(localStorage.getItem('userSettings_' + user.id) || '{}');
    
    // Apply saved settings to toggles
    Object.keys(settings).forEach(key => {
        const toggle = document.getElementById(key);
        if (toggle && toggle.type === 'checkbox') {
            toggle.checked = settings[key];
        }
    });
    
    // Also populate account form fields if present
    const fullNameInput = document.getElementById('settingsFullName');
    const usernameInput = document.getElementById('settingsUsername');
    const emailInput = document.getElementById('settingsEmail');
    const phoneInput = document.getElementById('settingsPhone');
    if (fullNameInput) fullNameInput.value = user.fullName || '';
    if (usernameInput) usernameInput.value = user.username || '';
    if (emailInput) emailInput.value = user.email || '';
    if (phoneInput) phoneInput.value = user.phone || '';
}

function saveSetting(key, value) {
    const user = UserSession.getUser();
    if (!user) return;
    
    const settings = JSON.parse(localStorage.getItem('userSettings_' + user.id) || '{}');
    settings[key] = value;
    localStorage.setItem('userSettings_' + user.id, JSON.stringify(settings));
    
    showToast('Setting saved', 'success');
}

function initAccountSettings() {
    const changePasswordBtn = document.getElementById('changePasswordBtn');
    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', function() {
            changePassword();
        });
    }
    
    // Change email form
    const changeEmailForm = document.getElementById('changeEmailForm');
    if (changeEmailForm) {
        changeEmailForm.addEventListener('submit', function(e) {
            e.preventDefault();
            changeEmail();
        });
    }
    
    // Change phone form
    const changePhoneForm = document.getElementById('changePhoneForm');
    if (changePhoneForm) {
        changePhoneForm.addEventListener('submit', function(e) {
            e.preventDefault();
            changePhone();
        });
    }
    
    const accountForm = document.getElementById('accountForm');
    if (accountForm) {
        accountForm.addEventListener('submit', function(e) {
            e.preventDefault();
            saveAccountBasics();
        });
    }
}

async function changePassword() {
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmNewPassword = document.getElementById('confirmNewPassword').value;
    
    if (newPassword.length < 8) {
        showToast('New password must be at least 8 characters', 'error');
        return;
    }
    
    if (newPassword !== confirmNewPassword) {
        showToast('Passwords do not match', 'error');
        return;
    }

    try {
        await Api.request('/account/password', { method: 'POST', body: { currentPassword, newPassword } });
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmNewPassword').value = '';
        showToast('Password changed successfully', 'success');
    } catch (e) {
        showToast(e.message || 'Failed to change password', 'error');
    }
}

async function saveAccountBasics() {
    const fullName = document.getElementById('settingsFullName')?.value?.trim();
    const phone = document.getElementById('settingsPhone')?.value?.trim();
    const email = document.getElementById('settingsEmail')?.value?.trim();

    if (email && !isValidEmail(email)) {
        showToast('Please enter a valid email', 'error');
        return;
    }

    try {
        await Api.request('/account', { method: 'PATCH', body: { fullName, phone, email } });
        await refreshFromServer();
        showToast('Account updated', 'success');
    } catch (e) {
        showToast(e.message || 'Failed to update account', 'error');
    }
}

// Delete/deactivate flows are not wired in UI HTML for this version.

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
    }
}

// Download data
function downloadUserData() {
    const user = UserSession.getUser();
    const data = {
        personalInfo: {
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            username: user.username
        },
        profile: user.profile || {},
        createdAt: user.createdAt
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Data downloaded successfully', 'success');
}
