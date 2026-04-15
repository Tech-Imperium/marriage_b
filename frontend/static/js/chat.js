// Chat Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Require authentication
    if (!requireAuth()) return;
    
    initChat();
    initChatFromUrl();
});

let activeChatId = null;

function initChat() {
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendMessage');
    
    if (sendBtn) {
        sendBtn.addEventListener('click', function() {
            sendMessage();
        });
    }
    
    if (messageInput) {
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    }
}

function initChatFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get('chatId');
    if (chatId) {
        activeChatId = chatId;
        loadMessages();
    } else {
        showToast('Open chat from Requests page after accepting.', 'info');
    }
}

async function loadMessages() {
    const container = document.getElementById('chatMessages') || document.getElementById('messagesContainer');
    if (!container || !activeChatId) return;
    try {
        const res = await Api.request(`/chats/${encodeURIComponent(activeChatId)}/messages`);
        const me = UserSession.getUser();
        const myId = me && me.id;
        const msgs = res.messages || [];
        container.innerHTML = msgs.map(m => `
            <div class="message ${m.senderUserId === myId ? 'sent' : 'received'}">
                <div class="message-content">
                    <p>${m.text}</p>
                    <span class="message-time">${m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : ''}</span>
                </div>
            </div>
        `).join('');
        container.scrollTop = container.scrollHeight;
    } catch (e) {
        showToast(e.message || 'Failed to load messages', 'error');
    }
}

async function sendMessage() {
    const input = document.getElementById('messageInput');
    const text = input.value.trim();
    
    if (!text || !activeChatId) return;

    try {
        await Api.request(`/chats/${encodeURIComponent(activeChatId)}/messages`, {
            method: 'POST',
            body: { text }
        });
        input.value = '';
        await loadMessages();
    } catch (e) {
        showToast(e.message || 'Failed to send message', 'error');
    }
}
