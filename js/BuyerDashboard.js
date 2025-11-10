// ------------------ Navigation ------------------
function showFeature(featureName) {
    document.querySelectorAll('.content-section').forEach(section => section.classList.remove('active'));
    const section = document.getElementById(featureName);
    if (section) section.classList.add('active');

    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    const clickedItem = document.querySelector(`.nav-item[onclick="showFeature('${featureName}')"]`);
    if (clickedItem) clickedItem.classList.add('active');
}

// ------------------ Notifications ------------------
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

// ------------------ Charts ------------------
function initCharts() {
    const wasteTypeCanvas = document.getElementById('wasteTypeChart');
    const purchaseTrendCanvas = document.getElementById('purchaseTrendChart');

    if (wasteTypeCanvas) {
        new Chart(wasteTypeCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Rice Straw', 'Banana Peels', 'Crop Residue', 'Animal Manure', 'Plastic'],
                datasets: [{
                    data: [35, 20, 25, 15, 5],
                    backgroundColor: [
                        'rgba(46, 125, 50, 0.8)',
                        'rgba(139, 195, 74, 0.8)',
                        'rgba(255, 193, 7, 0.8)',
                        'rgba(102, 187, 106, 0.8)',
                        'rgba(239, 83, 80, 0.8)'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#333' } } }
            }
        });
    }

    if (purchaseTrendCanvas) {
        new Chart(purchaseTrendCanvas, {
            type: 'line',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                datasets: [{
                    label: 'Waste Purchased (tons)',
                    data: [5, 7, 6, 8, 7, 9],
                    borderColor: 'rgba(46, 125, 50, 1)',
                    backgroundColor: 'rgba(46, 125, 50, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: '#2E7D32'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#333' } } },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#333' } },
                    y: { beginAtZero: true, ticks: { color: '#333' } }
                }
            }
        });
    }
}

// ------------------ Marketplace ------------------
async function loadMarketplace() {
    const grid = document.getElementById("marketplaceGrid");
    if (!grid) return;

    try {
        const res = await fetch("/api/marketplace");
        if (!res.ok) throw new Error("Failed to fetch marketplace data");
        const wasteList = await res.json();

        grid.innerHTML = "";

        if (!wasteList.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.textContent = "No waste entries available.";
            emptyMessage.style.textAlign = "center";
            emptyMessage.style.fontSize = "18px";
            emptyMessage.style.color = "#555";
            grid.appendChild(emptyMessage);
            return;
        }

        wasteList.forEach(waste => {
            const card = document.createElement("div");
            card.className = "buyer-card";

            const highestOfferText = waste.highest_offer && waste.highest_offer > 0
                ? `<p><strong>Highest Offer:</strong> ₹${waste.highest_offer}</p>`
                : `<p style="color:#777;">No offers yet</p>`;

            card.innerHTML = `
                <img src="${waste.image ? 'data:image/jpeg;base64,' + waste.image : '/style/default-waste.jpg'}" 
                     alt="${waste.waste_type}" 
                     style="width:300px; height:300px; object-fit:cover; border-radius:10px; margin-bottom:10px;">
                <h3>${waste.waste_type}</h3>
                <p><strong>Available Quantity:</strong> ${waste.quantity} ${waste.unit}</p>
                <p><strong>Price Range:</strong> ₹${waste.min_amount} - ₹${waste.max_amount}</p>
                <p><strong>Farmer:</strong> ${waste.farmer_name || 'N/A'} | 📞 ${waste.farmer_phone || 'N/A'}</p>
                ${highestOfferText}
                <div class="offer-container">
                    <input type="number" min="0" placeholder="Enter your offer" class="offer-input" id="offer-${waste.waste_id}" />
                    <button class="btn-offer" id="btn-${waste.waste_id}" onclick="submitOffer('${waste.waste_id}','${waste.min_amount}','${waste.max_amount}')">Submit Offer</button>
                    <span class="offer-status" id="status-${waste.waste_id}" style="margin-left:10px;"></span>
                </div>
            `;
            grid.appendChild(card);
        });
    } catch (error) {
        console.error("Error loading marketplace:", error);
        showNotification("Failed to load marketplace!", "error");
    }
}

async function submitOffer(waste_id, min_amount, max_amount) {
    const input = document.getElementById(`offer-${waste_id}`);
    const button = document.getElementById(`btn-${waste_id}`);
    const status = document.getElementById(`status-${waste_id}`);
    const offer_amount = parseFloat(input.value);

    if (!offer_amount || offer_amount <= 0) {
        showNotification("Please enter a valid offer amount!", "error");
        return;
    }
    if (offer_amount < parseFloat(min_amount) || offer_amount > parseFloat(max_amount)) {
        showNotification(`Offer must be between ₹${min_amount} and ₹${max_amount}`, "error");
        return;
    }

    try {
        const res = await fetch("/api/offer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ waste_id, offer_amount })
        });

        const data = await res.json();

        if (res.ok) {
            showNotification(data.message || "Offer submitted successfully!");
            input.style.display = 'none';
            button.style.display = 'none';
            status.textContent = `Offer: ₹${offer_amount} | Status: Pending`;
            status.style.fontWeight = 'bold';
            status.style.color = '#2E7D32';
        } else {
            showNotification(data.message || "Error submitting offer", "error");
        }
    } catch (error) {
        console.error("Error submitting offer:", error);
        showNotification("Server error submitting offer!", "error");
    }
}

// ------------------ Socket.IO for Real-time Updates ------------------
const socket = io();
socket.on("marketplaceUpdate", () => {
    console.log("🔁 Marketplace updated, reloading data...");
    loadMarketplace();
});

// ------------------ Initialization ------------------
document.addEventListener('DOMContentLoaded', () => {
    initCharts();
    loadMarketplace();
    setInterval(loadMarketplace, 30000); // Auto-refresh every 30 seconds
});

// ------------------ Chatbot ------------------
const chatbotButton = document.getElementById("chatbotButton");
const chatbotPopup = document.getElementById("chatbotPopup");
const closeChat = document.getElementById("closeChat");
const sendBtn = document.getElementById("sendBtn");
const userInput = document.getElementById("userInput");
const chatBody = document.getElementById("chatBody");

chatbotButton.addEventListener("click", () => {
    chatbotPopup.style.display = "flex";
    userInput.focus();
});

closeChat.addEventListener("click", () => {
    chatbotPopup.style.display = "none";
});

sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", e => {
    if (e.key === "Enter") sendMessage();
});

async function sendMessage() {
    const message = userInput.value.trim();
    if (!message) return;

    const userMsg = document.createElement("p");
    userMsg.classList.add("user-message");
    userMsg.innerHTML = `<strong>You:</strong> ${message}`;
    chatBody.appendChild(userMsg);
    userInput.value = "";
    chatBody.scrollTop = chatBody.scrollHeight;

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
