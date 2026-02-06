const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { connectDb } = require("./db");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
	res.status(200).json({ status: "ok" });
});

app.use("/auth", require("./routes/auth"));

const startServer = async () => {
	await connectDb();

	app.listen(PORT, () => {
		console.log(`🚀 Server running on port ${PORT}`);
	});
};

startServer();
