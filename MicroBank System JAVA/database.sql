-- ==========================================================
--  MicroBank — database.sql
--  DBMS Deliverable — College Project (Java + DBMS)
--
--  Schema mirrors the JavaScript localStorage data structure.
--  In a real Java project: Connect via JDBC to this DB.
--  Compatible with: MySQL 8.x / MariaDB
--  Usage: Run in MySQL Workbench or phpMyAdmin
-- ==========================================================


-- STEP 1: Create database
CREATE DATABASE IF NOT EXISTS microbank_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE microbank_db;


-- ==========================================================
-- TABLE 1: Users
-- Stores customer login and personal information.
-- ==========================================================
CREATE TABLE IF NOT EXISTS Users (
    id            VARCHAR(30)   NOT NULL,
    name          VARCHAR(100)  NOT NULL,
    email         VARCHAR(150)  NOT NULL UNIQUE,
    phone         VARCHAR(15),
    password_hash VARCHAR(255)  NOT NULL,   -- bcrypt in production; base64 in demo
    created_at    DATETIME      DEFAULT CURRENT_TIMESTAMP,
    is_active     BOOLEAN       DEFAULT TRUE,

    PRIMARY KEY (id),
    INDEX idx_email (email)
);


-- ==========================================================
-- TABLE 2: Accounts
-- Each user gets one Savings account (auto-created on signup).
-- ==========================================================
CREATE TABLE IF NOT EXISTS Accounts (
    account_no    VARCHAR(15)    NOT NULL,  -- e.g. NXB123456
    user_id       VARCHAR(30)    NOT NULL,
    account_type  ENUM('Savings','Current','Fixed Deposit') DEFAULT 'Savings',
    balance       DECIMAL(15, 2) DEFAULT 0.00,
    opened_on     DATE           DEFAULT (CURDATE()),
    is_active     BOOLEAN        DEFAULT TRUE,

    PRIMARY KEY (account_no),

    CONSTRAINT fk_acc_user
        FOREIGN KEY (user_id)
        REFERENCES Users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);


-- ==========================================================
-- TABLE 3: Transactions
-- Every deposit, withdrawal, or transfer is recorded here.
-- One record covers both sender and receiver.
-- ==========================================================
CREATE TABLE IF NOT EXISTS Transactions (
    id                 VARCHAR(30)    NOT NULL,
    txn_type           ENUM('DEPOSIT','WITHDRAW','TRANSFER') NOT NULL,
    from_account_no    VARCHAR(15)    NOT NULL,   -- 'BANK' for Deposits
    to_account_no      VARCHAR(15)    NOT NULL,   -- 'BANK' for Withdrawals
    from_name          VARCHAR(100),
    to_name            VARCHAR(100),
    amount             DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    note               VARCHAR(255),
    sender_bal_after   DECIMAL(15, 2),            -- NULL for deposits
    receiver_bal_after DECIMAL(15, 2),            -- NULL for withdrawals
    txn_date           DATETIME       DEFAULT CURRENT_TIMESTAMP,
    status             ENUM('SUCCESS','FAILED','PENDING') DEFAULT 'SUCCESS',

    PRIMARY KEY (id),
    INDEX idx_from_acc (from_account_no),
    INDEX idx_to_acc   (to_account_no),
    INDEX idx_date     (txn_date)
);


-- ==========================================================
-- SAMPLE DATA (Matches what users create via the app)
-- ==========================================================

-- ── Insert 3 sample users ──────────────────────────────
INSERT INTO Users (id, name, email, phone, password_hash, created_at) VALUES
('USR1A2B3C', 'Aditya Sharma',  'aditya@example.com', '9876543210', 'QWRpdHlhQDEyMw==', '2025-06-01 09:00:00'),
('USR4D5E6F', 'Priya Mehta',    'priya@example.com',  '9988776655', 'UHJpeWFAMTIz',     '2025-06-02 10:30:00'),
('USR7G8H9I', 'Rohan Verma',    'rohan@example.com',  '9112233445', 'Um9oYW5AMTIz',     '2025-06-03 11:00:00');


