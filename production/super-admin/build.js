const fs = require("node:fs");
const path = require("node:path");

const outputDirectory = path.join(__dirname, "dist");
const files = ["index.html", "styles.css", "app.js", "config.js", "vercel.json"];

fs.mkdirSync(outputDirectory, { recursive: true });
for (const file of files) {
  fs.cpSync(path.join(__dirname, file), path.join(outputDirectory, file), { recursive: true });
}
