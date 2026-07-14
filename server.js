require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const Chat = require(path.join(__dirname, "models/Chat"));

// ======================
// MODELS
// ======================


// ======================
// ROUTES
// ======================
const authRoutes = require(path.join(__dirname, "routes/authRoutes"));
const attendanceRoutes = require(path.join(__dirname, "routes/attendanceRoutes"));
const chatRoutes = require(path.join(__dirname, "routes/chatRoutes"));
const inboxRoutes = require(path.join(__dirname, "routes/inboxRoutes"));

// ======================
// APP & SERVER
// ======================
const app = express();
const server = http.createServer(app);

// ======================
// MIDDLEWARE
// ======================
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));

// ======================
// API ROUTES
// ======================
app.use("/api/auth", authRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/inbox",inboxRoutes)

// ======================
// MONGODB
// ======================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ MongoDB Error:", err));
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// 🔐 SECRET ROOM ID (like your screenshot)
const getSecretRoomId = (u1, u2) => {
  return crypto
    .createHash("sha256")
    .update([u1, u2].sort().join("$"))
    .digest("hex");
};

io.on("connection", (socket) => {
  console.log("🟢 Socket connected:", socket.id);

  // JOIN CHAT
  socket.on("joinChat", ({ userId, targetUserId }) => {
    const roomId = getSecretRoomId(userId, targetUserId);
    socket.join(roomId);
    console.log(`🔒 ${userId} joined room ${roomId}`);
  });

  // SEND MESSAGE
  socket.on("sendMessage", async ({ userId, targetUserId, text }) => {
    try {
      const roomId = getSecretRoomId(userId, targetUserId);

      // 🔹 Save to DB
      let chat = await Chat.findOne({
        participants: { $all: [userId, targetUserId] }
      });

      if (!chat) {
        chat = new Chat({
          participants: [userId, targetUserId],
          messages: []
        });
      }

      chat.messages.push({
        senderId: userId,
        text
      });

      await chat.save();

      // 🔹 Emit message to room
      io.to(roomId).emit("messageReceived", {
        senderId: userId,
        text
      });

      // 🔔 Notify receiver only
      io.emit("notify", {
        receiver: targetUserId,
        sender: userId,
        text: `New message from ${userId}`
      });

    } catch (err) {
      console.error("❌ Message error:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("🔴 Socket disconnected:", socket.id);
  });
});

// ======================
// START SERVER
// ======================
server.listen(process.env.PORT, () => {
  console.log(`🚀 Server running on port ${process.env.PORT}`);
});
