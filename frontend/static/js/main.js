// Main JavaScript - Shared utilities and functions

// User session management
const UserSession = {
    getUser: function() {
        const user = localStorage.getItem('currentUser');
        return user ? JSON.parse(user) : null;
    },
    
    setUser: function(userData) {
        localStorage.setItem('currentUser', JSON.stringify(userData));
    },
    
    clearUser: function() {
        localStorage.removeItem('currentUser');
    },

    getToken: function() {
        return localStorage.getItem('accessToken');
    },

    setToken: function(token) {
        localStorage.setItem('accessToken', token);
    },

    clearToken: function() {
        localStorage.removeItem('accessToken');
    },
    
    isLoggedIn: function() {
        return this.getUser() !== null;
    },
    
    getProfileCompletion: function() {
        const user = this.getUser();
        if (!user) return 0;

        // If profile.js already computed it, use that
        if (user.profile && user.profile._completionPercent !== undefined) {
            return user.profile._completionPercent;
        }

        if (!user.profile) return 0;

        const profile = user.profile;
        // Mandatory fields only — video is OPTIONAL and NOT counted
        const mandatoryFields = [
            'gender', 'dob', 'maritalStatus', 'height', 'religion',
            'location', 'education', 'profession', 'motherTongue',
            'profilePic', 'biodata'
        ];

        let completed = 0;
        mandatoryFields.forEach(field => {
            if (profile[field] && profile[field] !== '') {
                completed++;
            }
        });

        return Math.round((completed / mandatoryFields.length) * 100);
    }
};

// Profile completion circle
function updateProfileCircle() {
    const percentage = UserSession.getProfileCompletion();
    const circle = document.querySelector('.progress-circle');
    const percentageText = document.querySelector('.progress-percentage');
    
    if (circle && percentageText) {
        const circumference = 2 * Math.PI * 18;
        const offset = circumference - (percentage / 100) * circumference;
        circle.style.strokeDasharray = circumference;
        circle.style.strokeDashoffset = offset;
        percentageText.textContent = percentage + '%';
    }
}

// Check if profile is complete on dashboard load
function checkProfileCompletion() {
    // Disabled: don't force users to complete profile on login/signup.
    return;
}

// Close modal
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
    }
}

// Navigate to profile
function goToProfile() {
    window.location.href = 'profile.html';
}

// Logout functionality
function logout() {
    UserSession.clearUser();
    UserSession.clearToken();
    window.location.href = 'login.html';
}

// Protect authenticated pages
function requireAuth() {
    if (!UserSession.isLoggedIn()) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// Format date
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-IN', options);
}

// Calculate age from DOB
function calculateAge(dob) {
    const today = new Date();
    const birthDate = new Date(dob);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

// Show toast notification
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 300);
    }, 3000);
}

// Validate email
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Validate phone number
function isValidPhone(phone) {
    const phoneRegex = /^[6-9]\d{9}$/;
    return phoneRegex.test(phone);
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Initialize navigation active state
function initNavigation() {
    const currentPage = window.location.pathname.split('/').pop().replace('.html', '');
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        const href = link.getAttribute('href').replace('.html', '');
        if (href === currentPage || (currentPage === '' && href === 'dashboard')) {
            link.classList.add('active');
        }
    });
}

// Mobile menu toggle
function toggleMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('mobile-open');
    }
}

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', function() {
    initNavigation();
    
    // Add mobile menu button click handler
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', toggleMobileMenu);
    }
    
    // Close sidebar on link click (mobile)
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            const sidebar = document.querySelector('.sidebar');
            if (sidebar && window.innerWidth <= 768) {
                sidebar.classList.remove('mobile-open');
            }
        });
    });
});
