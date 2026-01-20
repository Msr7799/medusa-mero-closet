import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getPgPool } from "../../../utils/pg"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const pool = getPgPool()
    // We return everything to admin, or maybe just non-expired? 
    // Let's return only non-expired to keep it clean, or everything if they want to manage it.
    // User wants it to "stay" based on choice. So if it's expired, it shouldn't show.
    const query = `
      SELECT * FROM "reels" 
      WHERE expires_at IS NULL OR expires_at > NOW()
      ORDER BY created_at DESC
    `
    const result = await pool.query(query)

    res.json({ items: result.rows, count: result.rowCount })
  } catch (error: any) {
    res.status(500).json({ message: "Failed to fetch reels", error: error.message })
  }
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const { url, public_id, type = "reel", duration_type = "short" } = req.body as any
    const pool = getPgPool()

    const query = `
      INSERT INTO "reels" (id, url, public_id, type, duration_type, created_at)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())
      RETURNING *
    `
    const values = [url, public_id, type, duration_type]

    const result = await pool.query(query, values)
    res.status(201).json({ reel: result.rows[0] })
  } catch (error: any) {
    res.status(500).json({ message: "Failed to create reel", error: error.message })
  }
}