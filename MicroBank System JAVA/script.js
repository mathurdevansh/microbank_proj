/* =====================================================
   MicroBank — script.js
   Complete Bank Management System Logic
   Uses localStorage as persistent "database"
   
   HOW DATA IS STORED:
   ├── nb_users        → Array of all registered users
   ├── nb_transactions → Array of all transactions
   └── nb_session      → Email of currently logged-in user
   
   FOR DBMS CLASS: Same structure is in database.sql
===================================================== */


/* ════════════════════════════════════════════════════
   1. APP STATE — Single source of truth
════════════════════════════════════════════════════ */
const App = {
  currentUser: null,     // Object of logged-in user
  activeScreen: null,    // Currently visible screen ID
  historyFilter: 'all',  // Active filter on history screen
  editMode: false,       // Is profile in edit mode?
};


/* ════════════════════════════════════════════════════
   2. DATA LAYER — localStorage helpers
   (Simulates a real database connection)
════════════════════════════════════════════════════ */

// ── Read all users from localStorage
function getUsers() {
  return JSON.parse(localStorage.getItem('nb_users') || '[]');
}

// ── Save users array back to localStorage
function saveUsers(users) {
  localStorage.setItem('nb_users', JSON.stringify(users));
}

// ── Read all transactions
function getTransactions() {
  return JSON.parse(localStorage.getItem('nb_transactions') || '[]');
}

// ── Save transactions array back to localStorage
function saveTransactions(txns) {
  localStorage.setItem('nb_transactions', JSON.stringify(txns));
}

// ── Generate unique account number (NXB + 6 random digits)
function generateAccountNo() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return 'NXB' + num;
}

// ── Generate unique transaction ID (TXN + timestamp hash)
function generateTxnId() {
  return 'TXN' + Date.now().toString(36).toUpperCase();
}

// ── Generate unique user ID
function generateUserId() {
  return 'USR' + Date.now().toString(36).toUpperCase();
}

// ── Encode password (simple base64 — for college demo)
function encodePassword(pw) { return btoa(pw); }
function checkPassword(pw, encoded) { return btoa(pw) === encoded; }

// ── Format number as Indian currency
function formatINR(amount) {
  return amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}

// ── Get time greeting
function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Format date for display
function formatDate(isoStr) {
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
}

// ── Get initials from name (for avatar)
function getInitials(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

// ── Refresh current user data from localStorage (after transactions)
function refreshCurrentUser() {
  const users = getUsers();
  App.currentUser = users.find(u => u.email === App.currentUser.email);
  localStorage.setItem('nb_session', App.currentUser.email);
}


/* ════════════════════════════════════════════════════
   3. NAVIGATION — Show/hide screens
════════════════════════════════════════════════════ */
function navigate(screenId, animClass = 'active') {
  // Hide all screens
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active', 'slide-up');
    s.style.display = 'none';
  });

  const target = document.getElementById('s-' + screenId);
  if (!target) return;

  target.style.display = 'block';
  target.classList.add(animClass);

  // Scroll to top when navigating
  target.scrollTop = 0;

  App.activeScreen = screenId;

  // Show/hide bottom nav
  const navScreens = ['home', 'pay', 'history', 'profile'];
  const nav = document.getElementById('bottom-nav');
  if (navScreens.includes(screenId)) {
    nav.style.display = 'flex';
    // Add padding to the screen so content isn't hidden behind nav
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('has-nav'));
    target.classList.add('has-nav');
    updateBottomNav(screenId);
  } else {
    nav.style.display = 'none';
  }

  // Render the correct screen content
  const renders = {
    splash:   renderSplash,
    auth:     renderAuth,
    home:     renderHome,
    pay:      renderPay,
    deposit:  renderDeposit,
    withdraw: renderWithdraw,
    history:  renderHistory,
    profile:  renderProfile,
  };
  if (renders[screenId]) renders[screenId]();
}

// Update which nav item is highlighted
function updateBottomNav(activeId) {
  const nav = document.getElementById('bottom-nav');
  nav.innerHTML = `
    <button class="nav-item ${activeId==='home'?'active':''}" onclick="navigate('home')">
      <i class="fas fa-home"></i>
      <span>Home</span>
    </button>
    <button class="nav-item ${activeId==='history'?'active':''}" onclick="navigate('history')">
      <i class="fas fa-clock-rotate-left"></i>
      <span>History</span>
    </button>
    <button class="nav-item nav-pay-special ${activeId==='pay'?'active':''}" onclick="navigate('pay')">
      <div class="pay-fab"><i class="fas fa-paper-plane"></i></div>
      <span class="nav-label">Pay</span>
    </button>
    <button class="nav-item ${activeId==='profile'?'active':''}" onclick="navigate('profile')">
      <i class="fas fa-user-circle"></i>
      <span>Profile</span>
    </button>
  `;
}


/* ════════════════════════════════════════════════════
   4. TOAST NOTIFICATIONS
════════════════════════════════════════════════════ */
let toastTimer = null;
function showToast(message, type = 'default') {
  const t = document.getElementById('toast');
  const icons = { success: '✓', error: '✕', warn: '⚠' };
  const icon = icons[type] ? `<strong>${icons[type]}</strong>` : '';
  t.innerHTML = icon + message;
  t.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}


/* ════════════════════════════════════════════════════
   5. MODAL (Confirmation Bottom Sheet)
════════════════════════════════════════════════════ */
function showModal(config) {
  // config: { title, sub, amount, amountColor, confirmText, onConfirm, isDanger }
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');

  box.innerHTML = `
    <div class="modal-handle"></div>
    <div class="modal-title">${config.title}</div>
    <div class="modal-sub">${config.sub}</div>
    ${config.amount ? `<div class="modal-amount ${config.amountColor||''}">₹${formatINR(config.amount)}</div>` : ''}
    <div class="info-card" style="margin:0 0 4px;">
      ${config.details || ''}
    </div>
    <div class="modal-btns">
      <button class="modal-cancel" onclick="hideModal()">Cancel</button>
      <button class="modal-confirm ${config.isDanger?'danger':''}" id="modal-confirm-btn">
        ${config.confirmText || 'Confirm'}
      </button>
    </div>
  `;

  overlay.style.display = 'flex';
  document.getElementById('modal-confirm-btn').onclick = () => {
    hideModal();
    config.onConfirm();
  };
}

