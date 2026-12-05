const fs = require("node:fs");
const path = require("node:path");

const outputDirectory = path.join(__dirname, "dist");
const files = [
  "index.html",
  "gallery.html",
  "example.css",
  "script.js",
  "gallery.js",
  "config.js",
  "vercel.json",
  "images"
];

fs.mkdirSync(outputDirectory, { recursive: true });
for (const file of files) {
  fs.cpSync(path.join(__dirname, file), path.join(outputDirectory, file), { recursive: true });
}
