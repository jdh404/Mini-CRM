const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const pool = require('./db/db.js');
const { requireAuth, requireRole } = require('./middleware/auth.js');

dotenv.config();

var app = express();
var PORT = process.env.PORT || 3000;
var isSecure = process.env.NODE_ENV === 'production';

function validateUsername(u) {
  if (!u || u.length < 3 || u.length > 32) return false;
  if (!/^[a-zA-Z0-9_-]+$/.test(u)) return false;
  return true;
}

function validateEmail(e) {
  if (!e || e.length > 255) return false;
  var regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(e);
}

function validatePassword(p) {
  if (!p || p.length < 8) return false;
  var hasUpperCase = /[A-Z]/.test(p);
  var hasLowerCase = /[a-z]/.test(p);
  var hasNumber = /[0-9]/.test(p);
  return hasUpperCase && hasLowerCase && hasNumber;
}

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/register', async (req, res) => {
  var username = req.body.username;
  var email = req.body.email;
  var password = req.body.password;

  if (!username || !email || !password) {
    res.status(400).json({ error: 'Podaj wszystkie dane' });
    return;
  }

  if (!validateUsername(username)) {
    res.status(400).json({ error: 'Username nieprawidłowy (3-32 znaki, tylko litery, cyfry, -, _)' });
    return;
  }

  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Email nieprawidłowy' });
    return;
  }

  if (!validatePassword(password)) {
    res.status(400).json({ error: 'Hasło musi mieć 8+ znaków, wielkie litery, małe litery i cyfry' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [users] = await conn.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );

    if (users.length > 0) {
      conn.release();
      res.status(409).json({ error: 'Username lub email już istnieje' });
      return;
    }

    var hashedPassword = await bcrypt.hash(password, 10);
    
    await conn.query(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, hashedPassword]
    );

    conn.release();
    res.status(201).json({ message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd serwera' });
  }
});

