const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'your-secret-key-change-in-production';

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// JWT Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Initialize default users
const initializeDefaultUsers = () => {
  const defaultUsers = [
    { email: 'admin@company.com', password: 'admin123', role: 'admin' },
    { email: 'employee@company.com', password: 'emp123', role: 'employee' }
  ];

  defaultUsers.forEach(user => {
    db.get('SELECT * FROM users WHERE email = ?', [user.email], (err, row) => {
      if (!row) {
        const hashedPassword = bcrypt.hashSync(user.password, 10);
        db.run('INSERT INTO users (email, password, role) VALUES (?, ?, ?)',
          [user.email, hashedPassword, user.role], function(err) {
            if (!err) {
              // Create employee record
              const names = user.role === 'admin' ? ['Admin', 'User'] : ['John', 'Doe'];
              db.run(`INSERT INTO employees (user_id, first_name, last_name, email, department, position, hire_date, status)
                      VALUES (?, ?, ?, ?, ?, ?, date('now'), 'active')`,
                [this.lastID, names[0], names[1], user.email, 
                 user.role === 'admin' ? 'Administration' : 'Engineering',
                 user.role === 'admin' ? 'System Administrator' : 'Software Developer']);
            }
          });
      }
    });
  });
};

setTimeout(initializeDefaultUsers, 1000);

// ============ AUTH ROUTES ============

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    if (!bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET_KEY, { expiresIn: '24h' });
    
    db.get('SELECT * FROM employees WHERE user_id = ?', [user.id], (err, employee) => {
      res.json({ token, user: { id: user.id, email: user.email, role: user.role, employee } });
    });
  });
});

// ============ EMPLOYEE ROUTES ============

// Get all employees
app.get('/api/employees', authenticateToken, (req, res) => {
  db.all('SELECT * FROM employees ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get single employee
app.get('/api/employees/:id', authenticateToken, (req, res) => {
  db.get('SELECT * FROM employees WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Employee not found' });
    res.json(row);
  });
});

// Create employee
app.post('/api/employees', authenticateToken, (req, res) => {
  const { first_name, last_name, email, phone, department, position, hire_date, salary } = req.body;
  
  db.run(`INSERT INTO employees (first_name, last_name, email, phone, department, position, hire_date, salary)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [first_name, last_name, email, phone, department, position, hire_date, salary],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, message: 'Employee created successfully' });
    });
});

// Update employee
app.put('/api/employees/:id', authenticateToken, (req, res) => {
  const { first_name, last_name, email, phone, department, position, hire_date, salary, status } = req.body;
  
  db.run(`UPDATE employees SET first_name = ?, last_name = ?, email = ?, phone = ?, 
          department = ?, position = ?, hire_date = ?, salary = ?, status = ? WHERE id = ?`,
    [first_name, last_name, email, phone, department, position, hire_date, salary, status, req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Employee updated successfully' });
    });
});

// Delete employee
app.delete('/api/employees/:id', authenticateToken, (req, res) => {
  db.run('DELETE FROM employees WHERE id = ?', [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Employee deleted successfully' });
  });
});

// ============ LEAVE ROUTES ============

// Get all leave requests
app.get('/api/leaves', authenticateToken, (req, res) => {
  const query = `
    SELECT l.*, e.first_name, e.last_name, e.department 
    FROM leave_requests l 
    JOIN employees e ON l.employee_id = e.id 
    ORDER BY l.created_at DESC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get leave requests for specific employee
app.get('/api/leaves/employee/:id', authenticateToken, (req, res) => {
  const query = `
    SELECT l.*, e.first_name, e.last_name 
    FROM leave_requests l 
    JOIN employees e ON l.employee_id = e.id 
    WHERE l.employee_id = ?
    ORDER BY l.created_at DESC
  `;
  db.all(query, [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Create leave request
app.post('/api/leaves', authenticateToken, (req, res) => {
  const { employee_id, leave_type, start_date, end_date, days, reason } = req.body;
  
  db.run(`INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days, reason)
          VALUES (?, ?, ?, ?, ?, ?)`,
    [employee_id, leave_type, start_date, end_date, days, reason],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, message: 'Leave request created successfully' });
    });
});

// Update leave status
app.put('/api/leaves/:id', authenticateToken, (req, res) => {
  const { status, approved_by } = req.body;
  
  db.run(`UPDATE leave_requests SET status = ?, approved_by = ?, approved_at = CURRENT_TIMESTAMP 
          WHERE id = ?`,
    [status, approved_by, req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Leave request updated successfully' });
    });
});

// ============ ATTENDANCE ROUTES ============

// Get attendance records
app.get('/api/attendance', authenticateToken, (req, res) => {
  const { date, employee_id } = req.query;
  let query = `
    SELECT a.*, e.first_name, e.last_name, e.department 
    FROM attendance a 
    JOIN employees e ON a.employee_id = e.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (date) {
    query += ' AND a.date = ?';
    params.push(date);
  }
  if (employee_id) {
    query += ' AND a.employee_id = ?';
    params.push(employee_id);
  }
  
  query += ' ORDER BY a.date DESC, a.created_at DESC';
  
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Mark attendance
app.post('/api/attendance', authenticateToken, (req, res) => {
  const { employee_id, date, check_in, check_out, status, notes } = req.body;
  
  db.run(`INSERT INTO attendance (employee_id, date, check_in, check_out, status, notes)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(employee_id, date) DO UPDATE SET
          check_in = excluded.check_in,
          check_out = excluded.check_out,
          status = excluded.status,
          notes = excluded.notes`,
    [employee_id, date, check_in, check_out, status, notes],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, message: 'Attendance marked successfully' });
    });
});

// ============ DASHBOARD STATS ============

app.get('/api/dashboard/stats', authenticateToken, (req, res) => {
  const stats = {};
  
  db.get('SELECT COUNT(*) as total FROM employees WHERE status = "active"', [], (err, row) => {
    stats.totalEmployees = row?.total || 0;
    
    db.get('SELECT COUNT(*) as total FROM leave_requests WHERE status = "pending"', [], (err, row) => {
      stats.pendingLeaves = row?.total || 0;
      
      db.get(`SELECT COUNT(*) as total FROM attendance WHERE date = date('now') AND status = 'present'`, [], (err, row) => {
        stats.presentToday = row?.total || 0;
        
        db.get('SELECT COUNT(DISTINCT department) as total FROM employees', [], (err, row) => {
          stats.departments = row?.total || 0;
          res.json(stats);
        });
      });
    });
  });
});

// Serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✅ Employee Management App running on http://localhost:${PORT}`);
});