function hideModal() {
  document.getElementById('modal-overlay').style.display = 'none';
}


/* ════════════════════════════════════════════════════
   6. SCREEN RENDERS
════════════════════════════════════════════════════ */

/* ── 6A. SPLASH SCREEN ───────────────────────────── */
function renderSplash() {
  document.getElementById('s-splash').innerHTML = `
    <div class="splash-wrap">
      <div class="splash-logo-ring">
        <div class="splash-logo-icon">🏛️</div>
      </div>
      <div class="splash-name">MicroBank</div>
      <div class="splash-tagline">Your Smart Banking Partner</div>
      <div class="splash-loader">
        <div class="splash-dot"></div>
        <div class="splash-dot"></div>
        <div class="splash-dot"></div>
      </div>
    </div>
  `;
}


/* ── 6B. AUTH SCREEN (Login + Signup) ────────────── */
let authTab = 'login'; // 'login' | 'signup'

function renderAuth(tab) {
  if (tab) authTab = tab;
  const el = document.getElementById('s-auth');
  el.innerHTML = `
    <div class="auth-header">
      <div class="auth-logo-sm">
        <div class="logo-sq"><i class="fas fa-university"></i></div>
        <span>MicroBank</span>
      </div>
      <h2>${authTab === 'login' ? 'Welcome Back!' : 'Create Account'}</h2>
      <p>${authTab === 'login' ? 'Login to access your account' : 'Join MicroBank in seconds'}</p>
    </div>

    <!-- Tab Switcher -->
    <div class="auth-tabs" style="margin-top:32px;">
      <button class="auth-tab-btn ${authTab==='login'?'active':''}" onclick="renderAuth('login')">Login</button>
      <button class="auth-tab-btn ${authTab==='signup'?'active':''}" onclick="renderAuth('signup')">Sign Up</button>
    </div>

    <!-- Form -->
    ${authTab === 'login' ? buildLoginForm() : buildSignupForm()}
  `;
}

function buildLoginForm() {
  return `
    <div class="auth-form" id="login-form">
      <div class="input-group">
        <label>Email Address</label>
        <div class="input-wrap">
          <i class="fas fa-envelope"></i>
          <input type="email" id="l-email" placeholder="you@example.com" autocomplete="email"/>
        </div>
        <span class="field-error" id="l-email-err">Please enter a valid email</span>
      </div>

      <div class="input-group">
        <label>Password</label>
        <div class="input-wrap">
          <i class="fas fa-lock"></i>
          <input type="password" id="l-password" placeholder="Enter your password"/>
          <button class="pw-toggle" onclick="togglePw('l-password', this)">
            <i class="fas fa-eye"></i>
          </button>
        </div>
        <span class="field-error" id="l-pass-err">Incorrect password</span>
      </div>

      <button class="btn-primary mt-8" onclick="handleLogin()">
        <i class="fas fa-right-to-bracket" style="margin-right:8px;"></i>Login
      </button>

      <p class="text-center mt-8" style="font-size:13px; color:var(--text-light);">
        Don't have an account?
        <button class="btn-ghost" onclick="renderAuth('signup')">Sign Up</button>
      </p>
    </div>
  `;
}

function buildSignupForm() {
  return `
    <div class="auth-form" id="signup-form">
      <div class="input-row">
        <div class="input-group">
          <label>First Name</label>
          <div class="input-wrap">
            <i class="fas fa-user"></i>
            <input type="text" id="s-fname" placeholder="Aditya"/>
          </div>
          <span class="field-error" id="s-fname-err">Required</span>
        </div>
        <div class="input-group">
          <label>Last Name</label>
          <div class="input-wrap">
            <i class="fas fa-user"></i>
            <input type="text" id="s-lname" placeholder="Sharma"/>
          </div>
        </div>
      </div>

      <div class="input-group">
        <label>Email Address</label>
        <div class="input-wrap">
          <i class="fas fa-envelope"></i>
          <input type="email" id="s-email" placeholder="you@example.com"/>
        </div>
        <span class="field-error" id="s-email-err">Email already registered</span>
      </div>

      <div class="input-group">
        <label>Phone Number</label>
        <div class="input-wrap">
          <i class="fas fa-phone"></i>
          <span style="font-size:13px;color:var(--text-light);flex-shrink:0;">+91</span>
          <input type="tel" id="s-phone" placeholder="9876543210" maxlength="10"/>
        </div>
        <span class="field-error" id="s-phone-err">Enter 10-digit number</span>
      </div>

      <div class="input-group">
        <label>Create Password</label>
        <div class="input-wrap">
          <i class="fas fa-lock"></i>
          <input type="password" id="s-password" placeholder="Min 6 characters"/>
          <button class="pw-toggle" onclick="togglePw('s-password', this)">
            <i class="fas fa-eye"></i>
          </button>
        </div>
        <span class="field-error" id="s-pass-err">Minimum 6 characters</span>
      </div>

      <div class="input-group">
        <label>Confirm Password</label>
        <div class="input-wrap">
          <i class="fas fa-lock"></i>
          <input type="password" id="s-cpassword" placeholder="Re-enter password"/>
        </div>
        <span class="field-error" id="s-cpass-err">Passwords don't match</span>
      </div>

      <button class="btn-primary mt-8" onclick="handleSignup()">
        <i class="fas fa-user-plus" style="margin-right:8px;"></i>Create Account
      </button>

      <p class="text-center mt-8" style="font-size:13px; color:var(--text-light);">
        Already have an account?
        <button class="btn-ghost" onclick="renderAuth('login')">Login</button>
      </p>
    </div>
  `;
}

