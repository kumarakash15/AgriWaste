document.addEventListener('DOMContentLoaded', () => {
    function initMap(mapId, textId, latInput, lngInput) {
        const map = L.map(mapId).setView([20.2961, 85.8245], 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        let marker;
        map.on('click', (e) => {
            if (marker) map.removeLayer(marker);
            marker = L.marker(e.latlng).addTo(map);
            document.getElementById(latInput).value = e.latlng.lat;
            document.getElementById(lngInput).value = e.latlng.lng;
            document.getElementById(textId).textContent = `Lat: ${e.latlng.lat.toFixed(4)}, Lng: ${e.latlng.lng.toFixed(4)}`;
        });

        return map;
    }

    const farmerMap = initMap('farmerMap', 'farmerLocationText', 'farmerLat', 'farmerLng');
    const buyerMap = initMap('buyerMap', 'buyerLocationText', 'buyerLat', 'buyerLng');

    document.getElementById('farmerLocateBtn').addEventListener('click', () => {
        navigator.geolocation.getCurrentPosition((pos) => {
            const latlng = [pos.coords.latitude, pos.coords.longitude];
            farmerMap.setView(latlng, 13);
            L.marker(latlng).addTo(farmerMap);
            document.getElementById('farmerLat').value = latlng[0];
            document.getElementById('farmerLng').value = latlng[1];
            document.getElementById('farmerLocationText').textContent = `Lat: ${latlng[0].toFixed(4)}, Lng: ${latlng[1].toFixed(4)}`;
        });
    });

    document.getElementById('buyerLocateBtn').addEventListener('click', () => {
        navigator.geolocation.getCurrentPosition((pos) => {
            const latlng = [pos.coords.latitude, pos.coords.longitude];
            buyerMap.setView(latlng, 13);
            L.marker(latlng).addTo(buyerMap);
            document.getElementById('buyerLat').value = latlng[0];
            document.getElementById('buyerLng').value = latlng[1];
            document.getElementById('buyerLocationText').textContent = `Lat: ${latlng[0].toFixed(4)}, Lng: ${latlng[1].toFixed(4)}`;
        });
    });
});

document.getElementById("farmerRegisterForm").addEventListener("submit", function (e) {
    const password = document.getElementById("farmerPassword").value;
    const confirmPassword = document.getElementById("farmerConfirmPassword").value;

    if (password !== confirmPassword) {
        e.preventDefault();
        alert("Password and Confirm Password do not match!");
        return false;
    }
});

document.getElementById("buyerRegisterForm").addEventListener("submit", function (e) {
    const password = document.getElementById("buyerPassword").value;
    const confirmPassword = document.getElementById("buyerConfirmPassword").value;

    if (password !== confirmPassword) {
        e.preventDefault();
        alert("Password and Confirm Password do not match!");
        return false;
    }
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