-- ── Insert their accounts ──────────────────────────────
INSERT INTO Accounts (account_no, user_id, account_type, balance, opened_on) VALUES
('NXB100001', 'USR1A2B3C', 'Savings', 75000.00,  '2025-06-01'),
('NXB200002', 'USR4D5E6F', 'Savings', 125000.00, '2025-06-02'),
('NXB300003', 'USR7G8H9I', 'Current', 48500.00,  '2025-06-03');


-- ── Insert sample transactions ─────────────────────────

-- Aditya deposits ₹80,000 (opening balance)
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, receiver_bal_after, txn_date)
VALUES ('TXN_A001', 'DEPOSIT', 'BANK', 'NXB100001', 'MicroBank', 'Aditya Sharma', 80000.00, 'Initial Deposit', 80000.00, '2025-06-01 09:05:00');

-- Aditya withdraws ₹5,000
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, sender_bal_after, txn_date)
VALUES ('TXN_A002', 'WITHDRAW', 'NXB100001', 'BANK', 'Aditya Sharma', 'MicroBank', 5000.00, 'ATM Withdrawal', 75000.00, '2025-06-03 14:30:00');

-- Priya deposits ₹125,000
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, receiver_bal_after, txn_date)
VALUES ('TXN_P001', 'DEPOSIT', 'BANK', 'NXB200002', 'MicroBank', 'Priya Mehta', 125000.00, 'Salary Credit', 125000.00, '2025-06-02 09:00:00');

-- Aditya sends ₹2,000 to Priya
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, sender_bal_after, receiver_bal_after, txn_date)
VALUES ('TXN_AP01', 'TRANSFER', 'NXB100001', 'NXB200002', 'Aditya Sharma', 'Priya Mehta', 2000.00, 'Lunch split', 73000.00, 127000.00, '2025-06-04 13:15:00');

-- Rohan deposits ₹50,000
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, receiver_bal_after, txn_date)
VALUES ('TXN_R001', 'DEPOSIT', 'BANK', 'NXB300003', 'MicroBank', 'Rohan Verma', 50000.00, 'Business Income', 50000.00, '2025-06-03 11:05:00');

-- Rohan withdraws ₹1,500
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, sender_bal_after, txn_date)
VALUES ('TXN_R002', 'WITHDRAW', 'NXB300003', 'BANK', 'Rohan Verma', 'MicroBank', 1500.00, 'Cash Withdrawal', 48500.00, '2025-06-05 18:20:00');

-- Priya sends ₹3,000 to Rohan
INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, from_name, to_name, amount, note, sender_bal_after, receiver_bal_after, txn_date)
VALUES ('TXN_PR01', 'TRANSFER', 'NXB200002', 'NXB300003', 'Priya Mehta', 'Rohan Verma', 3000.00, 'Movie tickets', 124000.00, 51500.00, '2025-06-06 19:00:00');


-- ==========================================================
-- USEFUL QUERIES FOR VIVA / DEMONSTRATION
-- ==========================================================

-- Q1: View all users with their accounts (JOIN)
SELECT
    u.name,
    u.email,
    u.phone,
    a.account_no,
    a.account_type,
    a.balance,
    a.opened_on
FROM Users u
JOIN Accounts a ON u.id = a.user_id
ORDER BY a.opened_on;


-- Q2: Full transaction history with sender/receiver names
SELECT
    t.id           AS txn_id,
    t.txn_type,
    t.from_name    AS sender,
    t.to_name      AS receiver,
    t.amount,
    t.note,
    t.status,
    t.txn_date
FROM Transactions t
ORDER BY t.txn_date DESC;


-- Q3: Account statement for a specific user (replace account number)
SELECT
    t.id,
    CASE
        WHEN t.from_account_no = 'NXB100001' THEN 'DEBIT'
        ELSE 'CREDIT'
    END AS dr_cr,
    t.txn_type,
    t.amount,
    CASE
        WHEN t.from_account_no = 'NXB100001' THEN t.sender_bal_after
        ELSE t.receiver_bal_after
    END AS balance_after,
    t.note,
    t.txn_date
