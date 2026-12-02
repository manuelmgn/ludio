import { execSync } from "node:child_process"
import { existsSync, readdirSync, rmSync } from "node:fs"
import path from "node:path"
import { Pool } from "pg"
import "dotenv/config"

const RESET_MARKER = "dex_fresh_launch_v1"
const UPLOADS_DIR = path.resolve(process.cwd(), "public/uploads")

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error("❌ DATABASE_URL no está definida en las variables de entorno.")
  process.exit(1)
}

const pool = new Pool({ connectionString })

async function hasMarkerInTable(qualifiedTable: string): Promise<boolean> {
  try {
    const result = await pool.query<{ marker: string }>(
      `SELECT marker FROM ${qualifiedTable} WHERE marker = $1 LIMIT 1`,
      [RESET_MARKER]
    )
    return (result.rowCount ?? 0) > 0
  } catch (error) {
    const code = (error as { code?: string }).code
    // 3F000 = invalid_schema_name, 42P01 = undefined_table, 42501 = insufficient_privilege
    if (code === "3F000" || code === "42P01" || code === "42501") {
      return false
    }
    throw error
  }
}

async function isResetAlreadyApplied(): Promise<boolean> {
  if (await hasMarkerInTable("dex_internal.init_markers")) {
    return true
  }
  return hasMarkerInTable("public._dex_init_markers")
}

async function wipePublicSchema(): Promise<void> {
  try {
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;")
    console.log("   ✓ Esquema public recreado desde cero.")
    return
  } catch (error) {
    console.warn(
      "   ⚠️ No se pudo recrear el esquema public directamente, borrando tablas y tipos manualmente...",
      error instanceof Error ? error.message : error
    )
  }

  const tables = await pool.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
  )
  for (const { tablename } of tables.rows) {
    const escaped = tablename.replace(/"/g, '""')
    await pool.query(`DROP TABLE IF EXISTS public."${escaped}" CASCADE`)
  }

  const types = await pool.query<{ typname: string }>(
    `SELECT t.typname
     FROM pg_type t
     JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE n.nspname = 'public' AND t.typtype = 'e'`
  )
  for (const { typname } of types.rows) {
    const escaped = typname.replace(/"/g, '""')
    await pool.query(`DROP TYPE IF EXISTS public."${escaped}" CASCADE`)
  }

  console.log("   ✓ Tablas y enums del esquema public eliminados.")
}

function wipeUploadsDirectory(): void {
  if (!existsSync(UPLOADS_DIR)) return
  const entries = readdirSync(UPLOADS_DIR)
  for (const entry of entries) {
    rmSync(path.join(UPLOADS_DIR, entry), { recursive: true, force: true })
  }
  if (entries.length > 0) {
    console.log(`   ✓ Eliminados ${entries.length} elementos en ${UPLOADS_DIR}.`)
  }
}

async function markResetApplied(): Promise<void> {
  try {
    await pool.query("CREATE SCHEMA IF NOT EXISTS dex_internal")
    await pool.query(`
      CREATE TABLE IF NOT EXISTS dex_internal.init_markers (
        marker TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)
    await pool.query(
      "INSERT INTO dex_internal.init_markers (marker) VALUES ($1) ON CONFLICT (marker) DO NOTHING",
      [RESET_MARKER]
    )
    return
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code !== "42501") {
      throw error
    }
  }

  // Fallback for restricted DB roles that cannot CREATE SCHEMA
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public._dex_init_markers (
      marker TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  await pool.query(
    "INSERT INTO public._dex_init_markers (marker) VALUES ($1) ON CONFLICT (marker) DO NOTHING",
    [RESET_MARKER]
  )
}

function runCommand(cmd: string): void {
  execSync(cmd, { stdio: "inherit", env: process.env })
}

async function main() {
  const alreadyReset = await isResetAlreadyApplied()

  if (!alreadyReset) {
    console.log(`🧹 [dex-init] Ejecutando borrado único inicial (${RESET_MARKER})...`)
    await wipePublicSchema()
    wipeUploadsDirectory()
  } else {
    console.log(
      `ℹ️ [dex-init] El borrado único inicial (${RESET_MARKER}) ya se aplicó anteriormente. Saltando borrado.`
    )
  }

  console.log("📦 [dex-init] Aplicando migraciones de Prisma...")
  runCommand("npx prisma migrate deploy")

  console.log("🌱 [dex-init] Ejecutando seed inicial...")
  runCommand("npm run db:seed")

  if (!alreadyReset) {
    await markResetApplied()
    console.log(
      `✅ [dex-init] Arranque desde cero completado y registrado (${RESET_MARKER}). No se volverá a borrar en futuros reinicios.`
    )
  }
}

main()
  .catch((error) => {
    console.error("❌ [dex-init] Error durante la inicialización:", error)
    process.exit(1)
  })
  .finally(async () => {
    await pool.end()
  })