// Toggle password visibility
function togglePw(inputId, btn) {
  const inp = document.getElementById(inputId);
  const isText = inp.type === 'text';
  inp.type = isText ? 'password' : 'text';
  btn.innerHTML = `<i class="fas fa-eye${isText ? '' : '-slash'}"></i>`;
}


/* ── 6C. HOME / DASHBOARD ────────────────────────── */
function renderHome() {
  const u = App.currentUser;
  const txns = getTransactions().filter(
    t => t.fromAccNo === u.accountNo || t.toAccNo === u.accountNo
  ).slice(-5).reverse(); // last 5 transactions

  const txnHTML = txns.length === 0
    ? `<div class="txn-empty"><i class="far fa-folder-open"></i><p>No transactions yet</p></div>`
    : txns.map(t => buildTxnItem(t, u.accountNo)).join('');

  document.getElementById('s-home').innerHTML = `
    <!-- Top gradient header -->
    <div class="home-header">
      <div class="home-top-bar">
        <div>
          <div class="home-greeting">${getGreeting()},</div>
          <div class="home-name">${u.name.split(' ')[0]} 👋</div>
        </div>
        <button class="notif-btn" onclick="showToast('No new notifications', 'warn')">
          <i class="fas fa-bell"></i>
          <span class="notif-dot"></span>
        </button>
      </div>
    </div>

    <!-- Balance Card (overlaps header) -->
    <div class="balance-card" id="balance-card">
      <div class="card-top">
        <div class="card-bank-name">🏛️ MicroBank</div>
        <div class="card-chip"></div>
      </div>
      <div class="balance-label">Available Balance</div>
      <div class="balance-amount">
        <span class="currency">₹</span><span id="home-balance">${formatINR(u.balance)}</span>
      </div>
      <div class="card-bottom">
        <div class="card-acc-no">
          ${u.accountNo.slice(0,3)} ●●●● <span>${u.accountNo.slice(-4)}</span>
        </div>
        <div class="card-type">Savings</div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="section-block mt-22">
      <div class="section-title">Quick Actions</div>
      <div class="quick-actions">
        <button class="qa-btn" onclick="navigate('deposit')">
          <div class="qa-icon green"><i class="fas fa-plus"></i></div>
          <span class="qa-label">Deposit</span>
        </button>
        <button class="qa-btn" onclick="navigate('withdraw')">
          <div class="qa-icon orange"><i class="fas fa-minus"></i></div>
          <span class="qa-label">Withdraw</span>
        </button>
        <button class="qa-btn" onclick="navigate('pay')">
          <div class="qa-icon blue"><i class="fas fa-paper-plane"></i></div>
          <span class="qa-label">Send</span>
        </button>
        <button class="qa-btn" onclick="navigate('history')">
          <div class="qa-icon purple"><i class="fas fa-chart-line"></i></div>
          <span class="qa-label">History</span>
        </button>
      </div>
    </div>

    <!-- Recent Transactions -->
    <div class="section-block mt-22" style="padding-bottom:8px;">
      <div class="section-title">Recent Transactions</div>
      <div class="txn-list" id="home-txn-list">
        ${txnHTML}
      </div>
      ${txns.length > 0 ? `<button class="view-all-btn" onclick="navigate('history')">
        View All Transactions <i class="fas fa-arrow-right"></i>
      </button>` : ''}
    </div>
  `;
}


/* ── 6D. SEND MONEY (PAY) SCREEN ────────────────── */
let foundRecipient = null; // Store found user

function renderPay() {
  foundRecipient = null;
  document.getElementById('s-pay').innerHTML = `
    <div class="inner-header">
      <button class="back-btn" onclick="navigate('home')">
        <i class="fas fa-arrow-left"></i>
      </button>
      <div class="inner-header-text">
        <div class="inner-header-title">Send Money</div>
        <div class="inner-header-sub">Transfer to any MicroBank account</div>
      </div>
    </div>

    <div class="inner-content">

      <!-- Step 1: Find Recipient -->
      <div class="section-title" style="margin-bottom:10px;">
        <i class="fas fa-search" style="color:var(--primary);margin-right:8px;"></i>Find Recipient
      </div>

      <div class="recipient-search">
        <div class="input-wrap">
          <i class="fas fa-id-card"></i>
          <input type="text" id="pay-accno" placeholder="Enter Account No. (e.g. NXB123456)"
            oninput="this.value = this.value.toUpperCase()"/>
        </div>
        <button class="find-btn" onclick="findRecipient()">Find</button>
      </div>

      <!-- Recipient card (shown after find) -->
      <div id="recipient-result"></div>

      <!-- Step 2: Amount & Note (shown after recipient found) -->
      <div id="pay-step2" style="display:none;">
        <div class="amount-display-box" style="margin-bottom:14px;">
          <div class="adlabel">Amount to Send</div>
          <div class="amount-input-large">
            <span class="amount-currency-sym">₹</span>
            <input type="number" id="pay-amount" placeholder="0" min="1"/>
          </div>
        </div>

        <div class="input-group mb-16">
          <label>Note (Optional)</label>
          <div class="input-wrap">
            <i class="fas fa-comment"></i>
            <input type="text" id="pay-note" placeholder="e.g. Rent, Lunch, Thanks..."/>
          </div>
        </div>

        <div class="info-card">
          <div class="info-row">
            <span class="ir-label">Your Balance</span>
            <span class="ir-value">₹${formatINR(App.currentUser.balance)}</span>
          </div>
          <div class="info-row">
            <span class="ir-label">Transfer Charges</span>
            <span class="ir-value" style="color:var(--success);">FREE</span>
          </div>
        </div>

        <button class="btn-primary" onclick="confirmSendMoney()">
          <i class="fas fa-paper-plane" style="margin-right:8px;"></i>Send Money
        </button>
      </div>

      <!-- My Account Info -->
      <div class="info-card mt-16">
        <div class="info-row">
          <span class="ir-label">Your Account No.</span>
          <span class="ir-value" style="font-size:12px;">${App.currentUser.accountNo}</span>
        </div>
        <div class="info-row">
          <span class="ir-label">Share your Account No. to receive payments</span>
          <button onclick="copyAccNo()" style="background:var(--primary);color:#fff;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:600;">
            Copy
          </button>
        </div>
      </div>

    </div>
  `;
}

