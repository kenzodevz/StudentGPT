let messages = [];
let chatHistory = [];
let currentChatId = null;

function newChat() {
    messages = [];
    currentChatId = Date.now();
    chatHistory.unshift({
        id: currentChatId,
        title: "New Chat",
        messages: [],
        createdAt: new Date().toISOString()
    });
    document.getElementById("chatbox").innerHTML = "";
    saveChatHistory();
    renderChatHistory();
}

function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
}

async function sendMessage() {
    const input = document.getElementById("input");
    const userText = input.value.trim();
    if (!userText) return;

    messages.push({ role: "user", content: userText });
    addMessageToUI("user", userText);

    input.value = "";

    // Prepare streaming request
    const body = {
        model: "llama3.2",
        messages: messages,
        stream: true
    };

    const response = await fetch("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body),
    });

    // Create assistant message placeholder
    let assistantContent = "";
    const assistantElement = addMessageToUI("assistant", "");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter(line => line.trim());

        for (let line of lines) {
            try {
                const json = JSON.parse(line);
                if (json.message && json.message.content) {
                    assistantContent += json.message.content;
                    assistantElement.innerHTML = assistantContent;
                }
            } catch (e) {
                console.log("Parse error:", line);
            }
        }
    }

    messages.push({ role: "assistant", content: assistantContent });
    
    // Update chat history
    if (currentChatId && chatHistory.length > 0) {
        let chat = chatHistory.find(c => c.id === currentChatId);
        if (chat) {
            chat.messages = messages;
            // Update title with first user message
            if (!chat.title || chat.title === "New Chat") {
                chat.title = userText.substring(0, 40) + (userText.length > 40 ? "..." : "");
            }
        }
    }
    saveChatHistory();
    renderChatHistory();
}

function loadChat(chatId) {
    let chat = chatHistory.find(c => c.id === chatId);
    if (chat) {
        currentChatId = chatId;
        messages = [...chat.messages];
        document.getElementById("chatbox").innerHTML = "";
        
        for (let msg of messages) {
            addMessageToUI(msg.role, msg.content);
        }
        renderChatHistory();
    }
}

function deleteChat(chatId, event) {
    event.stopPropagation();
    
    if (confirm("Are you sure you want to delete this chat?")) {
        chatHistory = chatHistory.filter(c => c.id !== chatId);
        saveChatHistory();
        
        if (chatHistory.length === 0) {
            newChat();
        } else if (currentChatId === chatId) {
            loadChat(chatHistory[0].id);
        } else {
            renderChatHistory();
        }
    }
}

function saveChatHistory() {
    localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
}

function loadChatHistory() {
    const saved = localStorage.getItem("chatHistory");
    if (saved) {
        try {
            chatHistory = JSON.parse(saved);
        } catch (e) {
            console.error("Error loading chat history:", e);
            chatHistory = [];
        }
    }
    if (chatHistory.length === 0) {
        newChat();
    } else {
        currentChatId = chatHistory[0].id;
        messages = chatHistory[0].messages || [];
        renderChatHistory();
    }
}

function renderChatHistory() {
    const historyDiv = document.getElementById("chatHistory");
    historyDiv.innerHTML = "";
    
    if (chatHistory.length === 0) {
        historyDiv.innerHTML = '<p style="color: #9ca3af; text-align: center; padding: 20px; font-size: 12px;">No chats yet</p>';
        return;
    }
    
    for (let chat of chatHistory) {
        const item = document.createElement("div");
        item.className = `history-item ${chat.id === currentChatId ? 'active' : ''}`;
        
        const titleSpan = document.createElement("span");
        titleSpan.textContent = chat.title;
        titleSpan.style.flex = "1";
        titleSpan.onclick = () => loadChat(chat.id);
        
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "×";
        deleteBtn.className = "delete-btn";
        deleteBtn.title = "Delete chat";
        deleteBtn.onclick = (e) => deleteChat(chat.id, e);
        
        item.appendChild(titleSpan);
        item.appendChild(deleteBtn);
        historyDiv.appendChild(item);
    }
}

function addMessageToUI(role, content) {
    const chatbox = document.getElementById("chatbox");

    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${role}`;
    
    const contentDiv = document.createElement("div");
    contentDiv.innerHTML = content || "";
    
    messageDiv.appendChild(contentDiv);
    chatbox.appendChild(messageDiv);
    chatbox.scrollTop = chatbox.scrollHeight; // auto-scroll

    return contentDiv;
}

// Initialize on load
window.addEventListener("load", () => {
    loadChatHistory();
    loadMembers();
});

/* ---------------- Members: add / remove / render ---------------- */
let members = [];

function loadMembers() {
    const saved = localStorage.getItem("members");
    if (saved) {
        try {
            members = JSON.parse(saved);
        } catch (e) {
            console.error("Error loading members:", e);
            members = [];
        }
    }
    renderMembers();
}

function saveMembers() {
    localStorage.setItem("members", JSON.stringify(members));
}

function renderMembers() {
    const list = document.getElementById("membersList");
    if (!list) return;
    list.innerHTML = "";
    if (members.length === 0) {
        const p = document.createElement('div');
        p.style.color = '#9ca3af';
        p.style.fontSize = '13px';
        p.style.padding = '8px';
        p.textContent = 'No members yet';
        list.appendChild(p);
        return;
    }
    for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const el = document.createElement('div');
        el.className = 'member-item';
        const name = document.createElement('span');
        name.textContent = m.name;
        const remove = document.createElement('button');
        remove.className = 'remove-member';
        remove.textContent = '×';
        remove.title = 'Remove member';
        remove.onclick = (e) => { e.stopPropagation(); removeMember(i); };
        el.appendChild(name);
        el.appendChild(remove);
        list.appendChild(el);
    }
}

function openAddMemberModal() {
    // simple prompt for now
    const name = prompt('Enter member name:');
    if (name && name.trim()) {
        addMember(name.trim());
        showThankYouPopup('Thank you, ' + name.trim() + '!');
    }
}

function addMember(name) {
    members.unshift({ name, createdAt: new Date().toISOString() });
    saveMembers();
    renderMembers();
}

function removeMember(index) {
    if (!confirm('Remove this member?')) return;
    members.splice(index, 1);
    saveMembers();
    renderMembers();
}

/* Center popup (thank you) */
function showThankYouPopup(message) {
    const modal = document.getElementById('thankyouModal');
    const text = document.getElementById('thankyouText');
    if (!modal || !text) return;
    text.textContent = message || 'Thank you';
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    // auto-hide after 2 seconds
    setTimeout(() => hideThankYouPopup(), 2000);
}

function hideThankYouPopup() {
    const modal = document.getElementById('thankyouModal');
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
}

function showMembers() {
    const members = ["Mark Benson Operiano", "Bob", "Charlie", "Diana"];
    alert("Group Members:\n" + members.join("\n"));
}