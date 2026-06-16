const pool = require('../db/db.js');

async function requireAuth(req, res, next) {
  var sid = req.cookies.sessionId;
  
  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    var [rows] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );
    conn.release();

    if (rows.length === 0) {
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    req.userId = rows[0].user_id;
    next();
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
}

function requireRole(role) {
  return async function(req, res, next) {
    try {
      var conn = await pool.getConnection();
      var [rows] = await conn.query(
        'SELECT role FROM users WHERE id = ?',
        [req.userId]
      );
      conn.release();

      if (rows.length === 0 || rows[0].role !== role) {
        res.status(403).json({ error: 'Brak dostępu' });
        return;
      }

      next();
    } catch (err) {
      console.log(err);
      res.status(500).json({ error: 'Błąd' });
    }
  };
}

module.exports = { requireAuth, requireRole };