function copyAccNo() {
  navigator.clipboard.writeText(App.currentUser.accountNo)
    .then(() => showToast('Account number copied!', 'success'))
    .catch(() => showToast('Could not copy', 'error'));
}

function findRecipient() {
  const accNo = document.getElementById('pay-accno').value.trim().toUpperCase();
  const resultDiv = document.getElementById('recipient-result');
  const step2 = document.getElementById('pay-step2');

  if (!accNo) { showToast('Enter an account number', 'warn'); return; }
  if (accNo === App.currentUser.accountNo) {
    showToast("You can't send money to yourself!", 'error'); return;
  }

  const users = getUsers();
  const recipient = users.find(u => u.accountNo === accNo);

  if (!recipient) {
    resultDiv.innerHTML = `
      <div style="background:var(--danger-bg);border:1.5px solid rgba(220,38,38,0.25);border-radius:var(--r-md);padding:14px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px;">
        <i class="fas fa-circle-xmark" style="color:var(--danger);font-size:18px;"></i>
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--danger);">Account Not Found</div>
          <div style="font-size:12px;color:var(--text-light);">Check the account number and try again</div>
        </div>
      </div>
    `;
    step2.style.display = 'none';
    foundRecipient = null;
    return;
  }

  // Found!
  foundRecipient = recipient;
  resultDiv.innerHTML = `
    <div class="recipient-card">
      <div class="recipient-avatar">${getInitials(recipient.name)}</div>
      <div>
        <div class="recipient-name">${recipient.name}</div>
        <div class="recipient-accno">${recipient.accountNo} · Savings Account</div>
      </div>
      <span class="badge-green"><i class="fas fa-check"></i> Verified</span>
    </div>
  `;
  step2.style.display = 'block';
}

function confirmSendMoney() {
  const amountStr = document.getElementById('pay-amount').value;
  const note = document.getElementById('pay-note').value.trim() || 'Money Transfer';
  const amount = parseFloat(amountStr);

  if (!amount || amount <= 0)    { showToast('Enter a valid amount', 'warn'); return; }
  if (amount < 1)                { showToast('Minimum transfer is ₹1', 'warn'); return; }
  if (amount > App.currentUser.balance) {
    showToast('Insufficient balance!', 'error'); return;
  }
  if (amount > 100000) { showToast('Max ₹1,00,000 per transfer', 'warn'); return; }
  if (!foundRecipient) { showToast('Please find a recipient first', 'warn'); return; }

  showModal({
    title: 'Confirm Transfer',
    sub: `Sending to ${foundRecipient.name}`,
    amount: amount,
    amountColor: '',
    details: `
      <div class="info-row">
        <span class="ir-label">To</span>
        <span class="ir-value">${foundRecipient.name}</span>
      </div>
      <div class="info-row">
        <span class="ir-label">Account</span>
        <span class="ir-value">${foundRecipient.accountNo}</span>
      </div>
      <div class="info-row">
        <span class="ir-label">Note</span>
        <span class="ir-value">${note}</span>
      </div>
    `,
    confirmText: 'Send Money',
    onConfirm: () => executeSendMoney(amount, note),
  });
}

function executeSendMoney(amount, note) {
  const users = getUsers();
  const senderIdx    = users.findIndex(u => u.accountNo === App.currentUser.accountNo);
  const recipientIdx = users.findIndex(u => u.accountNo === foundRecipient.accountNo);

  if (senderIdx === -1 || recipientIdx === -1) { showToast('Transaction failed', 'error'); return; }

  // Debit sender
  users[senderIdx].balance -= amount;
  // Credit recipient
  users[recipientIdx].balance += amount;
  saveUsers(users);

  // Record transaction
  const txnId = generateTxnId();
  const date  = new Date().toISOString();
  const txns  = getTransactions();

  txns.push({
    id:               txnId,
    type:             'TRANSFER',
    fromAccNo:        App.currentUser.accountNo,
    toAccNo:          foundRecipient.accountNo,
    fromName:         App.currentUser.name,
    toName:           foundRecipient.name,
    amount:           amount,
    note:             note,
    senderBalAfter:   users[senderIdx].balance,
    receiverBalAfter: users[recipientIdx].balance,
    date:             date,
    status:           'SUCCESS',
  });
  saveTransactions(txns);

  refreshCurrentUser();

  // Show success screen
  showSuccessScreen({
    title:    'Money Sent!',
    subText:  `Successfully sent to ${foundRecipient.name}`,
    amount:   amount,
    details: [
      { label: 'To',          value: foundRecipient.name },
      { label: 'Account No.', value: foundRecipient.accountNo },
      { label: 'Transaction', value: txnId },
      { label: 'Note',        value: note },
      { label: 'Status',      value: '✓ Success' },
    ],
  });
}


