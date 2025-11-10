const express = require("express");
const axios = require("axios");
const path = require("path");
const bodyParser = require("body-parser");
const mysql = require("mysql2");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const session = require("express-session");
require("dotenv").config();

const app = express();
const PORT = 5500;
const http = require("http").createServer(app);
const io = require("socket.io")(http);

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.use(
  session({
    secret: "agriwaste_secret_key",
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 1000 * 60 * 60 },
  })
);

app.use("/style", express.static(path.join(__dirname, "style")));
app.use("/js", express.static(path.join(__dirname, "js")));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// ----------------- DATABASE -----------------
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "123456",
  database: "agriwaste_db",
});

db.connect((err) => {
  if (err) return console.error("Database connection failed:", err);
  console.log("Connected to MySQL database!");

  const tables = [
    `CREATE TABLE IF NOT EXISTS farmers (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(100),
      email VARCHAR(100) UNIQUE,
      phone VARCHAR(20) UNIQUE,
      latitude VARCHAR(50) DEFAULT '0',
      longitude VARCHAR(50) DEFAULT '0',
      crop_type VARCHAR(100),
      farm_size VARCHAR(50),
      language VARCHAR(50),
      password VARCHAR(255),
      points INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE TABLE IF NOT EXISTS buyers (
      id VARCHAR(36) PRIMARY KEY,
      org_name VARCHAR(100),
      category VARCHAR(100),
      email VARCHAR(100) UNIQUE,
      phone VARCHAR(20) UNIQUE,
      latitude VARCHAR(50),
      longitude VARCHAR(50),
      password VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE TABLE IF NOT EXISTS waste_entries (
      id VARCHAR(36) PRIMARY KEY,
      farmer_id VARCHAR(36) NOT NULL,
      waste_type VARCHAR(50) NOT NULL,
      quantity DECIMAL(10,2) NOT NULL,
      unit VARCHAR(20) NOT NULL,
      min_amount DECIMAL(10,2) NOT NULL,
      max_amount DECIMAL(10,2) NOT NULL,
      offer_amount DECIMAL(10,2), 
      buyer_id VARCHAR(36),         
      availability_date DATE NOT NULL,
      description TEXT,
      image LONGBLOB,
      status ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE CASCADE,
      FOREIGN KEY (buyer_id) REFERENCES buyers(id) ON DELETE SET NULL
    );`,
  ];

  tables.forEach((sql) => db.query(sql));
});

// ----------------- MULTER -----------------
const storage = multer.memoryStorage();
const upload = multer({ storage });

// ----------------- ROUTES -----------------
app.get("/", (req, res) => res.render("index"));
app.get("/register", (req, res) => res.render("register"));
app.get("/login", (req, res) => res.render("login"));

// ----------------- FARMER DASHBOARD -----------------
app.get("/FarmerDashboard", (req, res) => {
  const farmer_id = req.session.farmer_id;
  if (!farmer_id) return res.redirect("/login");

  const farmerSql = "SELECT name, points FROM farmers WHERE id = ?";
  db.query(farmerSql, [farmer_id], (err, farmerResults) => {
    if (err || farmerResults.length === 0) return res.redirect("/login");

    const farmerName = farmerResults[0].name;
    const farmerPoints = farmerResults[0].points || 0;

    db.query(
      "SELECT COUNT(*) AS totalWaste FROM waste_entries WHERE farmer_id = ?",
      [farmer_id],
      (err2, countResults) => {
        if (err2) return res.redirect("/login");

        const totalWaste = countResults[0].totalWaste || 0;

        const wasteSql = `
          SELECT w.*, b.org_name AS buyer_name
          FROM waste_entries w
          LEFT JOIN buyers b ON w.buyer_id = b.id
          WHERE w.farmer_id = ?
          ORDER BY w.created_at DESC
        `;

        db.query(wasteSql, [farmer_id], (err3, wasteResults) => {
          if (err3) return res.redirect("/login");

          const marketplace = wasteResults.map((row) => ({
            id: row.id,
            waste_type: row.waste_type,
            quantity: row.quantity,
            unit: row.unit,
            min_amount: row.min_amount,
            max_amount: row.max_amount,
            description: row.description,
            image: row.image ? row.image.toString("base64") : null,
            offer_amount: row.offer_amount || 0,
            buyer_id: row.buyer_id || null,
            buyer_name: row.buyer_name || null,
            status: row.status,
          }));

          res.render("FarmerDashboard", {
            farmer_id,
            farmerName,
            farmerPoints,
            marketplace,
            totalWaste,
          });
        });
      }
    );
  });
});

