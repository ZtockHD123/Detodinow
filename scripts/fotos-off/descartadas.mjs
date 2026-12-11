// Recortes revisados a mano que no quedaron bien (por ejemplo, el modelo dejó la mano que sostiene
// el envase). Esos productos siguen mostrando la foto original de Open Food Facts.
// Para revisar: `npm run recortar-fotos -- --prueba --rehacer` y mirar las hojas de contacto que genera.
// Si OFF cambia la foto de uno de estos productos, se puede sacar de la lista para intentarlo de nuevo.

/** Código de barras → motivo */
export const DESCARTADAS = new Map([
  // Revisión del 2026-12-10
  ["7802810002099", "queda la mano"],
  ["7801610323236", "queda la mano"],
  ["7802920010595", "quedan los dedos"],
  ["7802900003296", "queda la cuchara"],
  ["7802910007062", "recorte roto"],
  ["7802900005245", "queda la mano y otro envase"],
  ["7802955011529", "queda la mano"],
  ["7802900005238", "recorte incompleto"],
  ["7802900235222", "quedan la cuchara y la servilleta"],
  ["7802900332419", "quedan varios envases"],
  ["7802900235253", "queda un cable"],
  ["7802900235239", "queda otro objeto bajo el envase"],
  ["7802930005291", "queda otro objeto encima"],
  ["8445291285507", "queda la mano"],
  ["7802955009236", "quedan dos envases apilados"],
  ["7802910007345", "queda un dedo"],
  ["7802500001029", "quedan la mano y otro objeto"],
  ["7802575004437", "recorte incompleto"],
  ["7802500008042", "queda el brazo"],
  ["7802500008028", "queda la mano"],
  ["7802575353047", "solo quedó el tomate de la etiqueta"],
  ["7802575001849", "bolsa transparente, recorte incompleto"],
  ["7802575204035", "recorte roto"],
  ["7802575201034", "recorte incompleto"],
  ["7802575353085", "queda la mano"],
  ["8004690101513", "recorte roto"],
  ["7802575015617", "quedan restos sueltos"],
  ["7802500037059", "recorte incompleto"],
  ["7802575015600", "recorte incompleto"],
  ["7802575015679", "recorte incompleto"],
  ["7802575007261", "recorte incompleto"],
  ["7798031470819", "queda la mano"],
])