/* ── 6E. DEPOSIT SCREEN ────────────────────────────── */
function renderDeposit() {
  document.getElementById('s-deposit').innerHTML = `
    <div class="inner-header">
      <button class="back-btn" onclick="navigate('home')"><i class="fas fa-arrow-left"></i></button>
      <div class="inner-header-text">
        <div class="inner-header-title">Add Money</div>
        <div class="inner-header-sub">Deposit to your account</div>
      </div>
    </div>

    <div class="inner-content">
      <div class="amount-display-box">
        <div class="adlabel">Enter Deposit Amount</div>
        <div class="amount-input-large">
          <span class="amount-currency-sym">₹</span>
          <input type="number" id="dep-amount" placeholder="0" min="1"/>
        </div>
      </div>

      <!-- Quick amount chips -->
      <div style="margin-bottom:18px;">
        <div style="font-size:12px;font-weight:600;color:var(--text-light);margin-bottom:8px;">Quick Select</div>
        <div class="quick-amounts">
          <button class="qa-chip" onclick="setAmount('dep-amount',500)">+₹500</button>
          <button class="qa-chip" onclick="setAmount('dep-amount',1000)">+₹1,000</button>
          <button class="qa-chip" onclick="setAmount('dep-amount',2000)">+₹2,000</button>
          <button class="qa-chip" onclick="setAmount('dep-amount',5000)">+₹5,000</button>
          <button class="qa-chip" onclick="setAmount('dep-amount',10000)">+₹10,000</button>
        </div>
      </div>

      <div class="info-card">
        <div class="info-row">
          <span class="ir-label">Current Balance</span>
          <span class="ir-value">₹${formatINR(App.currentUser.balance)}</span>
        </div>
        <div class="info-row">
          <span class="ir-label">Account</span>
          <span class="ir-value">${App.currentUser.accountNo}</span>
        </div>
        <div class="info-row">
          <span class="ir-label">Account Holder</span>
          <span class="ir-value">${App.currentUser.name}</span>
        </div>
      </div>

      <button class="btn-primary mt-16" onclick="confirmDeposit()">
        <i class="fas fa-plus-circle" style="margin-right:8px;"></i>Deposit Money
      </button>
    </div>
  `;
}

function setAmount(inputId, amount) {
  const inp = document.getElementById(inputId);
  inp.value = amount;
  inp.focus();
}

function confirmDeposit() {
  const amount = parseFloat(document.getElementById('dep-amount').value);
  if (!amount || amount <= 0)   { showToast('Enter a valid amount', 'warn'); return; }
  if (amount < 1)               { showToast('Minimum deposit is ₹1', 'warn'); return; }
  if (amount > 10000000)        { showToast('Max ₹1,00,00,000 per deposit', 'warn'); return; }

  showModal({
    title: 'Confirm Deposit',
    sub:   'Money will be added to your account',
    amount: amount,
    amountColor: 'green',
    details: `
      <div class="info-row">
        <span class="ir-label">To Account</span>
        <span class="ir-value">${App.currentUser.accountNo}</span>
      </div>
      <div class="info-row">
        <span class="ir-label">After Balance</span>
        <span class="ir-value" style="color:var(--success);">₹${formatINR(App.currentUser.balance + amount)}</span>
      </div>
    `,
    confirmText: 'Deposit Now',
    onConfirm: () => executeDeposit(amount),
  });
}

function executeDeposit(amount) {
  const users = getUsers();
  const idx = users.findIndex(u => u.accountNo === App.currentUser.accountNo);
  users[idx].balance += amount;
  saveUsers(users);

  const txns = getTransactions();
  const txnId = generateTxnId();
  txns.push({
    id:         txnId,
    type:       'DEPOSIT',
    fromAccNo:  'BANK',
    toAccNo:    App.currentUser.accountNo,
    fromName:   'MicroBank',
    toName:     App.currentUser.name,
    amount:     amount,
    note:       'Deposit',
    receiverBalAfter: users[idx].balance,
    date:       new Date().toISOString(),
    status:     'SUCCESS',
  });
  saveTransactions(txns);
  refreshCurrentUser();

  showSuccessScreen({
    title:   'Money Deposited!',
    subText: 'Amount added to your account',
    amount:  amount,
    details: [
      { label: 'Account No.',    value: App.currentUser.accountNo },
      { label: 'New Balance',    value: '₹' + formatINR(App.currentUser.balance) },
      { label: 'Transaction ID', value: txnId },
      { label: 'Status',         value: '✓ Success' },
    ],
  });
}


/* ── 6F. WITHDRAW SCREEN ─────────────────────────── */
function renderWithdraw() {
  document.getElementById('s-withdraw').innerHTML = `
    <div class="inner-header">
      <button class="back-btn" onclick="navigate('home')"><i class="fas fa-arrow-left"></i></button>
      <div class="inner-header-text">
        <div class="inner-header-title">Withdraw Money</div>
        <div class="inner-header-sub">Withdraw from your account</div>
      </div>
    </div>

    <div class="inner-content">
      <div class="amount-display-box">
        <div class="adlabel">Enter Withdrawal Amount</div>
        <div class="amount-input-large">
          <span class="amount-currency-sym">₹</span>
          <input type="number" id="wth-amount" placeholder="0" min="1"/>
        </div>
      </div>

      <div style="margin-bottom:18px;">
        <div style="font-size:12px;font-weight:600;color:var(--text-light);margin-bottom:8px;">Quick Select</div>
        <div class="quick-amounts">
          <button class="qa-chip" onclick="setAmount('wth-amount',500)">₹500</button>
          <button class="qa-chip" onclick="setAmount('wth-amount',1000)">₹1,000</button>
          <button class="qa-chip" onclick="setAmount('wth-amount',2000)">₹2,000</button>
          <button class="qa-chip" onclick="setAmount('wth-amount',5000)">₹5,000</button>
          <button class="qa-chip" onclick="setAmount('wth-amount',10000)">₹10,000</button>
        </div>
      </div>

      <div class="info-card">
        <div class="info-row">
          <span class="ir-label">Available Balance</span>
          <span class="ir-value" style="color:var(--primary);">₹${formatINR(App.currentUser.balance)}</span>
        </div>
        <div class="info-row">
          <span class="ir-label">Daily Limit</span>
          <span class="ir-value">₹2,00,000</span>
        </div>
        <div class="info-row">
          <span class="ir-label">Account</span>
          <span class="ir-value">${App.currentUser.accountNo}</span>
        </div>
      </div>

      <button class="btn-primary mt-16" style="background:linear-gradient(135deg,#B91C1C,var(--danger));" onclick="confirmWithdraw()">
        <i class="fas fa-money-bill-wave" style="margin-right:8px;"></i>Withdraw Money
      </button>
    </div>
  `;
}

