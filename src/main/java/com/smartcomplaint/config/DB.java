package com.smartcomplaint.config;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

/** Database connection configured through environment variables.
 * Set DB_URL, DB_USER and DB_PASSWORD in the hosting provider.
 */
public final class DB {
    private DB() {}

    private static String requiredEnv(String name) throws SQLException {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new SQLException("Missing required environment variable: " + name);
        }
        return value.trim();
    }

    public static Connection get() throws SQLException {
        String url = requiredEnv("DB_URL");
        String user = requiredEnv("DB_USER");
        String pass = requiredEnv("DB_PASSWORD");

        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (ClassNotFoundException e) {
            throw new SQLException("MySQL JDBC driver not found. Check the Maven dependency.", e);
        }

        return DriverManager.getConnection(url, user, pass);
    }
}
