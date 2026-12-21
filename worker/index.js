
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://shentianhua5-max.github.io",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      if (url.pathname === "/health") {
        return json({
          success: true,
          service: "Career Compass API",
          database: Boolean(env.DB)
        });
      }

      if (!env.DB) {
        return json({ success: false, error: "Database binding DB is missing" }, 500);
      }

      if (url.pathname === "/api/jobs" && request.method === "GET") {
        const city = url.searchParams.get("city");
        const keyword = url.searchParams.get("keyword");
        const status = url.searchParams.get("status");
        const limit = Math.min(
          Math.max(Number(url.searchParams.get("limit")) || 20, 1),
          100
        );
        const offset = Math.max(Number(url.searchParams.get("offset")) || 0, 0);

        let sql = "SELECT * FROM jobs WHERE 1=1";
        const params = [];

        if (city) {
          sql += " AND city LIKE ?";
          params.push(`%${city}%`);
        }

        if (keyword) {
          sql += " AND (title LIKE ? OR company LIKE ? OR description LIKE ?)";
          params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
        }

        if (status) {
          sql += " AND status = ?";
          params.push(status);
        }

        sql += " ORDER BY verified_at DESC LIMIT ? OFFSET ?";
        params.push(limit, offset);

        const result = await env.DB.prepare(sql).bind(...params).all();

        return json({
          success: true,
          count: result.results.length,
          jobs: result.results
        });
      }

      if (url.pathname === "/api/stats" && request.method === "GET") {
        const result = await env.DB.prepare(`
          SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status = 'verified_open' THEN 1 ELSE 0 END) AS verified_open,
            SUM(CASE WHEN status = 'detail_verified_status_unknown' THEN 1 ELSE 0 END) AS status_unknown,
            MAX(verified_at) AS latest_verified_at
          FROM jobs
        `).first();

        return json({ success: true, stats: result });
      }

      return json({ success: false, error: "Not found" }, 404);

    } catch (error) {
      return json({
        success: false,
        error: error.message || "Internal server error"
      }, 500);
    }
  }
};