function confirmWithdraw() {
  const amount = parseFloat(document.getElementById('wth-amount').value);
  if (!amount || amount <= 0)         { showToast('Enter a valid amount', 'warn'); return; }
  if (amount > App.currentUser.balance) { showToast('Insufficient balance!', 'error'); return; }
  if (amount > 200000)                { showToast('Daily limit is ₹2,00,000', 'warn'); return; }

  showModal({
    title: 'Confirm Withdrawal',
    sub:   'This amount will be debited from your account',
    amount: amount,
    isDanger: true,
    details: `
      <div class="info-row">
        <span class="ir-label">From Account</span>
        <span class="ir-value">${App.currentUser.accountNo}</span>
      </div>
      <div class="info-row">
        <span class="ir-label">Balance After</span>
        <span class="ir-value" style="color:var(--danger);">₹${formatINR(App.currentUser.balance - amount)}</span>
      </div>
    `,
    confirmText: 'Withdraw',
    onConfirm: () => executeWithdraw(amount),
  });
}

function executeWithdraw(amount) {
  const users = getUsers();
  const idx = users.findIndex(u => u.accountNo === App.currentUser.accountNo);
  users[idx].balance -= amount;
  saveUsers(users);

  const txns = getTransactions();
  const txnId = generateTxnId();
  txns.push({
    id:          txnId,
    type:        'WITHDRAW',
    fromAccNo:   App.currentUser.accountNo,
    toAccNo:     'BANK',
    fromName:    App.currentUser.name,
    toName:      'MicroBank',
    amount:      amount,
    note:        'Withdrawal',
    senderBalAfter: users[idx].balance,
    date:        new Date().toISOString(),
    status:      'SUCCESS',
  });
  saveTransactions(txns);
  refreshCurrentUser();

  showSuccessScreen({
    title:   'Withdrawal Successful',
    subText: 'Amount debited from your account',
    amount:  amount,
    isDebit: true,
    details: [
      { label: 'Account No.',    value: App.currentUser.accountNo },
      { label: 'Remaining Balance', value: '₹' + formatINR(App.currentUser.balance) },
      { label: 'Transaction ID', value: txnId },
      { label: 'Status',         value: '✓ Success' },
    ],
  });
}


/* ── 6G. TRANSACTION HISTORY ─────────────────────── */
function renderHistory(filter) {
  if (filter) App.historyFilter = filter;
  const u = App.currentUser;
  let txns = getTransactions().filter(
    t => t.fromAccNo === u.accountNo || t.toAccNo === u.accountNo
  ).reverse();

  // Apply filter
  if (App.historyFilter === 'credit') {
    txns = txns.filter(t => t.toAccNo === u.accountNo);
  } else if (App.historyFilter === 'debit') {
    txns = txns.filter(t => t.fromAccNo === u.accountNo);
  } else if (App.historyFilter === 'transfer') {
    txns = txns.filter(t => t.type === 'TRANSFER');
  } else if (App.historyFilter === 'deposit') {
    txns = txns.filter(t => t.type === 'DEPOSIT');
  } else if (App.historyFilter === 'withdraw') {
    txns = txns.filter(t => t.type === 'WITHDRAW');
  }

  const filters = ['all','credit','debit','transfer','deposit','withdraw'];
  const filterLabels = { all:'All', credit:'Received', debit:'Sent/Paid', transfer:'Transfers', deposit:'Deposits', withdraw:'Withdrawals' };

  const txnHTML = txns.length === 0
    ? `<div class="txn-empty"><i class="far fa-folder-open"></i><p>No transactions found</p></div>`
    : txns.map(t => buildTxnItem(t, u.accountNo, true)).join('');

  document.getElementById('s-history').innerHTML = `
    <div class="inner-header">
      <button class="back-btn" onclick="navigate('home')"><i class="fas fa-arrow-left"></i></button>
      <div class="inner-header-text">
        <div class="inner-header-title">Transaction History</div>
        <div class="inner-header-sub">${txns.length} transaction${txns.length!==1?'s':''}</div>
      </div>
    </div>

    <div class="inner-content">
      <!-- Filter chips -->
      <div class="filter-chips">
        ${filters.map(f => `
          <button class="filter-chip ${App.historyFilter===f?'active':''}" onclick="renderHistory('${f}')">
            ${filterLabels[f]}
          </button>
        `).join('')}
      </div>

      <!-- Transaction list -->
      <div class="txn-list">${txnHTML}</div>
    </div>
  `;
}


