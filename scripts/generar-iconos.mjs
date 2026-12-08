// Genera los íconos PNG de la PWA a partir de app/icon.svg.
// Uso: node scripts/generar-iconos.mjs
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ruta = (relativa) => fileURLToPath(new URL(relativa, import.meta.url));
const VERDE = "#1f8a4c";

const svg = await readFile(ruta("../app/icon.svg"));
await mkdir(ruta("../public/icons/"), { recursive: true });

for (const tamano of [192, 512]) {
  await sharp(svg).resize(tamano, tamano).png().toFile(ruta(`../public/icons/icon-${tamano}.png`));
}

// Maskable: Android recorta el ícono en círculo o "squircle"; se deja margen seguro alrededor.
const interior = await sharp(svg).resize(410, 410).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: VERDE } })
  .composite([{ input: interior, gravity: "center" }])
  .png()
  .toFile(ruta("../public/icons/icon-maskable-512.png"));

// Ícono para la pantalla de inicio del iPhone (sin transparencia)
await sharp(svg).resize(180, 180).flatten({ background: VERDE }).png().toFile(ruta("../app/apple-icon.png"));

console.log("Íconos generados en public/icons y app/apple-icon.png");
