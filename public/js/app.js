const API_URL = 'http://localhost:3000/api';
let currentUser = null;
let employees = [];
let leaves = [];
let attendance = [];

// Check authentication
function checkAuth() {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (!token || !user) {
        window.location.href = 'login.html';
        return false;
    }
    
    currentUser = JSON.parse(user);
    updateUserInfo();
    return true;
}

// Logout
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

// Update user info in sidebar
function updateUserInfo() {
    if (currentUser && currentUser.employee) {
        document.getElementById('userName').textContent = 
            `${currentUser.employee.first_name} ${currentUser.employee.last_name}`;
        document.getElementById('userRole').textContent = 
            currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1);
    }
}

// API fetch helper
async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options.headers
    };
    
    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers
        });
        
        if (response.status === 401 || response.status === 403) {
            logout();
            return null;
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        alert('Connection error. Please try again.');
        return null;
    }
}

// Navigation
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            switchPage(page);
        });
    });
}

function switchPage(pageName) {
    // Update active nav item
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.page === pageName) {
            item.classList.add('active');
        }
    });
    
    // Update page visibility
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(`${pageName}Page`).classList.add('active');
    
    // Update page title
    const titles = {
        dashboard: 'Dashboard',
        employees: 'Employee Management',
        leaves: 'Leave Management',
        attendance: 'Attendance Tracking'
    };
    document.getElementById('pageTitle').textContent = titles[pageName];
    
    // Load page data
    switch(pageName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'employees':
            loadEmployees();
            break;
        case 'leaves':
            loadLeaves();
            break;
        case 'attendance':
            loadAttendance();
            break;
    }
}