//Add waste
app.post("/addwaste", upload.single("wasteImage"), (req, res) => {
    const { waste_type, quantity, unit, min_amount, max_amount, availabilityDate, description } = req.body;
    const image = req.file; // file info
    const farmer_id = req.session.farmer_id;
    if (!farmer_id) return res.status(401).json({ message: "Unauthorized" });
    // Save to database
    db.query(
        "INSERT INTO waste_entries (farmer_id, waste_type, quantity, unit, min_amount, max_amount, availability_date, description, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [farmer_id, waste_type, quantity, unit, min_amount, max_amount, availabilityDate, description, image ? image.filename : null],
        (err, result) => {
            if (err) return res.status(500).json({ error: err });
            res.json({ message: "Waste entry submitted successfully" });
        }
    );
});

// ----------------- API: Farmer Waste Entries -----------------
app.get("/api/farmer-waste", (req, res) => {
  const farmer_id = req.session.farmer_id;
  if (!farmer_id) return res.status(401).json({ message: "Unauthorized" });
  const wasteSql = `
    SELECT w.*, b.org_name AS buyer_name, b.phone AS buyer_phone
    FROM waste_entries w
    LEFT JOIN buyers b ON w.buyer_id = b.id
    WHERE w.farmer_id = ?
    ORDER BY w.created_at DESC
  `;
  db.query(wasteSql, [farmer_id], (err, results) => {
    if (err) return res.status(500).json({ error: err });
    const marketplace = results.map((row) => ({
      id: row.id,
      waste_type: row.waste_type,
      quantity: row.quantity,
      unit: row.unit,
      min_amount: row.min_amount,
      max_amount: row.max_amount,
      description: row.description,
      image: row.image ? row.image.toString("base64") : null,
      offer_amount: row.offer_amount || 0,
      buyer_id: row.buyer_id || null,
      buyer_name: row.buyer_name || null,
      buyer_phone: row.buyer_phone || null,
      status: row.status,
    }));
    res.json({ farmer_id, marketplace });
  });
});

// ----------------- BUYER DASHBOARD -----------------
app.get("/BuyerDashboard", (req, res) => {
  const buyer_id = req.session.buyer_id;
  if (!buyer_id) return res.redirect("/login");

  db.query("SELECT org_name FROM buyers WHERE id = ?", [buyer_id], (err, result) => {
    if (err || result.length === 0) return res.redirect("/login");

    res.render("BuyerDashboard", {
      buyer_id,
      orgName: result[0].org_name
    });
  });
});

// ----------------- Marketplace API -----------------
app.get("/api/marketplace", (req, res) => {
  const sql = `
    SELECT 
      w.*, f.name AS farmer_name, f.phone AS farmer_phone, b.org_name AS buyer_name, b.phone AS buyer_phone
    FROM waste_entries w
    JOIN farmers f ON w.farmer_id = f.id
    LEFT JOIN buyers b ON w.buyer_id = b.id
    ORDER BY w.created_at DESC
  `;

  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: "Database error" });

    const marketplace = results.map(row => ({
      id: row.id,
      waste_type: row.waste_type,
      quantity: row.quantity,
      unit: row.unit,
      min_amount: row.min_amount,
      max_amount: row.max_amount,
      description: row.description,
      image: row.image ? row.image.toString("base64") : null,
      farmer_id: row.farmer_id,
      farmer_name: row.farmer_name,
      farmer_phone: row.farmer_phone,
      offer_amount: row.offer_amount || 0,
      buyer_id: row.buyer_id || null,
      buyer_name: row.buyer_name || null,
      buyer_phone: row.buyer_phone || null,
      status: row.status
    }));

    res.json(marketplace);
  });
});