/* ── 6H. PROFILE SCREEN ──────────────────────────── */
function renderProfile() {
  const u = App.currentUser;
  document.getElementById('s-profile').innerHTML = `
    <div class="profile-hero">
      <div class="avatar-big">${getInitials(u.name)}</div>
      <div class="profile-pname">${u.name}</div>
      <div class="profile-email">${u.email}</div>
    </div>

    <!-- Account Details -->
    <div class="profile-section">
      <div class="profile-section-title">Account Details</div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-credit-card"></i></div>
          <div>
            <div class="pr-label">Account Number</div>
            <div class="pr-sub">${u.accountType || 'Savings'} Account</div>
          </div>
        </div>
        <span class="pr-value" style="font-size:12px;">${u.accountNo}</span>
      </div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-wallet"></i></div>
          <div><div class="pr-label">Current Balance</div></div>
        </div>
        <span class="pr-value">₹${formatINR(u.balance)}</span>
      </div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-calendar"></i></div>
          <div>
            <div class="pr-label">Member Since</div>
          </div>
        </div>
        <span class="pr-value" style="font-size:12px;">${new Date(u.createdAt).toLocaleDateString('en-IN',{month:'short',year:'numeric'})}</span>
      </div>
    </div>

    <!-- Personal Info (Editable) -->
    <div class="profile-section">
      <div class="profile-section-title">Personal Information</div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-user"></i></div>
          <div><div class="pr-label">Full Name</div></div>
        </div>
        <input class="edit-input" id="edit-name" value="${u.name}" placeholder="Your name"/>
      </div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-phone"></i></div>
          <div><div class="pr-label">Phone Number</div></div>
        </div>
        <input class="edit-input" id="edit-phone" value="${u.phone}" placeholder="Phone number"/>
      </div>
      <div class="profile-row">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-envelope"></i></div>
          <div><div class="pr-label">Email</div><div class="pr-sub">Cannot be changed</div></div>
        </div>
        <span class="pr-value" style="font-size:12px;max-width:160px;text-align:right;overflow:hidden;text-overflow:ellipsis;">${u.email}</span>
      </div>
    </div>

    <button class="save-btn" onclick="saveProfile()">
      <i class="fas fa-check" style="margin-right:8px;"></i>Save Changes
    </button>

    <!-- Security -->
    <div class="profile-section">
      <div class="profile-section-title">Security</div>
      <div class="profile-row" onclick="showChangePassword()" style="cursor:pointer;">
        <div class="pr-left">
          <div class="pr-icon"><i class="fas fa-key"></i></div>
          <div><div class="pr-label">Change Password</div></div>
        </div>
        <i class="fas fa-chevron-right pr-arrow"></i>
      </div>
    </div>

    <!-- Logout -->
    <button class="logout-btn" onclick="handleLogout()">
      <i class="fas fa-right-from-bracket" style="margin-right:8px;"></i>Logout
    </button>
  `;
}

function saveProfile() {
  const newName  = document.getElementById('edit-name').value.trim();
  const newPhone = document.getElementById('edit-phone').value.trim();

  if (!newName) { showToast('Name cannot be empty', 'warn'); return; }
  if (newPhone && !/^\d{10}$/.test(newPhone)) { showToast('Enter a valid 10-digit phone number', 'warn'); return; }

  const users = getUsers();
  const idx = users.findIndex(u => u.email === App.currentUser.email);
  users[idx].name  = newName;
  users[idx].phone = newPhone;
  saveUsers(users);
  refreshCurrentUser();

  showToast('Profile updated successfully!', 'success');
  renderProfile(); // Re-render profile
}

function showChangePassword() {
  showModal({
    title: 'Change Password',
    sub:   'Enter your current password and new password below',
    details: `
      <div class="info-row" style="display:block;padding:8px 0;">
        <div class="input-wrap" style="margin-bottom:10px;">
          <i class="fas fa-lock"></i>
          <input type="password" id="cp-old" placeholder="Current password"/>
        </div>
        <div class="input-wrap" style="margin-bottom:10px;">
          <i class="fas fa-lock"></i>
          <input type="password" id="cp-new" placeholder="New password (min 6 chars)"/>
        </div>
        <div class="input-wrap">
          <i class="fas fa-lock"></i>
          <input type="password" id="cp-confirm" placeholder="Confirm new password"/>
        </div>
      </div>
    `,
    confirmText: 'Change Password',
    onConfirm: () => {
      const oldPw = document.getElementById('cp-old')?.value || '';
      const newPw = document.getElementById('cp-new')?.value || '';
      const cnfPw = document.getElementById('cp-confirm')?.value || '';
      if (!checkPassword(oldPw, App.currentUser.password)) { showToast('Current password is incorrect', 'error'); return; }
      if (newPw.length < 6) { showToast('New password must be 6+ characters', 'warn'); return; }
      if (newPw !== cnfPw)  { showToast("Passwords don't match", 'warn'); return; }
      const users = getUsers();
      const idx = users.findIndex(u => u.email === App.currentUser.email);
      users[idx].password = encodePassword(newPw);
      saveUsers(users);
      refreshCurrentUser();
      showToast('Password changed successfully!', 'success');
    }
  });
}


/* ── 6I. SUCCESS / RECEIPT SCREEN ───────────────── */
function showSuccessScreen({ title, subText, amount, details, isDebit }) {
  const detailRows = details.map(d => `
    <div class="info-row">
      <span class="ir-label">${d.label}</span>
      <span class="ir-value">${d.value}</span>
    </div>
  `).join('');

  document.getElementById('s-success').innerHTML = `
    <div class="success-wrap">
      <div class="success-icon-ring">
        <i class="fas fa-check"></i>
      </div>
      <div class="success-title">${title}</div>
      <div class="success-sub">${subText}</div>
      <div class="success-amount" style="${isDebit ? 'color:var(--danger)' : ''}">
        ${isDebit ? '-' : '+'}₹${formatINR(amount)}
      </div>

      <div class="receipt-box">
        ${detailRows}
      </div>

      <button class="done-btn" onclick="navigate('home')">
        <i class="fas fa-house" style="margin-right:8px;"></i>Back to Home
      </button>
    </div>
  `;
  navigate('success', 'slide-up');
}