// Dashboard
async function loadDashboard() {
    const stats = await apiFetch('/dashboard/stats');
    if (stats) {
        document.getElementById('totalEmployees').textContent = stats.totalEmployees || 0;
        document.getElementById('presentToday').textContent = stats.presentToday || 0;
        document.getElementById('pendingLeaves').textContent = stats.pendingLeaves || 0;
        document.getElementById('departments').textContent = stats.departments || 0;
    }
    
    // Load recent leaves
    const leavesData = await apiFetch('/leaves');
    if (leavesData && leavesData.length > 0) {
        const recent = leavesData.slice(0, 5);
        document.getElementById('recentLeaves').innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Employee</th>
                        <th>Type</th>
                        <th>Duration</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${recent.map(leave => `
                        <tr>
                            <td>${leave.first_name} ${leave.last_name}</td>
                            <td>${leave.leave_type}</td>
                            <td>${leave.start_date} to ${leave.end_date}</td>
                            <td><span class="badge badge-${getStatusClass(leave.status)}">${leave.status}</span></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else {
        document.getElementById('recentLeaves').innerHTML = '<div class="empty-state">No leave requests yet</div>';
    }
}

// Employees
async function loadEmployees() {
    employees = await apiFetch('/employees');
    if (employees && employees.length > 0) {
        document.getElementById('employeesTable').innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Department</th>
                        <th>Position</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${employees.map(emp => `
                        <tr>
                            <td>${emp.id}</td>
                            <td>${emp.first_name} ${emp.last_name}</td>
                            <td>${emp.email}</td>
                            <td>${emp.department || '-'}</td>
                            <td>${emp.position || '-'}</td>
                            <td><span class="badge badge-${emp.status === 'active' ? 'success' : 'danger'}">${emp.status}</span></td>
                            <td>
                                <button class="btn btn-small btn-secondary" onclick="editEmployee(${emp.id})">Edit</button>
                                <button class="btn btn-small btn-danger" onclick="deleteEmployee(${emp.id})">Delete</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else {
        document.getElementById('employeesTable').innerHTML = '<div class="empty-state">No employees found</div>';
    }
}

function showAddEmployeeModal() {
    showModal('Add Employee', `
        <form id="employeeForm">
            <div class="form-row">
                <div class="form-group">
                    <label>First Name</label>
                    <input type="text" name="first_name" required>
                </div>
                <div class="form-group">
                    <label>Last Name</label>
                    <input type="text" name="last_name" required>
                </div>
            </div>
            <div class="form-group">
                <label>Email</label>
                <input type="email" name="email" required>
            </div>
            <div class="form-group">
                <label>Phone</label>
                <input type="tel" name="phone">
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Department</label>
                    <input type="text" name="department">
                </div>
                <div class="form-group">
                    <label>Position</label>
                    <input type="text" name="position">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Hire Date</label>
                    <input type="date" name="hire_date">
                </div>
                <div class="form-group">
                    <label>Salary</label>
                    <input type="number" name="salary" step="0.01">
                </div>
            </div>
        </form>
    `, async () => {
        const form = document.getElementById('employeeForm');
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        const result = await apiFetch('/employees', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        if (result) {
            closeModal();
            loadEmployees();
            alert('Employee added successfully!');
        }
    });
}

async function editEmployee(id) {
    const employee = employees.find(e => e.id === id);
    if (!employee) return;
    
    showModal('Edit Employee', `
        <form id="employeeForm">
            <div class="form-row">
                <div class="form-group">
                    <label>First Name</label>
                    <input type="text" name="first_name" value="${employee.first_name}" required>
                </div>
                <div class="form-group">
                    <label>Last Name</label>
                    <input type="text" name="last_name" value="${employee.last_name}" required>
                </div>
            </div>
            <div class="form-group">
                <label>Email</label>
                <input type="email" name="email" value="${employee.email}" required>
            </div>
            <div class="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" value="${employee.phone || ''}">
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Department</label>
                    <input type="text" name="department" value="${employee.department || ''}">
                </div>
                <div class="form-group">
                    <label>Position</label>
                    <input type="text" name="position" value="${employee.position || ''}">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Hire Date</label>
                    <input type="date" name="hire_date" value="${employee.hire_date || ''}">
                </div>
                <div class="form-group">
                    <label>Salary</label>
                    <input type="number" name="salary" value="${employee.salary || ''}" step="0.01">
                </div>
            </div>
            <div class="form-group">
                <label>Status</label>
                <select name="status">
                    <option value="active" ${employee.status === 'active' ? 'selected' : ''}>Active</option>
                    <option value="inactive" ${employee.status === 'inactive' ? 'selected' : ''}>Inactive</option>
                </select>
            </div>
        </form>
    `, async () => {
        const form = document.getElementById('employeeForm');
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        const result = await apiFetch(`/employees/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        
        if (result) {
            closeModal();
            loadEmployees();
            alert('Employee updated successfully!');
        }
    });
}

async function deleteEmployee(id) {
    if (!confirm('Are you sure you want to delete this employee?')) return;
    
    const result = await apiFetch(`/employees/${id}`, {
        method: 'DELETE'
    });
    
    if (result) {
        loadEmployees();
        alert('Employee deleted successfully!');
    }
}

// Leaves
async function loadLeaves() {
    leaves = await apiFetch('/leaves');
    if (leaves && leaves.length > 0) {
        document.getElementById('leavesTable').innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Leave Type</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Days</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${leaves.map(leave => `
                        <tr>
                            <td>${leave.first_name} ${leave.last_name}</td>
                            <td>${leave.department}</td>
                            <td>${leave.leave_type}</td>
                            <td>${leave.start_date}</td>
                            <td>${leave.end_date}</td>
                            <td>${leave.days}</td>
                            <td><span class="badge badge-${getStatusClass(leave.status)}">${leave.status}</span></td>
                            <td>
                                ${leave.status === 'pending' && currentUser.role === 'admin' ? `
                                    <button class="btn btn-small btn-success" onclick="updateLeaveStatus(${leave.id}, 'approved')">Approve</button>
                                    <button class="btn btn-small btn-danger" onclick="updateLeaveStatus(${leave.id}, 'rejected')">Reject</button>
                                ` : '-'}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else {
        document.getElementById('leavesTable').innerHTML = '<div class="empty-state">No leave requests found</div>';
    }
}

function showAddLeaveModal() {
    const employeeOptions = employees.map(emp => 
        `<option value="${emp.id}">${emp.first_name} ${emp.last_name}</option>`
    ).join('');
    
    showModal('Request Leave', `
        <form id="leaveForm">
            <div class="form-group">
                <label>Employee</label>
                <select name="employee_id" required>
                    <option value="">Select Employee</option>
                    ${employeeOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Leave Type</label>
                <select name="leave_type" required>
                    <option value="Annual">Annual Leave</option>
                    <option value="Sick">Sick Leave</option>
                    <option value="Personal">Personal Leave</option>
                    <option value="Maternity">Maternity Leave</option>
                    <option value="Paternity">Paternity Leave</option>
                </select>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Start Date</label>
                    <input type="date" name="start_date" required onchange="calculateDays()">
                </div>
                <div class="form-group">
                    <label>End Date</label>
                    <input type="date" name="end_date" required onchange="calculateDays()">
                </div>
            </div>
            <div class="form-group">
                <label>Number of Days</label>
                <input type="number" name="days" id="leaveDays" required readonly>
            </div>
            <div class="form-group">
                <label>Reason</label>
                <textarea name="reason" rows="3"></textarea>
            </div>
        </form>
    `, async () => {
        const form = document.getElementById('leaveForm');
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        const result = await apiFetch('/leaves', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        if (result) {
            closeModal();
            loadLeaves();
            alert('Leave request submitted successfully!');
        }
    });
}

function calculateDays() {
    const startDate = document.querySelector('[name="start_date"]').value;
    const endDate = document.querySelector('[name="end_date"]').value;
    
    if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
        document.getElementById('leaveDays').value = days > 0 ? days : 0;
    }
}

async function updateLeaveStatus(id, status) {
    const result = await apiFetch(`/leaves/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ 
            status, 
            approved_by: currentUser.employee.id 
        })
    });
    
    if (result) {
        loadLeaves();
        alert(`Leave ${status} successfully!`);
    }
}

// Attendance
async function loadAttendance() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('attendanceDate').value = today;
    await filterAttendance();
}

async function filterAttendance() {
    const date = document.getElementById('attendanceDate').value;
    attendance = await apiFetch(`/attendance?date=${date}`);
    
    if (attendance && attendance.length > 0) {
        document.getElementById('attendanceTable').innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Date</th>
                        <th>Check In</th>
                        <th>Check Out</th>
                        <th>Status</th>
                        <th>Notes</th>
                    </tr>
                </thead>
                <tbody>
                    ${attendance.map(att => `
                        <tr>
                            <td>${att.first_name} ${att.last_name}</td>
                            <td>${att.department}</td>
                            <td>${att.date}</td>
                            <td>${att.check_in || '-'}</td>
                            <td>${att.check_out || '-'}</td>
                            <td><span class="badge badge-${getStatusClass(att.status)}">${att.status}</span></td>
                            <td>${att.notes || '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else {
        document.getElementById('attendanceTable').innerHTML = '<div class="empty-state">No attendance records for this date</div>';
    }
}

function showMarkAttendanceModal() {
    const today = new Date().toISOString().split('T')[0];
    const employeeOptions = employees.map(emp => 
        `<option value="${emp.id}">${emp.first_name} ${emp.last_name}</option>`
    ).join('');
    
    showModal('Mark Attendance', `
        <form id="attendanceForm">
            <div class="form-group">
                <label>Employee</label>
                <select name="employee_id" required>
                    <option value="">Select Employee</option>
                    ${employeeOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Date</label>
                <input type="date" name="date" value="${today}" required>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Check In</label>
                    <input type="time" name="check_in">
                </div>
                <div class="form-group">
                    <label>Check Out</label>
                    <input type="time" name="check_out">
                </div>
            </div>
            <div class="form-group">
                <label>Status</label>
                <select name="status" required>
                    <option value="present">Present</option>
                    <option value="absent">Absent</option>
                    <option value="half-day">Half Day</option>
                    <option value="late">Late</option>
                </select>
            </div>
            <div class="form-group">
                <label>Notes</label>
                <textarea name="notes" rows="2"></textarea>
            </div>
        </form>
    `, async () => {
        const form = document.getElementById('attendanceForm');
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        const result = await apiFetch('/attendance', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        if (result) {
            closeModal();
            loadAttendance();
            alert('Attendance marked successfully!');
        }
    });
}

// Modal helpers
function showModal(title, content, onSubmit) {
    const modalHTML = `
        <div class="modal active" id="mainModal">
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="modal-close" onclick="closeModal()">&times;</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                    <button class="btn btn-primary" onclick="handleModalSubmit()">Submit</button>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('modalContainer').innerHTML = modalHTML;
    window.currentModalSubmit = onSubmit;
}

function closeModal() {
    document.getElementById('modalContainer').innerHTML = '';
    window.currentModalSubmit = null;
}

async function handleModalSubmit() {
    if (window.currentModalSubmit) {
        await window.currentModalSubmit();
    }
}

// Utility functions
function getStatusClass(status) {
    const statusMap = {
        'approved': 'success',
        'pending': 'warning',
        'rejected': 'danger',
        'active': 'success',
        'inactive': 'danger',
        'present': 'success',
        'absent': 'danger',
        'half-day': 'warning',
        'late': 'warning'
    };
    return statusMap[status] || 'info';
}

function updateCurrentDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const today = new Date().toLocaleDateString('en-US', options);
    document.getElementById('currentDate').textContent = today;
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    if (checkAuth()) {
        setupNavigation();
        updateCurrentDate();
        loadDashboard();
        
        // Load employees for dropdowns
        apiFetch('/employees').then(data => {
            employees = data || [];
        });
    }
});
