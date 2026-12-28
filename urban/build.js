require("esbuild").buildSync({
  entryPoints: ["shop.jsx"],
  bundle: true,
  minify: true,
  outfile: "public/shop.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
