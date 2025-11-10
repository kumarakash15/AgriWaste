// ----------------- Farmer Dashboard Script -----------------
document.addEventListener("DOMContentLoaded", () => {
    // -------------------- DOM Elements --------------------
    const navItems = document.querySelectorAll(".nav-item");
    const sections = document.querySelectorAll(".content-section");
    const marketplaceGrid = document.getElementById("marketplaceGrid");
    const farmerPointsEl = document.getElementById("farmerPoints");
    const farmerBadgesEl = document.getElementById("farmerBadges");
    const orderTableBody = document.querySelector("#orderTable tbody");
    const successfulSalesEl = document.querySelector(".stat-card .stat-value[data-stat='sales']");
    const totalEarningsEl = document.querySelector(".stat-card .stat-value[data-stat='earnings']");
    const leaderboardBody = document.getElementById("leaderboardBody");
    const addWasteSection = document.getElementById("add-waste");

    // -------------------- Message Box --------------------
    const messageBox = document.createElement("div");
    messageBox.id = "formMessage";
    Object.assign(messageBox.style, { margin: "10px 0", padding: "10px", borderRadius: "5px", display: "none" });
    if (addWasteSection) addWasteSection.prepend(messageBox);

    function showMessage(msg, type = "success") {
        messageBox.innerText = msg;
        messageBox.style.background = type === "success" ? "#d4edda" : "#f8d7da";
        messageBox.style.color = type === "success" ? "#155724" : "#721c24";
        messageBox.style.display = "block";
        clearTimeout(showMessage._timer);
        showMessage._timer = setTimeout(() => (messageBox.style.display = "none"), 3500);
    }

    // -------------------- Navigation --------------------
    sections.forEach(s => (s.style.display = "none"));
    const defaultSection = document.querySelector("#dashboard");
    if (defaultSection) defaultSection.style.display = "block";

    navItems.forEach(item => {
        item.addEventListener("click", e => {
            e.preventDefault();
            navItems.forEach(n => n.classList.remove("active"));
            item.classList.add("active");
            sections.forEach(sec => (sec.style.display = "none"));
            const target = document.querySelector(item.getAttribute("href"));
            if (target) target.style.display = "block";
        });
    });

    // -------------------- File Preview --------------------
    function setupFilePreview(boxId, inputId, previewId) {
        const box = document.getElementById(boxId);
        const input = document.getElementById(inputId);
        const preview = document.getElementById(previewId);
        if (!box || !input || !preview) return;

        box.addEventListener("click", () => input.click());
        input.addEventListener("change", function () {
            const file = this.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = e => preview.innerHTML = `<img src="${e.target.result}" class="img-fluid rounded"/>`;
                reader.readAsDataURL(file);
            } else preview.innerHTML = "";
        });
    }
    setupFilePreview("fileUploadBox", "wasteImage", "imagePreview");

    // -------------------- Render Single Offer --------------------
    function renderOfferCard(entry) {
        if (!entry.offer_amount || !entry.buyer_id) return `<p style='color:#666'>No offers yet.</p>`;

        const total = (Number(entry.offer_amount) * Number(entry.quantity)).toFixed(2);
        return `
            <div class="offer-card" style="border:1px solid #ddd; border-radius:6px; padding:6px; background:#f9f9f9;">
                <p><strong>Buyer:</strong> ${entry.buyer_name || "Buyer"}</p>
                <p><strong>Phone:</strong> ${entry.buyer_phone || "N/A"}</p>
                <p><strong>Offer/unit:</strong> ₹${Number(entry.offer_amount).toFixed(2)}</p>
                <p><strong>Total:</strong> ₹${total}</p>
                <p><strong>Status:</strong> <span id="offer-status-${entry.id}">${entry.status || "pending"}</span></p>
                <div style="display:flex; gap:6px; margin-top:4px;">
                    <button class="btn-accept" ${entry.status === "accepted" ? "disabled" : ""} data-wasteid="${entry.id}" data-action="accepted">Accept</button>
                    <button class="btn-reject" ${entry.status === "rejected" ? "disabled" : ""} data-wasteid="${entry.id}" data-action="rejected">Reject</button>
                </div>
            </div>`;
    }

    // -------------------- Marketplace Rendering --------------------
    function renderMarketplaceCard(entry) {
        if (!marketplaceGrid) return;

        const card = document.createElement("div");
        card.classList.add("marketplace-card");
        Object.assign(card.style, {
            border: "1px solid #ddd",
            borderRadius: "8px",
            padding: "15px",
            marginBottom: "15px",
            width: "320px",
            boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
            backgroundColor: "#fff",
            display: "flex",
            flexDirection: "column"
        });

        // Waste image
        const imagesHTML = entry.image
            ? `<img src="data:image/jpeg;base64,${entry.image}" style="height:150px; object-fit:cover; border-radius:6px; margin-bottom:8px;">`
            : `<div style="height:150px; background:#f1f1f1; display:flex; align-items:center; justify-content:center; color:#999; margin-bottom:8px; border-radius:6px;">No Image</div>`;

        card.innerHTML = `
            ${imagesHTML}
            <h5>${entry.waste_type}</h5>
            <p>Quantity: ${entry.quantity} ${entry.unit}</p>
            <p>Price Range: ₹${entry.min_amount} - ₹${entry.max_amount}</p>
            <p>Description: ${entry.description || "-"}</p>
            <hr>
            <h6>Current Buyer Offer</h6>
            ${renderOfferCard(entry)}
        `;

        card.addEventListener("click", e => {
            const target = e.target;
            if (target.matches(".btn-accept") || target.matches(".btn-reject")) {
                const wasteId = target.dataset.wasteid;
                const action = target.dataset.action;
                if (wasteId && action) updateOfferStatus(wasteId, action);
            }
        });

        marketplaceGrid.appendChild(card);
    }

    // -------------------- Fetch Farmer Waste + Offers --------------------
    async function fetchFarmerWaste() {
        try {
            const res = await fetch("/api/farmer-waste-with-offers");
            const data = await res.json();
            marketplaceGrid.innerHTML = "";

            if (!data || !data.marketplace || data.marketplace.length === 0) {
                marketplaceGrid.innerHTML = `<p style="color:#666">No waste or offers available yet.</p>`;
                return;
            }

            data.marketplace.forEach(entry => renderMarketplaceCard(entry));
        } catch (err) {
            console.error("Error fetching farmer waste:", err);
            marketplaceGrid.innerHTML = `<p style="color:red">Failed to load marketplace data.</p>`;
        }
    }

    // -------------------- Orders --------------------
    async function fetchOrders() {
        try {
            const res = await fetch("/api/farmer-waste-with-offers");
            const data = await res.json();
            orderTableBody.innerHTML = "";

            let totalEarnings = 0;
            let acceptedOrdersCount = 0;

            data.marketplace.forEach(waste => {
                const quantity = Number(waste.quantity) || 1;
                if (waste.offer_amount && waste.buyer_id && (waste.status || "").toLowerCase() === "accepted") {
                    const total = Number(waste.offer_amount) * quantity;
                    totalEarnings += total;
                    acceptedOrdersCount++;

                    const row = document.createElement("tr");
                    row.innerHTML = `
                        <td>${waste.waste_type}</td>
                        <td>${quantity}</td>
                        <td>₹${Number(waste.offer_amount).toFixed(2)}</td>
                        <td>₹${total.toFixed(2)}</td>
                        <td>${waste.buyer_name}</td>
                        <td>${waste.buyer_phone}</td>`;
                    orderTableBody.appendChild(row);
                }
            });

            if (successfulSalesEl) successfulSalesEl.innerText = acceptedOrdersCount;
            if (totalEarningsEl) totalEarningsEl.innerText = `₹${totalEarnings.toFixed(2)}`;
            if (farmerPointsEl) farmerPointsEl.innerText = 50;
        } catch (err) {
            console.error("Error fetching orders:", err);
        }
    }

    // -------------------- Leaderboard --------------------
    async function fetchLeaderboard() {
        try {
            if (!leaderboardBody) return;
            const res = await fetch("/api/leaderboard");
            const farmers = await res.json();
            leaderboardBody.innerHTML = farmers
                .map((f, i) => `<tr><td>${i + 1}</td><td>${f.name}</td><td>${f.points}</td></tr>`)
                .join("");
            if (farmerBadgesEl) farmerBadgesEl.innerText = farmers.length > 0 ? 1 : 0;
        } catch (err) {
            console.error("Error fetching leaderboard:", err);
        }
    }

    // -------------------- Add Waste Form --------------------
    const addWasteForm = document.getElementById("addWasteForm");
    if (addWasteForm) {
        addWasteForm.addEventListener("submit", e => {
            e.preventDefault();
            const formData = new FormData(addWasteForm);
            fetch("/addwaste", { method: "POST", body: formData })
                .then(res => res.json())
                .then(data => {
                    if (data?.message) showMessage(data.message, "success");
                    fetchFarmerWaste();
                    fetchOrders();
                    fetchLeaderboard();
                    addWasteForm.reset();
                    const imgPrev = document.getElementById("imagePreview");
                    if (imgPrev) imgPrev.innerHTML = "";
                })
                .catch(err => {
                    console.error(err);
                    showMessage("Error submitting the form", "error");
                });
        });
    }

    // -------------------- Update Offer Status --------------------
    window.updateOfferStatus = function (wasteId, newStatus) {
        fetch("/api/update-offer-status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ waste_id: wasteId, status: newStatus }),
        })
            .then(res => res.json())
            .then(data => {
                if (data?.message) showMessage(data.message, "success");
                fetchFarmerWaste();
                fetchOrders();
                fetchLeaderboard();
            })
            .catch(err => {
                console.error(err);
                showMessage("Error updating offer status", "error");
            });
    };

    // -------------------- Initial Fetch --------------------
    fetchFarmerWaste();
    fetchOrders();
    fetchLeaderboard();

    // -------------------- Socket.io Real-Time Updates --------------------
    if (typeof io !== "undefined") {
        const socket = io();
        socket.on("marketplaceUpdate", () => {
            console.log("🔁 Marketplace updated (Socket.io) — refreshing data...");
            fetchFarmerWaste();
            fetchOrders();
            fetchLeaderboard();
        });
    }

    // -------------------- Periodic Refresh --------------------
    setInterval(() => {
        fetchFarmerWaste();
        fetchOrders();
        fetchLeaderboard();
    }, 30000);
});
