package com.smartcomplaint.service;

import jakarta.mail.*;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Properties;

public final class EmailOtpService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int OTP_EXPIRY_MINUTES = 5;

    private EmailOtpService() {}

    public static String generateOtp() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    public static String sha256(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public static void ensureOtpTable(Connection con) throws SQLException {
        String ddl =
                "CREATE TABLE IF NOT EXISTS email_otps (" +
                " id BIGINT PRIMARY KEY AUTO_INCREMENT," +
                " email VARCHAR(150) NOT NULL," +
                " purpose VARCHAR(20) NOT NULL," +
                " otp_hash CHAR(64) NOT NULL," +
                " expires_at TIMESTAMP NOT NULL," +
                " verified_at TIMESTAMP NULL," +
                " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP," +
                " INDEX idx_email_otp (email, purpose, created_at)" +
                ")";
        try (Statement st = con.createStatement()) {
            st.execute(ddl);
        }
    }

    public static void createAndSendOtp(Connection con, String email, String purpose, String subjectLabel)
            throws SQLException, MessagingException {

        ensureOtpTable(con);
        String cleanEmail = email.trim().toLowerCase();
        String otp = generateOtp();
        String hash = sha256(cleanEmail + ":" + purpose + ":" + otp);
        Timestamp expiresAt = Timestamp.from(Instant.now().plus(OTP_EXPIRY_MINUTES, ChronoUnit.MINUTES));

        // Invalidate previous unverified OTPs for same email and purpose
        try (PreparedStatement invalidate = con.prepareStatement(
                "UPDATE email_otps SET verified_at = CURRENT_TIMESTAMP " +
                "WHERE email = ? AND purpose = ? AND verified_at IS NULL")) {
            invalidate.setString(1, cleanEmail);
            invalidate.setString(2, purpose);
            invalidate.executeUpdate();
        }

        try (PreparedStatement insert = con.prepareStatement(
                "INSERT INTO email_otps (email, purpose, otp_hash, expires_at) VALUES (?, ?, ?, ?)")) {
            insert.setString(1, cleanEmail);
            insert.setString(2, purpose);
            insert.setString(3, hash);
            insert.setTimestamp(4, expiresAt);
            insert.executeUpdate();
        }

        sendEmail(cleanEmail, otp, subjectLabel);
    }

    public static boolean verifyOtp(Connection con, String email, String purpose, String otp)
            throws SQLException {

        ensureOtpTable(con);
        String cleanEmail = email.trim().toLowerCase();
        String cleanOtp = otp == null ? "" : otp.trim();
        if (!cleanOtp.matches("\\d{6}")) {
            return false;
        }

        String expectedHash = sha256(cleanEmail + ":" + purpose + ":" + cleanOtp);

        String selectSql =
                "SELECT id, otp_hash, expires_at FROM email_otps " +
                "WHERE email = ? AND purpose = ? AND verified_at IS NULL " +
                "ORDER BY id DESC LIMIT 1";

        try (PreparedStatement ps = con.prepareStatement(selectSql)) {
            ps.setString(1, cleanEmail);
            ps.setString(2, purpose);

            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return false;
                }

                long id = rs.getLong("id");
                String storedHash = rs.getString("otp_hash");
                Timestamp expiresAt = rs.getTimestamp("expires_at");

                if (expiresAt == null || expiresAt.toInstant().isBefore(Instant.now())) {
                    return false;
                }

                if (!MessageDigest.isEqual(
                        storedHash.getBytes(StandardCharsets.UTF_8),
                        expectedHash.getBytes(StandardCharsets.UTF_8))) {
                    return false;
                }

                try (PreparedStatement markUsed = con.prepareStatement(
                        "UPDATE email_otps SET verified_at = CURRENT_TIMESTAMP WHERE id = ?")) {
                    markUsed.setLong(1, id);
                    markUsed.executeUpdate();
                }

                return true;
            }
        }
    }

    public static void sendEmail(String toEmail, String otp, String subjectLabel) throws MessagingException {
        String host = env("SMTP_HOST", "smtp.gmail.com");
        String port = env("SMTP_PORT", "587");
        String username = env("SMTP_USER", env("SMTP_EMAIL", ""));
        String password = env("SMTP_PASSWORD", env("SMTP_APP_PASSWORD", ""));
        String from = env("SMTP_FROM", username);
        String senderName = "Smart Complaint Team";

        if (username.isBlank() || password.isBlank()) {
            throw new MessagingException(
                    "SMTP credentials not configured on server. Set SMTP_USER and SMTP_PASSWORD environment variables.");
        }

        Properties props = new Properties();
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", "true");
        props.put("mail.smtp.host", host);
        props.put("mail.smtp.port", port);
        props.put("mail.smtp.ssl.trust", host);

        Session mailSession = Session.getInstance(props, new Authenticator() {
            @Override
            protected PasswordAuthentication getPasswordAuthentication() {
                return new PasswordAuthentication(username, password);
            }
        });

        MimeMessage msg = new MimeMessage(mailSession);
       try {
    msg.setFrom(new InternetAddress(from, "Smart Complaint Team By Gyan Roushan", "UTF-8"));
} catch (java.io.UnsupportedEncodingException e) {
    throw new MessagingException(" Smart Complaint Team By Gyan Roushan", e);
}
        msg.setRecipients(Message.RecipientType.TO, InternetAddress.parse(toEmail));
        msg.setSubject("Smart Complaint - " + subjectLabel + " OTP");
        msg.setText(
                "Hello,\n\n" +
                "Your One-Time Password (OTP) for " + subjectLabel + " is: " + otp + "\n\n" +
                "This OTP is valid for " + OTP_EXPIRY_MINUTES + " minutes. Do not share this code with anyone.\n\n" +
                "- Smart Complaint Management System"
        );

        Transport.send(msg);
    }

    private static String env(String key, String fallback) {
        String value = System.getenv(key);
        if (value == null || value.isBlank()) {
            value = System.getProperty(key);
        }
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }
}
