// Node loads the same JSON as Vite and Pages without requiring import
// attributes, which the Pages Functions bundler cannot parse.
module.exports = require("./snapshot.json");