/* ════════════════════════════════════════════════════
   7. TRANSACTION ITEM HTML BUILDER
   Used by both Home and History screens
════════════════════════════════════════════════════ */
function buildTxnItem(txn, myAccNo, showDate = false) {
  const isCredit = txn.toAccNo === myAccNo;
  const amountSign = isCredit ? '+' : '-';
  const colorClass = isCredit ? 'credit' : 'debit';

  let icon = 'fa-arrow-right-arrow-left'; // transfer
  let label = '';
  let sublabel = '';

  if (txn.type === 'DEPOSIT') {
    icon = 'fa-plus';
    label = 'Money Deposited';
    sublabel = 'Added to account';
  } else if (txn.type === 'WITHDRAW') {
    icon = 'fa-minus';
    label = 'Withdrawal';
    sublabel = 'From account';
  } else {
    // TRANSFER
    if (isCredit) {
      icon = 'fa-arrow-down-long';
      label = 'Received from';
      sublabel = txn.fromName || txn.fromAccNo;
    } else {
      icon = 'fa-arrow-up-long';
      label = 'Sent to';
      sublabel = txn.toName || txn.toAccNo;
    }
  }

  if (txn.note && txn.note !== 'Deposit' && txn.note !== 'Withdrawal' && txn.note !== 'Money Transfer') {
    sublabel += (sublabel ? ' · ' : '') + txn.note;
  }

  const iconWrapClass = txn.type === 'TRANSFER' ? 'transfer' : colorClass;

  return `
    <div class="txn-item">
      <div class="txn-icon-wrap ${iconWrapClass}">
        <i class="fas ${icon}"></i>
      </div>
      <div class="txn-info">
        <div class="txn-name">${label}</div>
        <div class="txn-date">
          ${sublabel}
          ${showDate ? '<br>' + formatDate(txn.date) : '· ' + new Date(txn.date).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}
        </div>
      </div>
      <div class="txn-amount ${colorClass}">${amountSign}₹${formatINR(txn.amount)}</div>
    </div>
  `;
}


/* ════════════════════════════════════════════════════
   8. AUTH LOGIC — Login & Signup Handlers
════════════════════════════════════════════════════ */

function handleLogin() {
  const email    = document.getElementById('l-email').value.trim().toLowerCase();
  const password = document.getElementById('l-password').value;
  let valid = true;

  // Validate email format
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('l-email-err').classList.add('show');
    valid = false;
  } else {
    document.getElementById('l-email-err').classList.remove('show');
  }

  if (!valid) return;

  const users = getUsers();
  const user = users.find(u => u.email === email);

  if (!user) {
    document.getElementById('l-email-err').textContent = 'No account found with this email';
    document.getElementById('l-email-err').classList.add('show');
    return;
  }

  if (!checkPassword(password, user.password)) {
    document.getElementById('l-pass-err').classList.add('show');
    return;
  }

  // ✅ Login success
  App.currentUser = user;
  localStorage.setItem('nb_session', user.email);
  showToast(`Welcome back, ${user.name.split(' ')[0]}! 👋`, 'success');
  navigate('home');
}

function handleSignup() {
  const fname    = document.getElementById('s-fname').value.trim();
  const lname    = document.getElementById('s-lname').value.trim();
  const email    = document.getElementById('s-email').value.trim().toLowerCase();
  const phone    = document.getElementById('s-phone').value.trim();
  const password = document.getElementById('s-password').value;
  const cpassword= document.getElementById('s-cpassword').value;
  let valid = true;

  // Validate first name
  if (!fname) {
    document.getElementById('s-fname-err').classList.add('show');
    valid = false;
  } else {
    document.getElementById('s-fname-err').classList.remove('show');
  }

  // Validate email
  const emailErr = document.getElementById('s-email-err');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailErr.textContent = 'Enter a valid email address';
    emailErr.classList.add('show'); valid = false;
  } else {
    const users = getUsers();
    if (users.find(u => u.email === email)) {
      emailErr.textContent = 'This email is already registered. Please login.';
      emailErr.classList.add('show'); valid = false;
    } else {
      emailErr.classList.remove('show');
    }
  }

  // Validate phone
  if (phone && !/^\d{10}$/.test(phone)) {
    document.getElementById('s-phone-err').classList.add('show');
    valid = false;
  } else {
    document.getElementById('s-phone-err').classList.remove('show');
  }

  // Validate password
  if (!password || password.length < 6) {
    document.getElementById('s-pass-err').classList.add('show');
    valid = false;
  } else {
    document.getElementById('s-pass-err').classList.remove('show');
  }

  // Validate confirm password
  if (password !== cpassword) {
    document.getElementById('s-cpass-err').classList.add('show');
    valid = false;
  } else {
    document.getElementById('s-cpass-err').classList.remove('show');
  }

  if (!valid) return;

  // ✅ Create new user
  const newUser = {
    id:          generateUserId(),
    name:        (fname + ' ' + lname).trim(),
    email:       email,
    phone:       phone,
    password:    encodePassword(password),
    accountNo:   generateAccountNo(),
    accountType: 'Savings',
    balance:     0.00,
    createdAt:   new Date().toISOString(),
  };

  const users = getUsers();
  users.push(newUser);
  saveUsers(users);

  App.currentUser = newUser;
  localStorage.setItem('nb_session', newUser.email);

  showToast(`Account created! Welcome, ${fname}! 🎉`, 'success');
  navigate('home');
}

function handleLogout() {
  showModal({
    title: 'Logout',
    sub: 'Are you sure you want to logout from MicroBank?',
    confirmText: 'Yes, Logout',
    isDanger: true,
    details: `
      <div class="info-row">
        <span class="ir-label">Logged in as</span>
        <span class="ir-value">${App.currentUser.name}</span>
      </div>
    `,
    onConfirm: () => {
      App.currentUser = null;
      localStorage.removeItem('nb_session');
      authTab = 'login';
      navigate('auth');
      showToast('Logged out successfully', 'success');
    }
  });
}


/* ════════════════════════════════════════════════════
   9. APP INIT — Called on page load
════════════════════════════════════════════════════ */
function initApp() {
  // First, show the splash screen
  navigate('splash');

  // After 2.2 seconds, decide where to go
  setTimeout(() => {
    const sessionEmail = localStorage.getItem('nb_session');
    if (sessionEmail) {
      const users = getUsers();
      const user = users.find(u => u.email === sessionEmail);
      if (user) {
        App.currentUser = user;
        navigate('home');
        return;
      }
    }
    // Not logged in → go to auth
    navigate('auth');
  }, 2200);
}

// ── Start the app when DOM is ready ──
document.addEventListener('DOMContentLoaded', initApp);

/* ═══ End of script.js ═══ */
