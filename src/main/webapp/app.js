const API = 'api';
const $ = (id) => document.getElementById(id);

const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));

async function request(path, options = {}) {
    const response = await fetch(`${API}/${path}`, {
        credentials: 'same-origin',
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({
        error: 'Unexpected server response'
    }));

    if (!response.ok) {
        if (
            response.status === 401 &&
            !location.pathname.endsWith('html.html') &&
            !location.pathname.endsWith('register.html') &&
            !location.pathname.endsWith('admin-login.html')
        ) {
            if (location.pathname.endsWith('admin.html')) {
                window.location.replace('admin-login.html');
            } else {
                window.location.replace('html.html');
            }
        }

        throw new Error(data.error || 'Request failed');
    }

    return data;
}

function message(text, good = false, target = 'formMessage') {
    const element = $(target);

    if (element) {
        element.textContent = text;
        element.style.color = good ? '#15803d' : '#b91c1c';
    } else {
        alert(text);
    }
}

function showPassword() {
    const password = $('password');
    const button = document.querySelector('.show-password');
    if (!password) return;

    if (password.type === 'password') {
        password.type = 'text';
        if (button) button.textContent = '🙈';
    } else {
        password.type = 'password';
        if (button) button.textContent = '👁️';
    }
}


/* =====================================================
   2. LOGOUT
   Student -> html.html
   Admin   -> admin-login.html
   ===================================================== */

async function logout() {
    const isAdminPage = location.pathname.endsWith('admin.html');
    try {
        await request('logout', {
            method: 'POST',
            body: '{}'
        });
    } catch (error) {
        console.error('Logout request failed:', error);
    }

    window.location.replace(isAdminPage ? 'admin-login.html' : 'html.html');
}


/* =====================================================
   3. DATE AND COMPLAINT TABLE HELPERS
   ===================================================== */

function dateText(value) {
    if (!value) return '—';

    const date = new Date(value);

    return isNaN(date)
        ? String(value)
        : date.toLocaleDateString();
}

function statusLink(complaint) {
    return `<a href="complaint-status.html?id=${encodeURIComponent(
        complaint.publicId
    )}">View</a>`;
}

function rowCells(complaint, includeLink = false) {
    return `<tr>
        <td>${esc(complaint.publicId)}</td>
        <td>${esc(complaint.category)}</td>
        <td>${esc(complaint.roomNumber)}</td>
        <td>${esc(dateText(complaint.createdAt))}</td>
        <td>${esc(complaint.priority)}</td>
        <td>${esc(complaint.status)}</td>
        ${includeLink ? `<td>${statusLink(complaint)}</td>` : ''}
    </tr>`;
}


/* =====================================================
   4. LOGGED-IN USER DETAILS
   ===================================================== */

async function loadUser() {
    const user = await request('me');
    const name = user.name || user.studentId;

    document.querySelectorAll('.student-info, .user')
        .forEach(element => {
            element.textContent = name;
        });

    if ($('studentId')) {
        $('studentId').value = user.studentId || '';
    }

    if ($('profileStudentId')) {
        $('profileStudentId').value = user.studentId || '';
    }

    if ($('profileName')) {
        $('profileName').value = user.name || '';
    }

    if ($('profileEmail')) {
        $('profileEmail').value = user.email || '';
    }

    if ($('profileFloor')) {
        $('profileFloor').value = user.floor || '';
    }

    if ($('profileRoom')) {
        $('profileRoom').value = user.roomNumber || '';
    }

    return user;
}


/* =====================================================
   5. LOAD COMPLAINTS AND COMPLAINT STATUS
   ===================================================== */

async function loadComplaints() {
    const complaints = await request('complaints');

    const totalEl = $('totalComplaints');
    const pendingEl = $('pendingComplaints');
    const progressEl = $('progressComplaints');
    const resolvedEl = $('resolvedComplaints');

    if (totalEl) {
        totalEl.textContent = complaints.length;
    }

    if (pendingEl) {
        pendingEl.textContent = complaints.filter(
            c => c.status === 'Pending'
        ).length;
    }

    if (progressEl) {
        progressEl.textContent = complaints.filter(
            c => c.status === 'In Progress'
        ).length;
    }

    if (resolvedEl) {
        resolvedEl.textContent = complaints.filter(
            c => c.status === 'Resolved'
        ).length;
    }

    document.querySelectorAll('tbody').forEach(tableBody => {
        if (
            tableBody.id === 'adminComplaints' ||
            tableBody.id === 'staffComplaints'
        ) {
            return;
        }

        const table = tableBody.closest('table');
        if (!table) return;

        const title = (document.title || '').toLowerCase();

        if (
            title.includes('my complaints') ||
            table.closest('.my-complaints-section')
        ) {
            tableBody.innerHTML = complaints.length
                ? complaints.map(c => rowCells(c, true)).join('')
                : '<tr><td colspan="7">No complaints yet.</td></tr>';

        } else if (title.includes('history')) {
            tableBody.innerHTML = complaints.length
                ? complaints.map(c => rowCells(c, true)).join('')
                : '<tr><td colspan="7">No complaint history yet.</td></tr>';

        } else if (title.startsWith('home')) {
            tableBody.innerHTML = complaints.length
                ? complaints.slice(0, 5).map(c => `
                    <tr>
                        <td>${esc(c.publicId)}</td>
                        <td>${esc(c.category)}</td>
                        <td>${esc(c.roomNumber)}</td>
                        <td>${esc(c.status)}</td>
                    </tr>
                `).join('')
                : '<tr><td colspan="4">No complaints yet.</td></tr>';
        }
    });

    const statusId = new URLSearchParams(location.search).get('id');

    if (!location.pathname.endsWith('complaint-status.html')) {
        return;
    }

    const complaint = complaints.find(c => c.publicId === statusId);

    if (!complaint) {
        if ($('statusMessage')) {
            $('statusMessage').textContent =
                'Complaint not found. Please check the complaint ID.';
        }
        return;
    }

    const setText = (id, value) => {
        if ($(id)) $(id).textContent = value || '—';
    };

    setText('statusComplaintId', complaint.publicId);
    setText('statusCategory', complaint.category);
    setText('statusPriority', complaint.priority);
    setText('statusFloor', complaint.floor);
    setText('statusRoom', complaint.roomNumber);
    setText('statusValue', complaint.status);
    setText('statusDescription', complaint.description);
    setText('submittedDate', dateText(complaint.createdAt));
    setText('lastUpdated', dateText(complaint.updatedAt));
    setText('resolutionNote', complaint.resolutionNote || 'No resolution note yet.');
    setText('statusStaffName', complaint.assignedStaff || 'Staff not assigned yet');
    setText('statusStaffRole', complaint.assignedStaff ? 'Assigned to this complaint' : 'Staff details will appear after assignment.');

    if ($('statusMessage')) {
        $('statusMessage').textContent =
            `Track the progress and updates for ${complaint.publicId}.`;
    }

    const normalizedStatus = String(complaint.status || 'Pending').toLowerCase();
    const stepIds = ['stepSubmitted', 'stepPending', 'stepAssigned', 'stepProgress', 'stepResolved'];
    const steps = stepIds.map(id => $(id)).filter(Boolean);
    const stepIndex = normalizedStatus === 'resolved' ? 4
        : normalizedStatus === 'in progress' ? 3
        : normalizedStatus === 'assigned' ? 2
        : normalizedStatus === 'rejected' ? 1 : 1;

    steps.forEach((step, index) => {
        step.classList.remove('done', 'current');
        const state = step.querySelector('.tracking-step-state');
        if (index < stepIndex || normalizedStatus === 'resolved') {
            step.classList.add('done');
            if (state) state.textContent = 'Completed';
        } else if (index === stepIndex && normalizedStatus !== 'resolved') {
            step.classList.add('current');
            if (state) state.textContent = normalizedStatus === 'rejected' ? 'Rejected' : 'Current';
        } else if (state) {
            state.textContent = 'Waiting';
        }
    });

    if (normalizedStatus === 'pending' && $('stepPending')) {
        $('stepPending').classList.add('pending-current');
    }
    if (normalizedStatus === 'assigned' && $('stepAssigned')) {
        $('stepAssigned').classList.add('assigned-current');
    }

    if (steps[0]) {
        steps[0].classList.add('done');
        const state = steps[0].querySelector('.tracking-step-state');
        if (state) state.textContent = 'Completed';
    }

    if (normalizedStatus === 'assigned' || normalizedStatus === 'in progress' || normalizedStatus === 'resolved') {
        const pendingStep = $('stepPending');
        if (pendingStep) {
            pendingStep.classList.add('done');
            pendingStep.classList.remove('current');
            const state = pendingStep.querySelector('.tracking-step-state');
            if (state) state.textContent = 'Completed';
        }
    }

    if (normalizedStatus === 'in progress' || normalizedStatus === 'resolved') {
        const assignedStep = $('stepAssigned');
        if (assignedStep) {
            assignedStep.classList.add('done');
            assignedStep.classList.remove('current');
            const state = assignedStep.querySelector('.tracking-step-state');
            if (state) state.textContent = 'Completed';
        }
        setText('assignedStepNote', complaint.assignedStaff || 'Staff assigned');
    }

    if (normalizedStatus === 'resolved') {
        const progressStep = $('stepProgress');
        if (progressStep) {
            progressStep.classList.add('done');
            progressStep.classList.remove('current');
            const state = progressStep.querySelector('.tracking-step-state');
            if (state) state.textContent = 'Completed';
        }
        const badge = $('statusBadge');
        if (badge) {
            badge.textContent = 'Resolved';
            badge.classList.add('resolved');
        }
        if ($('resolvedSuccess')) $('resolvedSuccess').hidden = false;
        setText('resolvedDate', `Resolved on ${dateText(complaint.updatedAt)}`);
        if ($('feedbackSection')) $('feedbackSection').hidden = false;
    } else {
        const badge = $('statusBadge');
        if (badge) badge.textContent = complaint.status || 'Pending';
    }

    if ($('progressCount')) {
        const completed = normalizedStatus === 'resolved' ? 5
            : normalizedStatus === 'in progress' ? 3
            : normalizedStatus === 'assigned' ? 2 : 1;
        $('progressCount').textContent = `${completed} / 5 completed`;
    }

    if ($('staffAssignmentBadge')) {
        const assigned = Boolean(complaint.assignedStaff);
        $('staffAssignmentBadge').textContent = assigned ? 'Assigned' : 'Not assigned';
        $('staffAssignmentBadge').classList.toggle('is-assigned', assigned);
    }

    let selectedRating = 0;
    const starButtons = document.querySelectorAll('#feedbackStars button');
    const ratingLabels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
    starButtons.forEach(button => {
        button.addEventListener('click', () => {
            selectedRating = Number(button.dataset.rating);
            starButtons.forEach(star => {
                star.classList.toggle('selected', Number(star.dataset.rating) <= selectedRating);
                star.setAttribute('aria-checked', Number(star.dataset.rating) === selectedRating ? 'true' : 'false');
            });
            setText('ratingCaption', `${selectedRating} / 5 — ${ratingLabels[selectedRating]}`);
            if ($('feedbackBtn')) $('feedbackBtn').disabled = !($('feedbackComment')?.value.trim());
        });
    });

    if ($('feedbackComment')) {
        $('feedbackComment').addEventListener('input', () => {
            if ($('feedbackBtn')) $('feedbackBtn').disabled = !(selectedRating > 0 && $('feedbackComment').value.trim());
        });
    }

    if ($('feedbackBtn')) {
        $('feedbackBtn').onclick = async () => {
            const comment = $('feedbackComment')?.value.trim() || '';
            if (!selectedRating) {
                setText('feedbackMessage', 'Please select a star rating.');
                return;
            }
            if (!comment) {
                setText('feedbackMessage', 'Please write your feedback.');
                return;
            }
            try {
                $('feedbackBtn').disabled = true;
                await request(`complaints/${encodeURIComponent(complaint.publicId)}/feedback`, {
                    method: 'POST',
                    body: JSON.stringify({ rating: selectedRating, comments: comment })
                });
                setText('feedbackMessage', 'Thank you! Your feedback has been saved.');
                $('feedbackBtn').textContent = 'Feedback Submitted';
            } catch (error) {
                setText('feedbackMessage', error.message);
                $('feedbackBtn').disabled = false;
            }
        };
    }
}


/* =====================================================
   6. STUDENT / STAFF LOGIN (EMAIL OTP REQUIRED)
   ===================================================== */

let loginOtpSent = false;

async function sendStudentLoginOtp() {
    const btn = $('loginSubmitBtn');
    const loginId = $('userid')?.value.trim() || '';
    const password = $('password')?.value || '';

    if (!loginId || !password) {
        message('Please enter your Student ID/Email and password.');
        return;
    }

    try {
        if (btn) btn.disabled = true;
        message('Sending OTP to your registered email...', true);

        const data = await request('login/send-otp', {
            method: 'POST',
            body: JSON.stringify({
                studentId: loginId,
                password: password
            })
        });

        loginOtpSent = true;
        if ($('loginOtpSection')) $('loginOtpSection').style.display = 'block';
        if ($('loginOtp')) {
            $('loginOtp').required = true;
            $('loginOtp').value = '';
            $('loginOtp').focus();
        }
        if ($('userid')) $('userid').readOnly = true;
        if ($('password')) $('password').readOnly = true;
        if (btn) btn.textContent = 'Verify OTP & Login';
        message(data.message || 'OTP sent to your registered email.', true);
    } catch (error) {
        message(error.message);
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function loginSubmit(event) {
    event.preventDefault();

    if (!loginOtpSent) {
        await sendStudentLoginOtp();
        return;
    }

    const btn = $('loginSubmitBtn');
    const otp = $('loginOtp')?.value.trim() || '';

    if (!/^\d{6}$/.test(otp)) {
        message('Please enter the 6-digit OTP sent to your registered email.');
        return;
    }

    try {
        if (btn) btn.disabled = true;
        message('Verifying OTP...', true);

        const data = await request('login', {
            method: 'POST',
            body: JSON.stringify({
                studentId: $('userid').value.trim(),
                password: $('password').value,
                otp: otp
            })
        });

        if (!data.redirect) {
            throw new Error('Login response did not contain a redirect.');
        }

        location.href = data.redirect;
    } catch (error) {
        message(error.message);
    } finally {
        if (btn) btn.disabled = false;
    }
}


/* =====================================================
   7. ADMIN LOGIN (EMAIL OTP REQUIRED)
   ===================================================== */

let adminOtpSent = false;

async function sendAdminLoginOtp() {
    const button = $('adminLoginSubmitBtn');
    const loginId = $('userid')?.value.trim() || '';
    const password = $('password')?.value || '';

    if (!loginId || !password) {
        message('Please enter your Admin ID/Email and password.');
        return;
    }

    try {
        if (button) button.disabled = true;
        message('Checking credentials and sending OTP...', true);

        const data = await request('login/send-otp', {
            method: 'POST',
            body: JSON.stringify({
                studentId: loginId,
                password: password,
                requestedRole: 'ADMIN'
            })
        });

        adminOtpSent = true;
        if ($('adminOtpSection')) $('adminOtpSection').style.display = 'block';
        if ($('adminOtp')) {
            $('adminOtp').required = true;
            $('adminOtp').value = '';
            $('adminOtp').focus();
        }
        if ($('userid')) $('userid').readOnly = true;
        if ($('password')) $('password').readOnly = true;
        const label = button?.querySelector('span');
        if (label) label.textContent = 'Verify OTP & Sign in';
        message(data.message || 'OTP sent to your registered email.', true);
    } catch (error) {
        message(error.message);
    } finally {
        if (button) button.disabled = false;
    }
}

async function adminLoginSubmit(event) {
    event.preventDefault();

    if (!adminOtpSent) {
        await sendAdminLoginOtp();
        return;
    }

    const button = $('adminLoginSubmitBtn');
    const otp = $('adminOtp')?.value.trim() || '';

    if (!/^\d{6}$/.test(otp)) {
        message('Please enter the 6-digit OTP sent to your registered email.');
        return;
    }

    try {
        if (button) button.disabled = true;
        message('Verifying admin OTP...', true);

        const data = await request('login', {
            method: 'POST',
            body: JSON.stringify({
                studentId: $('userid').value.trim(),
                password: $('password').value,
                otp: otp,
                requestedRole: 'ADMIN'
            })
        });

        if (!data.redirect || data.redirect !== 'admin.html') {
            throw new Error(
                'Admin login failed or this account is not an admin.'
            );
        }

        window.location.href = 'admin.html';
    } catch (error) {
        message(error.message);
    } finally {
        if (button) button.disabled = false;
    }
}


/* =====================================================
   8. STUDENT REGISTRATION (EMAIL OTP REQUIRED)
   ===================================================== */

async function sendRegistrationOtp() {
    const sendBtn = $('sendRegOtpBtn');
    const name = $('regName')?.value.trim() || '';
    const studentId = $('regStudentId')?.value.trim() || '';
    const email = $('regEmail')?.value.trim() || '';
    const password = $('regPassword')?.value || '';

    if (!name || !studentId || !email || !email.includes('@') || password.length < 8) {
        message('Enter Full Name, Student ID, valid Email, and Password (min 8 characters) first.');
        return;
    }

    try {
        if (sendBtn) sendBtn.disabled = true;
        message('Sending 6-digit OTP to your email...', true);

        const data = await request('register/send-otp', {
            method: 'POST',
            body: JSON.stringify({
                name: name,
                studentId: studentId,
                email: email,
                password: password
            })
        });

        if ($('regOtp')) {
            $('regOtp').disabled = false;
            $('regOtp').required = true;
            $('regOtp').value = '';
            $('regOtp').focus();
        }
        if ($('registerSubmitBtn')) {
            $('registerSubmitBtn').disabled = false;
        }
        if ($('regEmail')) {
            $('regEmail').readOnly = true;
        }
        if (sendBtn) sendBtn.textContent = 'Resend OTP';
        message(data.message || 'OTP sent to your email!', true);
    } catch (error) {
        message(error.message);
    } finally {
        if (sendBtn) sendBtn.disabled = false;
    }
}

async function registerSubmit(event) {
    event.preventDefault();

    const otp = $('regOtp')?.value.trim() || '';
    if (!/^\d{6}$/.test(otp)) {
        message('Please click Send OTP and enter the 6-digit OTP sent to your email.');
        return;
    }

    const submitBtn = $('registerSubmitBtn');

    try {
        if (submitBtn) submitBtn.disabled = true;
        message('Verifying OTP and creating account...', true);

        const data = await request('register', {
            method: 'POST',
            body: JSON.stringify({
                name: $('regName').value.trim(),
                studentId: $('regStudentId').value.trim(),
                email: $('regEmail').value.trim(),
                password: $('regPassword').value,
                floor: $('regFloor').value,
                roomNumber: $('regRoom').value.trim(),
                otp: otp
            })
        });

        location.href = data.redirect || 'home.html';
    } catch (error) {
        message(error.message);
        if (submitBtn) submitBtn.disabled = false;
    }
}


/* =====================================================
   9. ADMIN CREATES STAFF ACCOUNT
   ===================================================== */

async function createStaffSubmit(event) {
    event.preventDefault();

    try {
        const data = await request('admin/staff', {
            method: 'POST',
            body: JSON.stringify({
                name: $('staffName').value.trim(),
                studentId: $('staffId').value.trim(),
                email: $('staffEmail').value.trim(),
                password: $('staffPassword').value,
                floor: $('staffFloor')
                    ? $('staffFloor').value.trim()
                    : ''
            })
        });

        message(
            data.message || 'Staff account created successfully!',
            true,
            'staffFormMessage'
        );

        $('createStaffForm').reset();
        await loadAdmin();

    } catch (error) {
        message(error.message, false, 'staffFormMessage');
    }
}


/* =====================================================
   10. SUBMIT A COMPLAINT
   ===================================================== */

async function complaintSubmit(event) {
    event.preventDefault();

    try {
        const data = await request('complaints', {
            method: 'POST',
            body: JSON.stringify({
                floor: $('floor').value,
                roomNumber: $('roomNumber').value.trim(),
                category: $('category').value,
                description: $('description').value.trim()
            })
        });

        alert(
            `Complaint submitted: ${data.publicId}
` +
            `ML category: ${data.prediction.category}
` +
            `Predicted priority: ${data.prediction.priority}
` +
            `Expected resolution: ${data.prediction.expectedDays} day(s)`
        );

        location.href =
            `complaint-status.html?id=${encodeURIComponent(data.publicId)}`;

    } catch (error) {
        message(error.message);
    }
}


/* =====================================================
   11. ADMIN DASHBOARD
   ===================================================== */

async function loadAdmin() {
    let complaints = [];
let completedComplaints = [];
let staff = [];
let feedback = [];
let complaintError = '';
let staffError = '';
let completedError = '';

    try {
        complaints = await request('admin/complaints');

        
    } catch (error) {
        complaintError = error.message || 'Could not load complaints.';
    }

    try {
        completedComplaints = await request('admin/completed-complaints');
    } catch (error) {
        completedError = error.message || 'Could not load completed complaints.';
    }






    try {
        staff = await request('staff');
    } catch (error) {
        staffError = error.message || 'Could not load staff.';
    }

    if ($('adminFeedback')) {
        $('adminFeedback').innerHTML =
            '<tr><td colspan="6">Loading feedback...</td></tr>';
        try {
            feedback = await request('admin/feedback');
            $('adminFeedback').innerHTML = feedback.length
                ? feedback.map(f => {
                    const rating = Math.max(0, Math.min(5, Number(f.rating) || 0));
                    return `
                    <tr>
                        <td>${esc(f.complaintId || 'Complaint unavailable')}</td>
                        <td>
                            <strong>${esc(f.studentName || 'Student')}</strong><br>
                            <small>${esc(f.studentId || '')}</small>
                        </td>
                        <td>${esc(f.assignedStaff || 'Not assigned')}</td>
                        <td>
                            <span class="feedback-rating">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</span><br>
                            <small>${rating} / 5</small>
                        </td>
                        <td class="feedback-comment">${esc((f.comments || '').trim() || 'No written comment')}</td>
                        <td>${esc(dateText(f.createdAt))}</td>
                    </tr>`;
                }).join('')
                : '<tr><td colspan="6">No user feedback submitted yet. Feedback appears here after a student submits it for a resolved complaint.</td></tr>';
        } catch (error) {
            console.error('Admin feedback loading failed:', error);
            $('adminFeedback').innerHTML =
                `<tr><td colspan="6">Feedback could not be loaded: ${esc(error.message || 'Unknown error')}. Check admin login and Tomcat server.</td></tr>`;
        }
    }
if ($('completedComplaintsTable')) {
    if (completedError) {
        $('completedComplaintsTable').innerHTML =
            `<tr><td colspan="7">Could not load completed complaints: ${esc(completedError)}</td></tr>`;
    } else {
        $('completedComplaintsTable').innerHTML =
            completedComplaints.length
                ? completedComplaints.map(c => `
                    <tr>
                        <td>${esc(c.publicId)}</td>
                        <td>${esc(c.name)}<br><small>${esc(c.studentId)}</small></td>
                        <td><strong>${esc(c.category)}</strong><br>${esc(c.description)}</td>
                        <td>${esc(c.priority)}</td>
                        <td>${esc(c.assignedStaff || 'Not assigned')}</td>
                        <td>${esc(c.resolutionNote || 'No resolution note')}</td>
                        <td>${esc(dateText(c.updatedAt || c.createdAt))}</td>
                    </tr>
                `).join('')
                : '<tr><td colspan="7">No completed complaints yet.</td></tr>';
    }
}
if ($('totalCount')) {
    $('totalCount').textContent =
        complaintError || completedError
            ? '!'
            : complaints.length + completedComplaints.length;
}

    if ($('pendingCount')) {
        $('pendingCount').textContent = complaintError
            ? '!'
            : complaints.filter(
                c => c.status === 'Pending' || c.status === 'Assigned'
            ).length;
    }

    if ($('progressCount')) {
        $('progressCount').textContent = complaintError
            ? '!'
            : complaints.filter(
                c => c.status === 'In Progress'
            ).length;
    }

    if ($('resolvedCount')) {
    $('resolvedCount').textContent = completedError
        ? '!'
        : completedComplaints.length;
}
    const staffOptions = staff.map(s => `
        <option value="${esc(s.id)}">
            ${esc(s.name)} (${esc(s.studentId)})
        </option>
    `).join('');

    if ($('staffList')) {
        $('staffList').innerHTML = staffError
            ? `<p class="error-message">Could not load staff: ${esc(staffError)}</p>`
            : (
                staff.length
                    ? staff.map(s => `
                        <div class="staff-list-item">
                            <strong>${esc(s.name)}</strong> —
                            ${esc(s.studentId)} —
                            ${esc(s.email)}
                        </div>
                    `).join('')
                    : 'No staff accounts yet. Use the form above to create the first staff account.'
            );
    }

    if (!$('adminComplaints')) return;

    if (complaintError) {
        $('adminComplaints').innerHTML = `
            <tr>
                <td colspan="7">
                    Could not load complaints: ${esc(complaintError)}.
                    Check login session, database connection and Tomcat logs.
                </td>
            </tr>
        `;
        return;
    }

    const priorityOrder = ['High', 'Medium', 'Low'];
    const priorityRank = { high: 1, medium: 2, low: 3 };
    const normalizedPriority = value => String(value || '').trim().toLowerCase();
    const sortedComplaints = complaints.slice().sort((a, b) => {
        const rankA = priorityRank[normalizedPriority(a.priority)] || 99;
        const rankB = priorityRank[normalizedPriority(b.priority)] || 99;
        return rankA - rankB || new Date(a.createdAt) - new Date(b.createdAt) || Number(a.id) - Number(b.id);
    });

    const activePriority = priorityOrder.find(priority =>
    sortedComplaints.some(c =>
        normalizedPriority(c.priority) === normalizedPriority(priority)
        && !c.assignedStaffId
        && !['Resolved', 'Rejected'].includes(c.status)
    )
);
    const firstAssignable = sortedComplaints
        .filter(c => normalizedPriority(c.priority) === normalizedPriority(activePriority)
            && c.status === 'Pending' && !c.assignedStaffId)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || Number(a.id) - Number(b.id))[0];

    if (!window.adminSelectedPriority) {
        window.adminSelectedPriority = activePriority || 'High';
    }
    document.querySelectorAll('[data-priority-filter]').forEach(button => {
        if (!button.dataset.bound) {
            button.dataset.bound = '1';
            button.addEventListener('click', () => {
                window.adminSelectedPriority = button.dataset.priorityFilter;
                document.querySelectorAll('[data-priority-filter]').forEach(tab => {
                    const selected = tab.dataset.priorityFilter === window.adminSelectedPriority;
                    tab.classList.toggle('active', selected);
                    tab.setAttribute('aria-pressed', selected ? 'true' : 'false');
                });
                renderAdminPriorityComplaints(sortedComplaints, staffOptions, activePriority, firstAssignable, priorityRank);
            });
        }
    });
    priorityOrder.forEach(priority => {
        const count = sortedComplaints.filter(c => normalizedPriority(c.priority) === normalizedPriority(priority)).length;
        const countElement = $(`${normalizedPriority(priority)}ComplaintCount`);
        if (countElement) countElement.textContent = count;
    });
    document.querySelectorAll('[data-priority-filter]').forEach(tab => {
        const selected = tab.dataset.priorityFilter === window.adminSelectedPriority;
        tab.classList.toggle('active', selected);
        tab.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });

    renderAdminPriorityComplaints(sortedComplaints, staffOptions, activePriority, firstAssignable, priorityRank);

    const searchBox = $('complaintSearch');
    if (searchBox && !searchBox.dataset.bound) {
        searchBox.dataset.bound = '1';
        searchBox.addEventListener('input', () => applyAdminComplaintSearch());
    }
    applyAdminComplaintSearch();
}

function applyAdminComplaintSearch() {
    const term = ($('complaintSearch')?.value || '').trim().toLowerCase();
    document.querySelectorAll('#adminComplaints tr[data-complaint-row]').forEach(row => {
        row.hidden = Boolean(term) && !row.textContent.toLowerCase().includes(term);
    });
}

function renderAdminPriorityComplaints(complaints, staffOptions, activePriority, firstAssignable, priorityRank) {
    const tbody = $('adminComplaints');
    if (!tbody) return;
    const selectedPriority = window.adminSelectedPriority || activePriority || 'High';
    const visibleComplaints = complaints.filter(c =>
        String(c.priority || '').trim().toLowerCase() === selectedPriority.toLowerCase()
    );

    if (!visibleComplaints.length) {
        tbody.innerHTML = `<tr><td colspan="8">No ${esc(selectedPriority)} priority complaints.</td></tr>`;
        return;
    }

    tbody.innerHTML = visibleComplaints.map(c => {
        const isCurrentTier = String(c.priority || '').trim().toLowerCase() === String(activePriority || '').toLowerCase();
        const isAssignable = isCurrentTier && firstAssignable && String(firstAssignable.id) === String(c.id);
        const isAssigned = Boolean(c.assignedStaffId);
       const canUpdate = isAssigned && !['Resolved', 'Rejected'].includes(c.status);
        const showAssignmentControls = Boolean(isAssignable);
        const showActionControls = Boolean(canUpdate);
        const statusCell = showActionControls ? `
            <select id="st-${esc(c.id)}">
                ${['Assigned', 'In Progress', 'Resolved', 'Rejected'].map(status => `
                    <option value="${esc(status)}" ${c.status === status ? 'selected' : ''}>${esc(status)}</option>
                `).join('')}
            </select>
            <input id="note-${esc(c.id)}" placeholder="Resolution note" value="${esc(c.resolutionNote || '')}">
        ` : '<span class="locked-control-placeholder">—</span>';
        const assignmentCell = showAssignmentControls ? `
            <select id="assign-${esc(c.id)}">
                <option value="">Select staff</option>${staffOptions}
            </select>
            <button type="button" onclick="assignStaff('${esc(c.publicId)}', ${Number(c.id)})">Assign</button>
        ` : (showActionControls ? `<span>${esc(c.assignedStaff || 'Assigned')}</span>` : '<span class="locked-control-placeholder">—</span>');
        const actionCell = showActionControls ? `
            <button type="button" onclick="updateAdmin('${esc(c.publicId)}', ${Number(c.id)})">Save status</button>
        ` : '<span class="locked-control-placeholder">—</span>';

        return `<tr data-complaint-row="true" class="${showAssignmentControls ? 'queue-row' : ''}">
            <td>${esc(c.publicId)}</td>
            <td>${esc(c.name)}<br>${esc(c.studentId)}</td>
            <td><strong>${esc(c.category)}</strong><br>${esc(c.description)}<br><small>Submitted: ${esc(dateText(c.createdAt))}</small></td>
            <td><span class="priority-badge priority-${esc(String(c.priority || 'Medium').toLowerCase())}">${esc(c.priority || 'Medium')}</span></td>
            <td><strong>${esc(c.predictedCategory || '—')}</strong><br><span class="ml-prediction-label">ML predicted priority: ${esc(c.predictedPriority || 'Not available')}</span><br><small>Estimated: ${esc(c.expectedDays || 3)} day(s)</small></td>
            <td>${statusCell}</td>
            <td>${assignmentCell}</td>
            <td>${actionCell}</td>
        </tr>`;
    }).join('');

    visibleComplaints.forEach(c => {
        const select = $(`assign-${c.id}`);
        if (select && c.assignedStaffId) select.value = String(c.assignedStaffId);
    });
    applyAdminComplaintSearch();
}


/* =====================================================
   12. ASSIGN STAFF TO COMPLAINT
   ===================================================== */

async function assignStaff(publicId, id) {
    const staffId = $(`assign-${id}`)?.value;

    if (!staffId) {
        alert('Please select a staff member first.');
        return;
    }

    try {
        await request(
            `admin/complaints/${encodeURIComponent(publicId)}/assign`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    staffId: Number(staffId)
                })
            }
        );

        alert('Staff assigned successfully.');
        await loadAdmin();

    } catch (error) {
        if ((error.message || '').includes('Please handle the previous complaint first')) {
            alert('Please handle the previous complaint first!');
        } else {
            alert(error.message);
        }
    }
}


