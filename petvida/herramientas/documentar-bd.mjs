#!/usr/bin/env node
// Genera base-de-datos/modelo-de-datos.md a partir de la base ya migrada (esquema kv): diagrama entidad-relación,
// diccionario de tablas y columnas, políticas RLS y funciones. Así la documentación nunca se aparta del esquema real.
// Uso: npm run bd:documentar   (usa DATABASE_URL_ADMIN de backend/.env)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pg = createRequire(path.join(RAIZ, 'backend', 'package.json'))('pg');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL_ADMIN });
await c.connect();
const q = async (sql) => (await c.query(sql)).rows;

const tablas = await q(`SELECT c.relname AS tabla, obj_description(c.oid) AS comentario, c.relrowsecurity AS rls, c.relforcerowsecurity AS forzada
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'kv' AND c.relkind = 'r' ORDER BY 1`);
const columnas = await q(`SELECT c.relname AS tabla, a.attname AS columna, format_type(a.atttypid, a.atttypmod) AS tipo, a.attnotnull AS requerida,
  pg_get_expr(d.adbin, d.adrelid) AS defecto, col_description(c.oid, a.attnum) AS comentario, a.attnum
  FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE n.nspname = 'kv' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped ORDER BY c.relname, a.attnum`);
const pks = await q(`SELECT tc.table_name AS tabla, kcu.column_name AS columna FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
  WHERE tc.table_schema = 'kv' AND tc.constraint_type = 'PRIMARY KEY'`);
const fks = await q(`SELECT cl.relname AS tabla, a.attname AS columna, rc.relname AS destino
  FROM pg_constraint co JOIN pg_class cl ON cl.oid = co.conrelid JOIN pg_namespace n ON n.oid = cl.relnamespace
  JOIN pg_class rc ON rc.oid = co.confrelid JOIN LATERAL unnest(co.conkey) k(attnum) ON true
  JOIN pg_attribute a ON a.attrelid = co.conrelid AND a.attnum = k.attnum
  WHERE n.nspname = 'kv' AND co.contype = 'f' ORDER BY 1, 2`);
const checks = await q(`SELECT cl.relname AS tabla, pg_get_constraintdef(co.oid) AS def FROM pg_constraint co JOIN pg_class cl ON cl.oid = co.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace WHERE n.nspname = 'kv' AND co.contype = 'c' ORDER BY 1, 2`);
const politicas = await q(`SELECT tablename AS tabla, policyname AS nombre, cmd AS operacion, roles::text AS roles FROM pg_policies WHERE schemaname = 'kv' ORDER BY 1, 2`);
const funciones = await q(`SELECT p.proname AS nombre, pg_get_function_identity_arguments(p.oid) AS args, pg_get_function_result(p.oid) AS resultado,
  p.prosecdef AS definer, obj_description(p.oid) AS comentario FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'kv' AND p.prokind = 'f' ORDER BY 1`);
const disparadores = await q(`SELECT c.relname AS tabla, t.tgname AS nombre, p.proname AS funcion FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_proc p ON p.oid = t.tgfoid WHERE n.nspname = 'kv' AND NOT t.tgisinternal ORDER BY 1, 2`);
const migraciones = await q(`SELECT nombre, aplicada_en FROM public.kuravet_migraciones ORDER BY nombre`).catch(() => []);
await c.end();

