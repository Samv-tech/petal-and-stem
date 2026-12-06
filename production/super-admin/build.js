const fs = require("node:fs");
const path = require("node:path");

const outputDirectory = path.join(__dirname, "dist");
const files = ["index.html", "styles.css", "auth.css", "auth.js", "app.js", "config.js", "vercel.json"];

fs.mkdirSync(outputDirectory, { recursive: true });
for (const file of files) {
  fs.cpSync(path.join(__dirname, file), path.join(outputDirectory, file), { recursive: true });
}
fs.copyFileSync(path.join(__dirname, "config.production.js"), path.join(outputDirectory, "config.js"));
