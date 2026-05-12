// const express = require("express");
// const cors = require("cors");
// const mongoose = require("mongoose");
// const path = require("path");
// const http = require("http");
// const { Server } = require("socket.io");

// const authRoutes = require("./routes/rider");
// const profileRoutes = require("./routes/profile");
// const rideRoutes = require("./routes/ride");
// const driverRoutes = require("./routes/driver");
// const adminRoutes = require("./routes/admin");
// const paymentRoutes = require("./routes/payment");

// require("dotenv").config();

// const app = express();

// // Middleware
// app.use(cors({ origin: "*" })); // TODO: Replace * with frontend URL in production
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Serve uploaded files
// app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// // DB Connection
// mongoose
//   .connect(process.env.MONGO_URI)
//   .then(() => console.log("✅ MongoDB Connected"))
//   .catch((err) => console.error("❌ MongoDB Error:", err));

// // Routes
// app.use("/api/rider", authRoutes);
// app.use("/api/profile", profileRoutes);
// app.use("/api/ride", rideRoutes);
// app.use("/api/driver", driverRoutes);
// app.use("/api/admin", adminRoutes);
// app.use("/api/payment", paymentRoutes);

// // Test Route
// app.get("/", (req, res) => {
//   res.send("Uber Clone Backend is Running...");
// });

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => {
//   console.log(`🚀 Server running on port ${PORT}`);
// });




const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

const authRoutes = require("./routes/rider");
const profileRoutes = require("./routes/profile");
const rideRoutes = require("./routes/ride");
const driverRoutes = require("./routes/driver");
const adminRoutes = require("./routes/admin");
const paymentRoutes = require("./routes/payment");

require("dotenv").config();

const app = express();
const server = http.createServer(app); // ✅ create server for socket.io

// ✅ Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: "*", // TODO: Replace with frontend URL in production
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(cors({ origin: "*" })); // TODO: Replace * with frontend URL in production
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// DB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));

// Routes
app.use("/api/rider", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/ride", rideRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payment", paymentRoutes);

// Test Route
app.get("/", (req, res) => {
  res.send("Uber Clone Backend is Running...");
});

// ✅ SOCKET.IO EVENTS
io.on("connection", (socket) => {
  console.log("🟢 New client connected:", socket.id);

  // Join a ride room
  socket.on("joinRide", ({ rideId }) => {
    socket.join(rideId);
    console.log(`📌 Socket ${socket.id} joined ride: ${rideId}`);
  });

  // Driver updates live location
  socket.on("updateDriverLocation", ({ rideId, driverLocation }) => {
    console.log(
      `🚗 Driver location update for ride ${rideId}:`,
      driverLocation
    );

    // Broadcast to all users in this ride (e.g. rider waiting)
    io.to(rideId).emit("driverLocation", driverLocation);
  });

  // Disconnect
  socket.on("disconnect", () => {
    console.log("🔴 Client disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