const esc = (t) => String(t ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const pk = new Set(pks.map((r) => `${r.tabla}.${r.columna}`));
const fk = new Map(fks.map((r) => [`${r.tabla}.${r.columna}`, r.destino]));
const tipoMer = (t) => t.replace(/\(.*\)/, '').replace(/\[\]$/, '_arr').replace(/ /g, '_').replace(/[^a-zA-Z0-9_]/g, '');

let md = `# Modelo de datos de PetVida (esquema \`kv\`)\n\n`;
md += `> Documento generado por \`npm run bd:documentar\` a partir de la base migrada. No lo edite a mano: cambie las migraciones y vuelva a generarlo.\n\n`;
md += `Migraciones aplicadas: ${migraciones.map((m) => `\`${m.nombre}\``).join(', ') || '—'}. `;
md += `${tablas.length} tablas, ${tablas.filter((t) => t.rls).length} con Row-Level Security, ${politicas.length} políticas, ${funciones.length} funciones y ${disparadores.length} disparadores.\n\n`;
md += `## Diagrama entidad-relación\n\nSólo claves primarias y foráneas; el detalle de cada tabla está en el diccionario.\n\n\`\`\`mermaid\nerDiagram\n`;
const vistos = new Set();
for (const r of fks) { const k = `${r.destino}-${r.tabla}-${r.columna}`; if (vistos.has(k)) continue; vistos.add(k); md += `  ${r.destino} ||--o{ ${r.tabla} : "${r.columna}"\n`; }
for (const t of tablas) {
  const cs = columnas.filter((x) => x.tabla === t.tabla && (pk.has(`${t.tabla}.${x.columna}`) || fk.has(`${t.tabla}.${x.columna}`)));
  md += `  ${t.tabla} {\n` + cs.map((x) => { const m = [pk.has(`${t.tabla}.${x.columna}`) && 'PK', fk.has(`${t.tabla}.${x.columna}`) && 'FK'].filter(Boolean).join(', '); return `    ${tipoMer(x.tipo)} ${x.columna}${m ? ' ' + m : ''}`; }).join('\n') + `\n  }\n`;
}
md += '```\n\n## Diccionario de datos\n\n';
for (const t of tablas) {
  md += `### kv.${t.tabla}\n\n${t.comentario ? esc(t.comentario) + '\n\n' : ''}RLS: ${t.rls ? (t.forzada ? 'activa y forzada' : 'activa') : 'no'}\n\n`;
  md += '| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |\n| --- | --- | --- | --- | --- | --- |\n';
  for (const x of columnas.filter((x) => x.tabla === t.tabla)) {
    const k = `${t.tabla}.${x.columna}`;
    md += `| \`${x.columna}\`${pk.has(k) ? ' (PK)' : ''} | ${esc(x.tipo)} | ${x.requerida ? 'sí' : ''} | ${x.defecto ? '`' + esc(x.defecto) + '`' : ''} | ${fk.has(k) ? 'kv.' + fk.get(k) : ''} | ${esc(x.comentario)} |\n`;
  }
  const ch = checks.filter((r) => r.tabla === t.tabla);
  if (ch.length) md += `\nReglas (CHECK):\n\n` + ch.map((r) => `- \`${esc(r.def)}\``).join('\n') + '\n';
  const po = politicas.filter((r) => r.tabla === t.tabla);
  if (po.length) md += `\nPolíticas: ` + po.map((r) => `\`${r.nombre}\` (${r.operacion})`).join(', ') + '\n';
  const di = disparadores.filter((r) => r.tabla === t.tabla);
  if (di.length) md += `\nDisparadores: ` + di.map((r) => `\`${r.nombre}\` → \`kv.${r.funcion}()\``).join(', ') + '\n';
  md += '\n';
}
md += `## Funciones (kv.*)\n\n«Confianza» = SECURITY DEFINER: se ejecuta con los permisos del dueño y valida por sí misma el contexto (usuario, rol y clínica).\n\n| Función | Argumentos | Devuelve | Confianza | Descripción |\n| --- | --- | --- | --- | --- |\n`;
for (const f of funciones) md += `| \`${f.nombre}\` | ${esc(f.args)} | ${esc(f.resultado)} | ${f.definer ? 'sí' : ''} | ${esc(f.comentario)} |\n`;
fs.writeFileSync(path.join(RAIZ, 'base-de-datos', 'modelo-de-datos.md'), md);
console.log(`base-de-datos/modelo-de-datos.md: ${tablas.length} tablas, ${funciones.length} funciones, ${politicas.length} políticas`);