// ----------------- UPDATE OFFER STATUS -----------------
app.post("/api/update-offer-status", (req, res) => {
  const farmer_id = req.session.farmer_id;
  if (!farmer_id) return res.status(401).json({ message: "Unauthorized" });

  const { waste_id, status } = req.body;
  if (!waste_id || !["accepted", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Invalid input" });
  }

  const sql = `
    UPDATE waste_entries
    SET status = ?
    WHERE id = ? AND farmer_id = ? AND buyer_id IS NOT NULL
  `;

  db.query(sql, [status, waste_id, farmer_id], (err, result) => {
    if (err) return res.status(500).json({ message: "Failed to update offer" });
    if (result.affectedRows === 0) return res.status(404).json({ message: "Offer not found" });

    io.emit("marketplaceUpdate");

    res.json({ message: `Offer ${status} successfully` });
  });
});

// ----------------- BUYER MAKES OFFER -----------------
app.post("/api/offer", (req, res) => {
  const buyer_id = req.session.buyer_id;
  if (!buyer_id) return res.status(401).json({ message: "Unauthorized" });

  const { waste_id, offer_amount } = req.body;
  if (!waste_id || !offer_amount) return res.status(400).json({ message: "Missing required fields" });

  db.query("SELECT min_amount, max_amount FROM waste_entries WHERE id = ?", [waste_id], (err, wasteResults) => {
    if (err) return res.status(500).json({ message: "DB error" });
    if (wasteResults.length === 0) return res.status(404).json({ message: "Waste not found" });

    const { min_amount, max_amount } = wasteResults[0];
    if (offer_amount < min_amount || offer_amount > max_amount) {
      return res.status(400).json({ message: `Offer must be between ₹${min_amount} and ₹${max_amount}` });
    }

    db.query("UPDATE waste_entries SET offer_amount = ?, buyer_id = ? WHERE id = ?", [offer_amount, buyer_id, waste_id], (err2) => {
      if (err2) return res.status(500).json({ message: "Failed to save offer" });

      io.emit("marketplaceUpdate");

      res.json({ message: "Offer submitted successfully!", offer_amount, buyer_id });
    });
  });
});

// ----------------- LOGOUT -----------------
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

// ----------------- REGISTRATION & LOGIN -----------------
app.post("/register/farmer", (req, res) => {
  const { name, phone, email, password, latitude, longitude, crop_type, farm_size, language } = req.body;
  db.query("SELECT * FROM farmers WHERE email = ? OR phone = ?", [email, phone], (err, results) => {
    if (err || results.length > 0) return res.render("register", { error: "Email/Phone already registered" });

    const farmerId = uuidv4();
    db.query(
      `INSERT INTO farmers (id, name, email, phone, latitude, longitude, crop_type, farm_size, language, password)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [farmerId, name, email, phone, latitude, longitude, crop_type, farm_size, language, password],
      (err) => {
        if (err) return res.render("register", { error: "Database error" });
        res.render("login", { success: "Farmer registered successfully" });
      }
    );
  });
});

app.post("/register/buyer", (req, res) => {
  const { org_name, category, email, phone, password, latitude, longitude } = req.body;
  db.query("SELECT * FROM buyers WHERE email = ? OR phone = ?", [email, phone], (err, results) => {
    if (err || results.length > 0) return res.render("register", { error: "Email/Phone already registered" });

    const buyerId = uuidv4();
    db.query(
      `INSERT INTO buyers (id, org_name, category, email, phone, latitude, longitude, password)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [buyerId, org_name, category, email, phone, latitude, longitude, password],
      (err) => {
        if (err) return res.render("register", { error: "Database error" });
        res.render("login", { success: "Buyer registered successfully" });
      }
    );
  });
});

app.post("/login/farmer", (req, res) => {
  const { email, password } = req.body;
  db.query("SELECT * FROM farmers WHERE email = ?", [email], (err, results) => {
    if (err || results.length === 0) return res.render("login", { error: "Invalid credentials" });
    const farmer = results[0];
    if (password === farmer.password) {
      req.session.farmer_id = farmer.id;
      res.redirect("/FarmerDashboard");
    } else {
      res.render("login", { error: "Invalid credentials" });
    }
  });
});

app.post("/login/buyer", (req, res) => {
  const { email, password } = req.body;
  db.query("SELECT * FROM buyers WHERE email = ?", [email], (err, results) => {
    if (err || results.length === 0) return res.render("login", { error: "Invalid credentials" });
    const buyer = results[0];
    if (password === buyer.password) {
      req.session.buyer_id = buyer.id;
      res.redirect("/BuyerDashboard");
    } else {
      res.render("login", { error: "Invalid credentials" });
    }
  });
});

// ----------------- SOCKET.IO -----------------
io.on("connection", (socket) => {
  console.log("✅ A user connected to marketplace updates");
  socket.on("disconnect", () => console.log("❌ User disconnected"));
});

// ----------------- START SERVER -----------------
http.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
