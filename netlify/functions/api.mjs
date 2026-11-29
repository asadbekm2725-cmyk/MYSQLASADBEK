import mysql from "mysql2/promise";

let pool;
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD ?? process.env.DB_PASS,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 3,
      connectTimeout: 10000,
    });
  }
  return pool;
}

let ready = false;
async function ensureTable(db) {
  if (ready) return;
  await db.query(`CREATE TABLE IF NOT EXISTS items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  ready = true;
}

const json = (data, status = 200) => Response.json(data, { status });

export default async (req) => {
  try {
    const db = getPool();
    await ensureTable(db);
    const id = new URL(req.url).searchParams.get("id");

    switch (req.method) {
      case "GET": {
        if (id) {
          const [rows] = await db.query("SELECT * FROM items WHERE id = ?", [id]);
          return rows.length ? json(rows[0]) : json({ error: "Not found" }, 404);
        }
        const [rows] = await db.query("SELECT * FROM items ORDER BY id DESC");
        return json(rows);
      }
      case "POST": {
        const { name, description = "" } = await req.json();
        if (!name) return json({ error: "name is required" }, 400);
        const [r] = await db.query("INSERT INTO items (name, description) VALUES (?, ?)", [name, description]);
        return json({ id: r.insertId, name, description }, 201);
      }
      case "PUT": {
        if (!id) return json({ error: "id is required" }, 400);
        const { name, description = "" } = await req.json();
        if (!name) return json({ error: "name is required" }, 400);
        const [r] = await db.query("UPDATE items SET name = ?, description = ? WHERE id = ?", [name, description, id]);
        return r.affectedRows ? json({ id: Number(id), name, description }) : json({ error: "Not found" }, 404);
      }
      case "DELETE": {
        if (!id) return json({ error: "id is required" }, 400);
        const [r] = await db.query("DELETE FROM items WHERE id = ?", [id]);
        return r.affectedRows ? json({ ok: true }) : json({ error: "Not found" }, 404);
      }
      default:
        return json({ error: "Method not allowed" }, 405);
    }
  } catch (err) {
    return json({ error: "Database error", code: err.code || "UNKNOWN" }, 500);
  }
};