/* =====================================================
   13. ADMIN UPDATES COMPLAINT STATUS
   ===================================================== */

async function updateAdmin(publicId, id) {
    try {
        await request(
            `admin/complaints/${encodeURIComponent(publicId)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    status: $(`st-${id}`).value,
                    note: $(`note-${id}`).value
                })
            }
        );

        alert('Status updated successfully.');
        await loadAdmin();

    } catch (error) {
        alert(error.message);
    }
}


/* =====================================================
   14. STAFF DASHBOARD
   ===================================================== */

async function loadStaff() {
    const complaints = await request('staff/complaints');

    if (!$('staffComplaints')) return;

    $('staffComplaints').innerHTML = complaints.length
        ? complaints.map(c => `
            <tr>
                <td>${esc(c.publicId)}</td>
                <td>
                    ${esc(c.name)}<br>
                    ${esc(c.floor)} / ${esc(c.roomNumber)}
                </td>
                <td>
                    ${esc(c.category)}<br>
                    ${esc(c.description)}
                </td>
                <td>${esc(c.priority)}</td>
                <td>${esc(c.status)}</td>
                <td>
                    <select id="staff-st-${esc(c.id)}">
                        <option value="In Progress"
                            ${c.status === 'In Progress' ? 'selected' : ''}>
                            In Progress
                        </option>
                        <option value="Resolved"
                            ${c.status === 'Resolved' ? 'selected' : ''}>
                            Resolved
                        </option>
                    </select>
                </td>
                <td>
                    <input id="staff-note-${esc(c.id)}"
                        value="${esc(c.resolutionNote || '')}"
                        placeholder="Work done / note">
                </td>
                <td>
                    <button type="button"
                        onclick="updateStaff('${esc(c.publicId)}', ${Number(c.id)})">
                        Save
                    </button>
                </td>
            </tr>
        `).join('')
        : '<tr><td colspan="8">No complaints assigned to you.</td></tr>';
}


/* =====================================================
   15. STAFF UPDATES COMPLAINT STATUS
   ===================================================== */

async function updateStaff(publicId, id) {
    try {
        await request(
            `staff/complaints/${encodeURIComponent(publicId)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    status: $(`staff-st-${id}`).value,
                    note: $(`staff-note-${id}`).value
                })
            }
        );

        alert('Progress updated successfully.');
        await loadStaff();

    } catch (error) {
        alert(error.message);
    }
}


