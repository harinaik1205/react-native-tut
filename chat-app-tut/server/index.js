const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const { createServer } = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const Conversation = require("./models/Conversation");
const Joi = require("joi");
dotenv.config();

const User = require("./models/User");
const Message = require("./models/Message");
const authRoutes = require("./routes/auth");
const { timeStamp } = require("console");

const PORT = process.env.PORT;
const MONGODB_URI = process.env.MONGODB_URI;
const allowedOrigins = "http://localhost:3000";

const app = express();

app.use(express.json());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("Connected to DB"))
  .catch((err) => console.log("Failed to connect to DB", err));

//routes
app.use("/api/auth", authRoutes);

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
  },
});

app.set("io", io);

const onlineUsers = new Set();
const statusSubscribers = new Map();
const typingUsers = new Map();

const rateLimits = {};

function rateLimit(socket, event, limit = 5, interval = 10000) {
  const key = `${socket.id}:${event}`;
  if (!rateLimits[key]) rateLimits[key] = [];
  const now = Date.now();
  rateLimits[key] = rateLimits[key].filter((ts) => now - ts < interval);
  if (rateLimits[key].length >= limit) return false;
  rateLimits[key].push(now);

  return true;
}

io.use(async (socket, next) => {
  const token = socket.handshake.auth.token;
  console.log("socket middleware");
  if (!token) return next(new Error("Authentication error"));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // if (!decoded.exp || Date.now() >= decoded.exp * 1000) {
    //   return next(new Error("Token expired."));
    // }
    socket.user = decoded;
    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
});

io.on("connection", (socket) => {
  console.log("User connected", socket.id);
  const userId = socket.user.userId;
  onlineUsers.add(userId);

  //Notify SubScribers
  if (statusSubscribers.has(userId)) {
    const subs = statusSubscribers.get(userId);
    for (const subSocketId of subs) {
      io.to(subSocketId).emit("user_status", { userId, online: true });
    }
  }

  socket.on("join", async (userId) => {
    if (userId !== socket.user.userId) {
      return socket.emit("error", {
        message: "Unauthorized conversation join.",
      });
    }
    socket.join(userId);
    console.log(`User ${userId} joined room`);
  });

  socket.on("join_conversation", async (conversationId) => {
    const convo = await Conversation.findById(conversationId);
    if (
      !convo ||
      !convo.participants.map((id) =>
        id.toString().includes(socket.user.userId)
      )
    ) {
      return socket.emit("error", {
        message: "Unauthorized conversation join",
      });
    }

    socket.join(conversationId);
    console.log(`Joined conversation: ${conversationId}`);
  });

  socket.on("subscribe_sttus", ({ targetUserId }) => {
    if (!statusSubscribers.has(targetUserId)) {
      statusSubscribers.set(targetUserId, new Set());
    }
    statusSubscribers.get(targetUserId).add(socket.id);

    const isOnline = onlineUsers.has(targetUserId);
    let lastSeen = null;

    if (isOnline) {
      User.findById(targetUserId)
        .select("lastActive")
        .then((targetUser) => {
          lastSeen = targetUser ? targetUser.lastActive : null;
          socket.emit("user_status", {
            userId: targetUserId,
            online: isOnline,
            lastSeen,
          });
        })
        .catch((err) => {
          console.error("Error fetching last Active", err);
        });
    } else {
      socket.emit("user_status", {
        userId: targetUserId,
        online: isOnline,
        lastSeen,
      });
    }
  });

  socket.on("unsubscribe_status", ({ targetUserId }) => {
    statusSubscribers.get(targetUserId)?.delete(socket.id);
  });

  socket.on("typing", ({ conversationId, userId }) => {
    io.to(conversationId).emit("user_typing", { conversationId, userId });
  });

  const messageSchema = Joi.object({
    conversationId: Joi.string().required(),
    content: Joi.string().max(2000).required(),
    senderId: Joi.string().required(),
  });

  socket.on("send_message", async (data, callback) => {
    if (!rateLimit(socket, "send_message")) {
      return callback({ success: false, error: "Rate limit exceeded" });
    }

    const { error } = messageSchema.validate(data);

    if (error) {
      return callback({ success: false, error: "Invalid input" });
    }

    const { conversationId, content, senderId } = data;

    const convo = await Conversation.findById(conversationId);
    if (
      !convo ||
      !convo.participants.map((id) =>
        id.toString().includes(socket.user.userId)
      ) ||
      senderId !== socket.user.userId
    ) {
      return callback({ success: false, error: "Unauthorized" });
    }

    try {
      const sanitizedContent = content
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

      const message = new Message({
        conversation: conversationId,
        sender: senderId,
        content: sanitizedContent,
        status: "sent",
      });

      await message.save();

      const convo = await Conversation.findById(conversationId);
      convo.participants.forEach((participantId) => {
        const roomId = participantId.toString();
        io.to(roomId).emit("new_message", message);
        console.log("Emitted new message to: ", roomId);
      });

      callback({ success: true, message });
    } catch (error) {
      console.error("Error saving message", err);
      callback({ success: false, error: "Server error" });
    }
  });

  socket.on("mark_delivered", async ({ messageId, userId }) => {
    try {
      const message = await Message.findOneAndUpdate(
        { _id: messageId, status: "sent" },
        { status: "delivered" },
        { new: true }
      );

      if (message) {
        console.log("Message marked delivered", message._id);
        io.to(userId).emit("message_delivered", { messageId });
      }
    } catch (error) {
      console.error("Error marking delivered", err);
    }
  });

  socket.on("mark_read", async ({ messageId, readerId }) => {
    try {
      const existingMessage = await Message.findById(messageId);
      if (
        existingMessage.readBy.some((rb) => rb.user.toString() === readerId)
      ) {
        return;
      }

      const message = await Message.findOneAndUpdate(
        { _id: messageId },
        {
          $push: { readBy: { user: readerId, timestamp: new Date() } },
          status: "read",
        },
        {
          new: true,
        }
      );

      if (message) {
        console.log("Message marked read", message._id);

        io.to(message.sender.toString()).emit("message_read", {
          messageId: message._id,
          reader: readerId,
        });
      }
    } catch (error) {
      console.error("ERROR Marking read", error);
    }
  });

  socket.on("add_reaction", async ({ messageId, emoji, userId }) => {
    try {
      const message = await Message.findByIdAndUpdate(
        messageId,
        {
          $set: { [`reactions.${userId}`]: emoji },
        },
        { new: true }
      );

      if (message) {
        io.to(message.conversation.toString()).emit("reaction_added", {
          messageId,
          userId,
          emoji,
        });
      }
    } catch (error) {
      console.log("Error adding reaction", error);
    }
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected`, socket.id);
    onlineUsers.delete(userId);

    User.findByIdAndUpdate(userId, { lastActive: new Date() }).exec();
    if (statusSubscribers.has(userId)) {
      const subs = statusSubscribers.get(userId);
      const lastSeen = new Date();
      for (const subSocketId of subs) {
        io.to(subSocketId).emit("user_status", {
          userId,
          online: false,
          lastSeen,
        });
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`server listening on port ${PORT}`);
});