FROM Transactions t
WHERE t.from_account_no = 'NXB100001'
   OR t.to_account_no   = 'NXB100001'
ORDER BY t.txn_date DESC;


-- Q4: Total deposits, withdrawals, transfers per account (GROUP BY + SUM)
SELECT
    a.account_no,
    u.name,
    a.balance                                                AS current_balance,
    SUM(CASE WHEN t.txn_type='DEPOSIT'  AND t.to_account_no   = a.account_no THEN t.amount ELSE 0 END) AS total_deposited,
    SUM(CASE WHEN t.txn_type='WITHDRAW' AND t.from_account_no = a.account_no THEN t.amount ELSE 0 END) AS total_withdrawn,
    COUNT(CASE WHEN t.txn_type='TRANSFER' THEN 1 END)       AS total_transfers
FROM Accounts a
JOIN Users u ON a.user_id = u.id
LEFT JOIN Transactions t
    ON t.from_account_no = a.account_no
    OR t.to_account_no   = a.account_no
GROUP BY a.account_no, u.name, a.balance;


-- Q5: Find account with highest balance (Subquery)
SELECT a.account_no, u.name, a.balance
FROM Accounts a
JOIN Users u ON a.user_id = u.id
WHERE a.balance = (SELECT MAX(balance) FROM Accounts);


-- Q6: Count transactions per user in last 30 days
SELECT
    u.name,
    COUNT(t.id) AS txn_count,
    SUM(t.amount) AS total_amount
FROM Users u
JOIN Accounts a ON u.id = a.user_id
JOIN Transactions t ON (t.from_account_no = a.account_no OR t.to_account_no = a.account_no)
WHERE t.txn_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)
GROUP BY u.name
ORDER BY txn_count DESC;


-- Q7: Create a VIEW for easy transaction reporting
CREATE OR REPLACE VIEW vw_transaction_report AS
SELECT
    t.id,
    t.txn_type,
    t.from_name  AS sender,
    t.to_name    AS receiver,
    t.from_account_no,
    t.to_account_no,
    t.amount,
    t.note,
    t.status,
    t.txn_date
FROM Transactions t;

-- Usage: SELECT * FROM vw_transaction_report WHERE sender = 'Aditya Sharma';


-- Q8: STORED PROCEDURE — Transfer money between accounts
DELIMITER //
CREATE PROCEDURE sp_transfer_money(
    IN  p_from_acc   VARCHAR(15),
    IN  p_to_acc     VARCHAR(15),
    IN  p_amount     DECIMAL(15,2),
    IN  p_note       VARCHAR(255),
    OUT p_status     VARCHAR(50)
)
BEGIN
    DECLARE v_from_balance DECIMAL(15,2);

    -- Check sender balance
    SELECT balance INTO v_from_balance
    FROM Accounts WHERE account_no = p_from_acc;

    IF v_from_balance < p_amount THEN
        SET p_status = 'FAILED: Insufficient Balance';
    ELSE
        -- Debit sender
        UPDATE Accounts SET balance = balance - p_amount WHERE account_no = p_from_acc;
        -- Credit receiver
        UPDATE Accounts SET balance = balance + p_amount WHERE account_no = p_to_acc;

        -- Record transaction
        INSERT INTO Transactions (id, txn_type, from_account_no, to_account_no, amount, note)
        VALUES (CONCAT('SP_TXN_', UNIX_TIMESTAMP()), 'TRANSFER', p_from_acc, p_to_acc, p_amount, p_note);

        SET p_status = 'SUCCESS';
    END IF;
END //
DELIMITER ;

-- Usage: CALL sp_transfer_money('NXB100001', 'NXB200002', 5000, 'Rent', @status);
--        SELECT @status;

-- ═══ End of database.sql ═══
