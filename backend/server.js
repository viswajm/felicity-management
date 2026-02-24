const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const { connectDb } = require("./db");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server and Socket.IO instance
const server = http.createServer(app);
const io = new Server(server, {
	cors: {
		origin: process.env.FRONTEND_URL || "http://localhost:5173",
		methods: ["GET", "POST"]
	}
});

// Make io accessible to controllers via req.app.get('io')
app.set('io', io);

app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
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

// Serve frontend build in production (when frontend is bundled with backend)
if (process.env.NODE_ENV === 'production') {
	app.use(express.static(path.join(__dirname, '../frontend/dist')));
	app.get('/{*path}', (req, res) => {
		res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
	});
}

// Socket.IO connection handling for real-time forum
io.on('connection', (socket) => {
	socket.on('join-event-forum', (eventId) => {
		socket.join(`event-forum-${eventId}`);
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