// LOGOWANIE
app.post('/api/login', async (req, res) => {
  var username = req.body.username;
  var password = req.body.password;

  if (!username || !password) {
    res.status(400).json({ error: 'Podaj login i hasło' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [users] = await conn.query(
      'SELECT id, password_hash FROM users WHERE username = ?',
      [username]
    );

    if (users.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Złe dane' });
      return;
    }

    var user = users[0];
    var ok = await bcrypt.compare(password, user.password_hash);

    if (!ok) {
      conn.release();
      res.status(401).json({ error: 'Złe dane' });
      return;
    }

    var sid = crypto.randomBytes(32).toString('hex');
    var exp = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await conn.query(
      'INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)',
      [sid, user.id, exp]
    );

    conn.release();

    res.cookie('sessionId', sid, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecure
    });

    res.json({ message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// WYLOGOWANIE
app.post('/api/logout', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    await conn.query('DELETE FROM sessions WHERE session_id = ?', [sid]);
    conn.release();

    res.clearCookie('sessionId');
    res.json({ message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// SPRAWDŹ SIĘ
app.get('/api/me', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id, expires_at FROM sessions WHERE session_id = ?',
      [sid]
    );

    if (sess.length === 0 || new Date(sess[0].expires_at) < new Date()) {
      conn.release();
      res.status(401).json({ error: 'Sesja wygasła' });
      return;
    }

    var [users] = await conn.query(
      'SELECT id, username, email FROM users WHERE id = ?',
      [sess[0].user_id]
    );

    conn.release();

    if (users.length === 0) {
      res.status(404).json({ error: 'User nie istnieje' });
      return;
    }

    res.json(users[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// LISTA KLIENTÓW
app.get('/api/customers', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Sesja wygasła' });
      return;
    }

    var uid = sess[0].user_id;

    var [cust] = await conn.query(
      'SELECT * FROM customers WHERE owner_id = ?',
      [uid]
    );

    conn.release();
    res.json(cust);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// DODAJ KLIENTA
app.post('/api/customers', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  var fname = req.body.first_name;
  var lname = req.body.last_name;
  var em = req.body.email;
  var ph = req.body.phone;

  if (!fname || !lname || !em) {
    res.status(400).json({ error: 'Podaj imię, nazwisko, email' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    var uid = sess[0].user_id;

    var [dup] = await conn.query(
      'SELECT id FROM customers WHERE email = ?',
      [em]
    );

    if (dup.length > 0) {
      conn.release();
      return res.status(409).json({
        error: 'Conflict',
        message: 'Email już istnieje'
    });
  }

    var [result] = await conn.query(
      'INSERT INTO customers (first_name, last_name, email, phone, owner_id) VALUES (?, ?, ?, ?, ?)',
      [fname, lname, em, ph, uid]
    );

    conn.release();
    res.status(201).json({ id: result.insertId, message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// EDYTUJ KLIENTA
app.put('/api/customers/:id', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  var cid = req.params.id;
  var fname = req.body.first_name;
  var lname = req.body.last_name;
  var em = req.body.email;
  var ph = req.body.phone;

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    var uid = sess[0].user_id;

    var [cust] = await conn.query(
      'SELECT owner_id FROM customers WHERE id = ?',
      [cid]
    );

    if (cust.length === 0) {
      conn.release();
      res.status(404).json({ error: 'Nie znaleziono' });
      return;
    }

    if (cust[0].owner_id !== uid) {
      conn.release();
      res.status(403).json({ error: 'Brak dostępu' });
      return;
    }

    if (fname) await conn.query('UPDATE customers SET first_name = ? WHERE id = ?', [fname, cid]);
    if (lname) await conn.query('UPDATE customers SET last_name = ? WHERE id = ?', [lname, cid]);
    if (em) await conn.query('UPDATE customers SET email = ? WHERE id = ?', [em, cid]);
    if (ph) await conn.query('UPDATE customers SET phone = ? WHERE id = ?', [ph, cid]);

    conn.release();
    res.json({ message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// USUŃ KLIENTA
app.delete('/api/customers/:id', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  var cid = req.params.id;

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    var uid = sess[0].user_id;

    var [cust] = await conn.query(
      'SELECT owner_id FROM customers WHERE id = ?',
      [cid]
    );

    if (cust.length === 0) {
      conn.release();
      res.status(404).json({ error: 'Nie znaleziono' });
      return;
    }

    if (cust[0].owner_id !== uid) {
      conn.release();
      res.status(403).json({ error: 'Brak dostępu' });
      return;
    }

    await conn.query('DELETE FROM customers WHERE id = ?', [cid]);
    conn.release();

    res.json({ message: 'OK' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

// POBIERZ JEDNEGO KLIENTA
app.get('/api/customers/:id', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  var cid = req.params.id;

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    var uid = sess[0].user_id;

    var [cust] = await conn.query(
      'SELECT id, first_name, last_name, email, phone, owner_id FROM customers WHERE id = ? AND owner_id = ?',
      [cid, uid]
    );

    conn.release();

    if (cust.length === 0) {
      res.status(404).json({ error: 'Nie znaleziono' });
      return;
    }

    res.json(cust[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd serwera' });
  }
});

// LISTA UŻYTKOWNIKÓW (ADMIN)
app.get('/api/admin/users', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      var conn = await pool.getConnection();

      var [users] = await conn.query(
        'SELECT id, username, email, role, created_at FROM users'
      );

      conn.release();

      res.status(200).json(users);
    } 
    catch (err) {
      console.log(err);

      res.status(500).json({
        error: 'ServerError',
        message: 'Błąd serwera'
      });
    }
  }
);

// SZUKAJ
app.get('/api/customers/search', async (req, res) => {
  var sid = req.cookies.sessionId;

  if (!sid) {
    res.status(401).json({ error: 'Nie zalogowany' });
    return;
  }

  var lastname = req.query.last_name;

  if (!lastname) {
    res.status(400).json({ error: 'Podaj last_name' });
    return;
  }

  try {
    var conn = await pool.getConnection();
    
    var [sess] = await conn.query(
      'SELECT user_id FROM sessions WHERE session_id = ? AND expires_at > NOW()',
      [sid]
    );

    if (sess.length === 0) {
      conn.release();
      res.status(401).json({ error: 'Nie zalogowany' });
      return;
    }

    var uid = sess[0].user_id;

    var [results] = await conn.query(
      'SELECT * FROM customers WHERE owner_id = ? AND last_name LIKE ?',
      [uid, '%' + lastname + '%']
    );

    conn.release();
    res.json(results);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: 'Błąd' });
  }
});

app.listen(PORT, () => {
  console.log('Serwer na porcie ' + PORT);
});
