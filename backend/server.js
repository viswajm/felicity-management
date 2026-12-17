const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");
const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const { connectDb } = require("./db");
const { resolveAuthenticatedUser } = require("./middleware/auth");
const Event = require("./models/Event");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");

// Trust Render / reverse-proxy headers (so req.protocol reflects https)
app.set("trust proxy", 1);

// Create HTTP server and Socket.IO instance
const server = http.createServer(app);
const io = new Server(server, {
	cors: {
		origin: FRONTEND_ORIGIN,
		methods: ["GET", "POST"]
	}
});

// Make io accessible to controllers via req.app.get('io')
app.set('io', io);

app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

//Debug
// app.use((req, res, next) => {
// 	console.log(`${req.method} ${req.path} ${req.url}`);
// 	next();
// });


// Routes

app.get("/health", (req, res) => {
	res.status(200).json({ status: "ok" });
});		// Health checkup route

app.use("/auth", require("./routes/auth"));	// Authentication routes
app.use("/events", require("./routes/events"));	// Event management routes
app.use("/participants", require("./routes/participants"));	// Participant-specific routes
app.use("/organizers", require("./routes/organizers"));	// Organizer-specific routes
app.use("/admin", require("./routes/admin"));	// Admin-specific routes

// Serve frontend build in production (only when frontend dist is bundled with backend)
const frontendDistDir = path.join(__dirname, '../frontend/dist');
const frontendIndexHtml = path.join(frontendDistDir, 'index.html');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendIndexHtml)) {
	app.use(express.static(frontendDistDir));
	app.get('/{*path}', (req, res) => {
		res.sendFile(frontendIndexHtml);
	});
}

// JSON error handler (catches Multer file-upload errors and unhandled route errors)
app.use((err, req, res, next) => {
	if (res.headersSent) return next(err);
	if (err.name === 'MulterError' || err.message === 'Only image files are allowed!') {
		return res.status(400).json({ message: err.message });
	}
	console.error(err);
	return res.status(err.statusCode || 500).json({ message: err.message || 'Internal server error' });
});

// Socket.IO authentication & room authorization for real-time forum
io.use(async (socket, next) => {
	try {
		const rawAuth = socket.handshake.auth?.token || socket.handshake.headers?.authorization || "";
		const token = rawAuth.startsWith("Bearer ") ? rawAuth.slice(7) : rawAuth;
		if (!token) {
			return next(new Error("Authentication required"));
		}
		socket.user = await resolveAuthenticatedUser(token);
		return next();
	} catch (err) {
		return next(new Error(err.message || "Authentication failed"));
	}
});

io.on('connection', (socket) => {
	socket.on('join-event-forum', async (eventId) => {
		try {
			if (!mongoose.Types.ObjectId.isValid(eventId)) return;
			const event = await Event.findById(eventId).select('status organizer');
			if (!event) return;
			if (event.status === 'Draft') {
				const isAdmin = socket.user?.role === 'admin';
				const isOwner = event.organizer.toString() === socket.user?.sub;
				if (!isAdmin && !isOwner) return;
			}
			socket.join(`event-forum-${eventId}`);
		} catch (err) {
			console.error('join-event-forum error:', err.message);
		}
	});

	socket.on('leave-event-forum', (eventId) => {
		socket.leave(`event-forum-${eventId}`);
	});

	socket.on('disconnect', () => {
		// Cleanup handled automatically by Socket.IO
	});
});

const startServer = async () => {
	await connectDb();

	server.listen(PORT, () => {
		console.log(`🚀 Server running on port ${PORT}`);
	});
};

startServer();