/* =====================================================
   16. INITIALIZE THE PAGE
   ===================================================== */

document.addEventListener('DOMContentLoaded', async () => {
    // Student/Staff login form + Resend OTP
    if ($('loginForm')) {
        $('loginForm').addEventListener('submit', loginSubmit);
    }
    if ($('resendLoginOtpLink')) {
        $('resendLoginOtpLink').addEventListener('click', (e) => {
            e.preventDefault();
            sendStudentLoginOtp();
        });
    }

    // Separate admin login form + Resend OTP
    if ($('adminLoginForm')) {
        $('adminLoginForm').addEventListener('submit', adminLoginSubmit);
    }
    if ($('resendAdminOtpLink')) {
        $('resendAdminOtpLink').addEventListener('click', (e) => {
            e.preventDefault();
            sendAdminLoginOtp();
        });
    }

    // Admin creates staff
    if ($('createStaffForm')) {
        $('createStaffForm').addEventListener('submit', createStaffSubmit);
    }

    // Student registration + Send OTP
    if ($('sendRegOtpBtn')) {
        $('sendRegOtpBtn').addEventListener('click', sendRegistrationOtp);
    }
    if ($('registerForm')) {
        $('registerForm').addEventListener('submit', registerSubmit);
    }

    // Complaint submission
    if ($('complaintForm')) {
        $('complaintForm').addEventListener('submit', complaintSubmit);
    }

    // Login/register pages par dashboard session check nahi karna.
    if (
        location.pathname.endsWith('html.html') ||
        location.pathname.endsWith('register.html') ||
        location.pathname.endsWith('admin-login.html')
    ) {
        return;
    }

    try {
        const user = await loadUser();

        if (
            location.pathname.endsWith('admin.html') &&
            user.role !== 'ADMIN'
        ) {
            window.location.replace('admin-login.html');
            return;
        }

        if (
            location.pathname.endsWith('staff.html') &&
            user.role !== 'STAFF'
        ) {
            window.location.replace('html.html');
            return;
        }

        if (location.pathname.endsWith('admin.html')) {
            await loadAdmin();
        } else if (location.pathname.endsWith('staff.html')) {
            await loadStaff();
        } else {
            await loadComplaints();
        }

    } catch (error) {
        console.error('Page initialization failed:', error);

        if ($('adminComplaints')) {
            $('adminComplaints').innerHTML = `
                <tr>
                    <td colspan="8">
                        Could not load admin data: ${esc(error.message)}.
                        Please login again or check server.
                    </td>
                </tr>
            `;
        }

        if ($('staffList')) {
            $('staffList').textContent =
                `Could not load staff: ${error.message}`;
        }
    }
});
