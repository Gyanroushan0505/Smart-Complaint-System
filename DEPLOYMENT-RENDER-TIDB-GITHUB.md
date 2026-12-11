# Smart Complaint — free deployment guide (GitHub + Render + TiDB Cloud)

This project is a Java 17 Maven WAR using Jakarta Servlet 6. It is configured to run in Tomcat 10.1 through the included Dockerfile.

## 1. Important security step

The previous database password has been removed from `DB.java`. The app now requires `DB_URL`, `DB_USER`, and `DB_PASSWORD` environment variables. Do not put real credentials in source code, GitHub, screenshots, or this repository. If the old database password was used anywhere else, rotate/change it.

## 2. Create the TiDB Cloud database

1. Create a TiDB Cloud Starter cluster and a database (for example, `smart_complaint`). Check the current Starter free-quota and region availability in TiDB Cloud before creating it.
2. Open the cluster connection details and create/obtain the SQL user and password. Allow network access as required by the cluster.
3. Open the SQL editor or connect with a MySQL client, select the `smart_complaint` database, and run `src/main/resources/schema-tidb.sql`. This file intentionally omits `CREATE DATABASE` and `USE`; select the target database first.
4. Copy the JDBC connection endpoint details. Build the JDBC URL in this form, using the actual host and database name shown by TiDB Cloud:

   `jdbc:mysql://YOUR_TIDB_HOST:4000/smart_complaint?sslMode=VERIFY_IDENTITY`

   Use the username and password shown/generated for that TiDB user. Do not guess the hostname or credentials. If TiDB's connection dialog provides a different TLS/CA instruction, follow the provider's current instructions.

## 3. Push the project to GitHub

1. Create a new GitHub repository.
2. Upload/push the contents of this project folder (the folder containing `pom.xml`, `Dockerfile`, and `render.yaml`).
3. Confirm `.env` files and `target/` are not committed. `.gitignore` and `.dockerignore` are included.

## 4. Deploy on Render

1. Sign in to Render and choose **New + → Blueprint** (or create a **Web Service** from the GitHub repository and choose Docker).
2. Select this GitHub repository. Render should detect `render.yaml`; otherwise set Runtime to Docker and Dockerfile path to `./Dockerfile`.
3. Select the Free plan if it is available for your account/region.
4. In the Render service Environment settings, add these values from TiDB Cloud:
   - `DB_URL` = complete JDBC URL
   - `DB_USER` = TiDB SQL username
   - `DB_PASSWORD` = TiDB SQL password
5. Deploy. The Dockerfile builds the WAR with Maven and runs it on Tomcat 10.1. The app is deployed at the root URL.

## 5. Verify

Open `https://YOUR-RENDER-SERVICE.onrender.com/admin-login.html`. Test registration/login, OTP email delivery, complaint submission, admin/staff workflows, and persistence after a restart. Render's free web service may spin down after inactivity; the first request after spin-down can take time. Free-plan terms and availability can change, so verify them in the Render dashboard.

## 6. Email OTP configuration

`EmailOtpService.java` reads `SMTP_HOST` (default `smtp.gmail.com`), `SMTP_PORT` (default `587`), `SMTP_USER` (or `SMTP_EMAIL`), `SMTP_PASSWORD` (or `SMTP_APP_PASSWORD`), and `SMTP_FROM` (defaults to the username). For Gmail, use an App Password where eligible, not your normal account password. Add these values in Render Environment settings. Never commit email passwords or app passwords.

## 7. Notes

- `schema.sql` remains available for local MySQL setup. `schema-tidb.sql` is the TiDB import version.
- Do not commit credentials. If any real password was previously committed to GitHub, changing the file is not enough: rotate the credential.
- A successful Docker build does not prove the live TiDB connection or SMTP delivery; test both after deployment.
