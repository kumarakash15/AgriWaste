document.addEventListener('DOMContentLoaded', () => {
    // ----------------- Tabs & Features Scroll -----------------
    const farmerBtn = document.querySelector('.btn-farmer');
    const buyerBtn = document.querySelector('.btn-buyer');

    const farmerTabButton = document.getElementById('farmer-tab');
    const buyerTabButton = document.getElementById('buyer-tab');
    const featuresSection = document.getElementById('features');

    farmerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const farmerTab = new bootstrap.Tab(farmerTabButton);
        farmerTab.show();
        featuresSection.scrollIntoView({ behavior: 'smooth' });
    });

    buyerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const buyerTab = new bootstrap.Tab(buyerTabButton);
        buyerTab.show();
        featuresSection.scrollIntoView({ behavior: 'smooth' });
    });

    // ----------------- Chatbot -----------------
    const chatbotButton = document.getElementById("chatbotButton");
    const chatbotPopup = document.getElementById("chatbotPopup");
    const closeChat = document.getElementById("closeChat");
    const sendBtn = document.getElementById("sendBtn");
    const userInput = document.getElementById("userInput");
    const chatBody = document.getElementById("chatBody");

    // Open chatbot popup
    chatbotButton.addEventListener("click", () => {
        chatbotPopup.style.display = "flex";
        userInput.focus();
    });

    // Close chatbot popup
    closeChat.addEventListener("click", () => {
        chatbotPopup.style.display = "none";
    });

    // Send message on button click
    sendBtn.addEventListener("click", sendMessage);

    // Send message on Enter key
    userInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") sendMessage();
    });

    async function sendMessage() {
        const message = userInput.value.trim();
        if (!message) return;

        // Add user message to chat
        const userMsg = document.createElement("p");
        userMsg.classList.add("user-message");
        userMsg.innerHTML = `<strong>You:</strong> ${message}`;
        chatBody.appendChild(userMsg);
        userInput.value = "";
        chatBody.scrollTop = chatBody.scrollHeight;

        // Add bot typing placeholder
        const botMsg = document.createElement("p");
        botMsg.classList.add("bot-message");
        botMsg.innerHTML = "<strong>AgriBot:</strong> ...typing...";
        chatBody.appendChild(botMsg);
        chatBody.scrollTop = chatBody.scrollHeight;

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message }),
            });

            const data = await res.json();

            botMsg.innerHTML = `<strong>AgriBot:</strong> ${data.reply || "Sorry, I couldn’t understand that."}`;
        } catch (error) {
            console.error("Chatbot fetch error:", error);
            botMsg.innerHTML = "<strong>AgriBot:</strong> Sorry, I couldn’t connect right now.";
        }
        chatBody.scrollTop = chatBody.scrollHeight;
    }
});
