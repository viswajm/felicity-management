const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const { connectDb } = require("./db");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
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

const startServer = async () => {
	await connectDb();

	app.listen(PORT, () => {
		console.log(`🚀 Server running on port ${PORT}`);
	});
};

startServer();
