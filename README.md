# MUSICA-Design-and-Implementation-of-a-Secure-IAM-System-with-Integrated-Cybersecurity-Monitoring

# MUSICA – Login & Identity Management System 🔐

**Implementing Identity and Access Management (IAM) in a Real-World Login System**

MUSICA is a full-stack web application developed to demonstrate the practical implementation of Identity and Access Management (IAM) concepts in a real-world user authentication system.

The primary objective of this project is to make user authentication more secure by implementing multiple authentication methods, identity verification, session management, and login activity monitoring.

MUSICA combines a modern user interface with backend authentication and security mechanisms to demonstrate how IAM can be integrated into an actual web application.

---

## 🎯 Project Objectives

- Implement secure user authentication.
- Provide multiple authentication methods.
- Implement Multi-Factor Authentication (MFA).
- Manage user sessions securely.
- Monitor user login activity.
- Maintain login history and security alerts.
- Demonstrate practical IAM implementation in a real-world application.

## ✨ Key Features

### 1. User Authentication
- Email and password-based login.
- User registration.
- Google OAuth authentication.
- Email verification.
- Forgot password and password reset functionality.

### 2. Multi-Factor Authentication (MFA)
- Email-based One-Time Password (OTP) verification.
- OTP verification during login.
- OTP expiration.
- Resend OTP functionality.
- Limited OTP verification attempts.

### 3. Password Security
- Password strength indicator.
- Password complexity validation.
- Secure password handling.
- Password reset functionality.

### 4. Session Management
- Secure session-based authentication.
- Remember Me functionality.
- Session expiration.
- Session revocation.
- Persistent login management.

### 5. Login Monitoring & Security
- Login history recording.
- IP address tracking.
- Browser and user-agent identification.
- Authentication method tracking.
- Approximate login location detection where public IP information is available.
- Suspicious login detection groundwork.
- Security alert management.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| Vite | Frontend build tool |
| CSS | User interface styling |
| Lucide React | Icons |
| Python | Backend development |
| FastAPI | Backend API framework |
| SQLite | Database |
| Google OAuth | Third-party authentication |
| Email OTP | Multi-Factor Authentication |
| Swagger UI | API documentation |

## 📸 Application Screenshots

### 1. MUSICA Home Dashboard

The main application interface.

![MUSICA Home Dashboard](Screenshorts/Capture.PNG)

### 2. Login & Registration Interface

User authentication interface with email/password and social login options.

![MUSICA Login Page](Screenshorts/Capture1.PNG)

### 3. Email OTP Notification

An OTP verification email received in Gmail as part of the email-based authentication process.

![MUSICA OTP Email](Screenshorts/Capture2.PNG)

### 4. Two-Step Verification

The OTP verification interface used to provide an additional layer of authentication.

![MUSICA Two-Step Verification](Screenshorts/Capture3.PNG)

### 5. User Profile

User profile and account information management.

![MUSICA User Profile](Screenshorts/Capture4.PNG)

### 6. Account Settings

Account configuration and user preference management.

![MUSICA Settings](Screenshorts/Capture5.PNG)

### 7. Account Security Dashboard

Displays login activity, security information, and available security alerts.

![MUSICA Account Security](Screenshorts/Capture6.PNG)

### 8. Backend API Documentation

FastAPI Swagger documentation showing the backend API endpoints.

![MUSICA API Documentation](Screenshorts/Capture7.PNG)

### 9. Password Strength & Verification

Password strength validation and verification interface.

![MUSICA Password Security](Screenshorts/Capture8.PNG)

---

## 📂 Project Structure

```text
MUSICA/
│
├── user-app/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── package-lock.json
│
├── backend/
│   ├── main.py
│   ├── auth.py
│   ├── database.py
│   ├── federation.py
│   └── requirements.txt
│
├── screenshots/
│   ├── Capture.PNG
│   ├── Capture1.PNG
│   ├── Capture2.PNG
│   ├── Capture3.PNG
│   ├── Capture4.PNG
│   ├── Capture5.PNG
│   ├── Capture6.PNG
│   ├── Capture7.PNG
│   └── Capture8.PNG
│
├── .gitignore
└── README.md
```

## 🚀 Installation & Setup

### Prerequisites

- Python
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd MUSICA
```

### 2. Setup the Frontend

```bash
cd user-app
npm install
npm run dev
```

Frontend address:

```text
http://localhost:5173
```

### 3. Setup the Backend

Open another terminal:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables and authentication credentials.

Start the backend:

```bash
uvicorn main:app --reload
```

Backend API documentation:

```text
http://localhost:8000/docs
```

## 🔮 Future Scope

- Advanced device recognition.
- New-device login notifications.
- Improved IP-based geolocation.
- Enhanced suspicious login detection.
- Additional authentication methods.
- Further improvements to identity and access security.

## 🎓 Project Information

| Detail | Description |
|---|---|
| Project Name | MUSICA |
| Project Domain | Cybersecurity |
| Project Focus | Identity and Access Management (IAM) |
| Project Type | Full-Stack Web Application |
| Frontend | React.js |
| Backend | Python FastAPI |
| Database | SQLite |

## 🔒 Security Note

This repository is intended for educational and demonstration purposes.

Sensitive credentials, API keys, environment variables, private user information, and authentication secrets should not be included in the repository.

---

**MUSICA – Implementing Identity and Access Management in a Real-World Login System.**

*Developed as an academic project to explore practical IAM concepts, authentication mechanisms, and application security.*
