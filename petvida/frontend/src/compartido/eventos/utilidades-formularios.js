// Compartido · Conversión de números escritos en formularios (coma o punto decimal).
const num = (v) => (v === '' || v == null ? undefined : Number(String(v).replace(',', '.')));
