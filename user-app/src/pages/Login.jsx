
import "./Login.css";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";
import { FcGoogle } from "react-icons/fc";
import { FaApple } from "react-icons/fa";
import { FaMicrosoft } from "react-icons/fa";

const API = "http://localhost:8000/api/auth";
console.log("Turnstile Site Key:", import.meta.env.VITE_TURNSTILE_SITE_KEY);
export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [captchaToken, setCaptchaToken] = useState("");
const [captchaKey, setCaptchaKey] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // MFA
  const [mfa, setMfa] = useState(false);
  const [verificationPurpose, setVerificationPurpose] = useState("login");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [expiresIn, setExpiresIn] = useState(300);
  const [resendIn, setResendIn] = useState(60);
  const [editingEmail, setEditingEmail] = useState(false);

  // Password reset
  const [resetStage, setResetStage] = useState("email");
  const [resetChallengeId, setResetChallengeId] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetExpiresIn, setResetExpiresIn] = useState(300);
  const [resetResendIn, setResetResendIn] = useState(60);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // --------------------------------------------------
  // GOOGLE FEDERATION
  // --------------------------------------------------

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const federated = params.get("federated");
    const reason = params.get("reason");

    if (federated === "success") {
      window.history.replaceState({}, "", window.location.pathname);

      axios.get(`${API}/me`, {
        withCredentials: true,
        timeout: 15000
      })
      .then(response => {
        if (response.data.authenticated) {
          onLogin?.(response.data.user);
        } else {
          setMessage("Google login could not verify your session.");
        }
      })
      .catch(error => {
        console.error("Google session error:", error);
        setMessage("Could not verify your Google login. Please try again.");
      });
    }

    if (federated === "error") {
      window.history.replaceState({}, "", window.location.pathname);

      if (reason === "account_exists") {
        setMessage(
          "This email already has a MUSICA account. Sign in using your existing method."
        );
      } else {
        setMessage(`Google authentication failed: ${reason || "unknown error"}`);
      }
    }
  }, [onLogin]);

  // --------------------------------------------------
  // TIME FORMAT
  // --------------------------------------------------

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }

  // --------------------------------------------------
  // COUNTDOWNS
  // --------------------------------------------------

  useEffect(() => {
    if (!mfa) return;

    const timer = setInterval(() => {
      setExpiresIn(value => Math.max(0, value - 1));
      setResendIn(value => Math.max(0, value - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [mfa, challengeId]);

  useEffect(() => {
    if (mode !== "forgot" || resetStage !== "otp") return;

    const timer = setInterval(() => {
      setResetExpiresIn(value => Math.max(0, value - 1));
      setResetResendIn(value => Math.max(0, value - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, resetStage, resetChallengeId]);

  // --------------------------------------------------
  // API REQUEST
  // --------------------------------------------------

  async function request(endpoint, data = {}) {
    const response = await fetch(`${API}/${endpoint}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.detail || result.message || "Something went wrong. Please try again."
      );
    }

    return result;
  }

  // --------------------------------------------------
  // PASSWORD STRENGTH
  // --------------------------------------------------

  function getPasswordStrength(value) {
    const checks = {
      length: value.length >= 8,
      uppercase: /[A-Z]/.test(value),
      lowercase: /[a-z]/.test(value),
      number: /[0-9]/.test(value),
      special: /[^A-Za-z0-9]/.test(value)
    };

    const score = Object.values(checks).filter(Boolean).length;

    let strength = "Weak";

    if (score >= 3) strength = "Medium";
    if (score === 5) strength = "Strong";

    return { checks, score, strength };
  }

  // --------------------------------------------------
  // OPEN OTP SCREEN
  // --------------------------------------------------

  function openVerification(result) {
    setChallengeId(result.challenge_id);
    setVerificationPurpose(result.purpose || "login");

    setExpiresIn(result.expires_in || 300);
    setResendIn(result.resend_after || 60);

    setCode("");
    setEditingEmail(false);
    setMfa(true);

    setMessage(result.message || "Verification code sent to your email.");
  }

  // --------------------------------------------------
  // SWITCH MODE
  // --------------------------------------------------

  function switchMode(next) {
    setMode(next);
    setMessage("");
    setPassword("");
    setCode("");
    setMfa(false);
    setEditingEmail(false);

    setResetStage("email");
    setResetChallengeId("");
    setResetCode("");
    setNewPassword("");
    setConfirmPassword("");
  }

  // --------------------------------------------------
  // LOGIN / SIGNUP / FORGOT PASSWORD
  // --------------------------------------------------

  
async function handleSubmit(e) {
  // IMPORTANT: Stop the browser from reloading the page first
  e.preventDefault();

  const needsCaptcha =
    mode === "login" ||
    mode === "signup" ||
    (mode === "forgot" && resetStage === "email");

  if (needsCaptcha && !captchaToken) {
    setMessage("Please complete the CAPTCHA verification.");
    return;
  }

  setLoading(true);
  setMessage("");

  try {
    if (mode === "login") {
      const result = await request("login", {
        email,
        password,
        remember_me: remember,
        captcha_token: captchaToken
      });

      if (result.mfa_required) {
        openVerification(result);
      } else if (result.authenticated) {
        onLogin?.(result.user);
      } else {
        setMessage("Login was unsuccessful.");
      }
    }

    else if (mode === "signup") {
      const result = await request("register", {
        name,
        email,
        password,
        captcha_token: captchaToken
      });

      openVerification(result);
    }

    else if (mode === "forgot" && resetStage === "email") {
      const result = await request("forgot-password", {
        email,
        captcha_token: captchaToken
      });

      setResetChallengeId(result.challenge_id);
      setResetStage("otp");
      setResetExpiresIn(300);
      setResetResendIn(60);
      setResetCode("");

      setMessage(result.message);
    }

    else if (mode === "forgot" && resetStage === "otp") {
      if (resetExpiresIn <= 0) {
        setMessage("Your code has expired. Please request a new code.");
        return;
      }

      if (resetCode.length !== 6) {
        setMessage("Please enter the complete six-digit code.");
        return;
      }

      if (newPassword !== confirmPassword) {
        setMessage("Passwords do not match.");
        return;
      }

      if (newPassword.length < 8) {
        setMessage("Password must contain at least 8 characters.");
        return;
      }

      const result = await request("reset-password", {
        challenge_id: resetChallengeId,
        code: resetCode,
        new_password: newPassword
      });

      setMessage(result.message || "Password changed successfully.");

      setResetStage("email");
      setResetCode("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        switchMode("login");
      }, 2000);
    }

  } catch (error) {
    setMessage(error.message);
  } finally {
    setLoading(false);

    if (needsCaptcha) {
      setCaptchaToken("");
      setCaptchaKey(value => value + 1);
    }
  }
}


  // --------------------------------------------------
  // VERIFY MFA
  // --------------------------------------------------

  async function verifyMFA(e) {
    e.preventDefault();

    if (expiresIn <= 0) {
      setMessage("Your code has expired. Please request a new one.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result = await request("mfa/verify", {
        challenge_id: challengeId,
        code,
        remember_me: remember
      });

      if (result.email_verified) {
        setMfa(false);
        setMode("login");
        setPassword("");
        setCode("");

        setMessage(
          "Email verified successfully! You can now sign in to MUSICA."
        );

        return;
      }

      if (result.authenticated) {
        onLogin?.(result.user);
      } else {
        setMessage(result.message || "Verification was unsuccessful.");
      }

    } catch (error) {
      setMessage(error.message);
    } finally {
  setLoading(false);

  if (needsCaptcha) {
    setCaptchaToken("");
    setCaptchaKey(value => value + 1);
  }
}
  }

  // --------------------------------------------------
  // RESEND MFA OTP
  // --------------------------------------------------

  async function resendOTP() {
    if (resendIn > 0) return;

    setLoading(true);
    setMessage("");

    try {
      const result = await request("mfa/resend", {
        challenge_id: challengeId
      });

      openVerification(result);

    } catch (error) {
      setMessage(error.message);
    } finally {
  setLoading(false);

  if (needsCaptcha) {
    setCaptchaToken("");
    setCaptchaKey(value => value + 1);
  }
}
  }

  // --------------------------------------------------
  // CHANGE EMAIL
  // --------------------------------------------------

  async function changeEmail() {
    if (!email.trim()) {
      setMessage("Please enter your new email address.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result = await request("mfa/change-email", {
        challenge_id: challengeId,
        email
      });

      openVerification(result);

    } catch (error) {
      setMessage(error.message);
    } finally {
  setLoading(false);

  if (needsCaptcha) {
    setCaptchaToken("");
    setCaptchaKey(value => value + 1);
  }
}
  }

  // --------------------------------------------------
  // RESEND PASSWORD RESET OTP
  // --------------------------------------------------

  async function resendResetOTP() {
    if (resetResendIn > 0) return;

    setLoading(true);
    setMessage("");

    try {
      const result = await request("mfa/resend", {
        challenge_id: resetChallengeId
      });

      setResetChallengeId(result.challenge_id);
      setResetExpiresIn(result.expires_in || 300);
      setResetResendIn(result.resend_after || 60);
      setResetCode("");

      setMessage("A new reset code has been sent.");

    } catch (error) {
      setMessage(error.message);
    } finally {
  setLoading(false);

  if (needsCaptcha) {
    setCaptchaToken("");
    setCaptchaKey(value => value + 1);
  }
}
  }

  // --------------------------------------------------
  // SOCIAL LOGIN
  // --------------------------------------------------

  function socialLogin(provider) {
    if (provider !== "google") {
      setMessage(`${provider} federation will be implemented next.`);
      return;
    }

    window.location.href = `${API}/oauth/google`;
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="login-page">
      <div className="login-overlay" />

      <div className="login-card">

        <div className="music-logo">♫ MUSICA</div>

        {!mfa ? (
          <>
            <div className="login-heading">
              <h1>
                {mode === "login"
                  ? "Welcome Back"
                  : mode === "signup"
                  ? "Create Account"
                  : "Reset Password"}
              </h1>

              <p>Your music. Your world. Your vibe.</p>
            </div>

            {mode !== "forgot" && (
              <>
                <div className="auth-tabs">
                  <button
                    type="button"
                    className={mode === "login" ? "active" : ""}
                    onClick={() => switchMode("login")}
                  >
                    Sign In
                  </button>

                  <button
                    type="button"
                    className={mode === "signup" ? "active" : ""}
                    onClick={() => switchMode("signup")}
                  >
                    Sign Up
                  </button>
                </div> 
                <div className="social-login">
                 <button
                   type="button"
                   onClick={() => socialLogin("google")}
                 >
                   <FcGoogle size={21} />
                   <span>Continue with Google</span>
                 </button>

                 <button
                   type="button"
                   onClick={() => socialLogin("apple")}
                 >
                   <FaApple size={22} />
                   <span>Continue with Apple</span>
                 </button>

                 <button
                   type="button"
                   onClick={() => socialLogin("microsoft")}
                 >
                   <FaMicrosoft size={21} />
                   <span>Continue with Microsoft</span>
                 </button>
               </div>


                <div className="auth-divider">
                  <span />
                  <p>OR CONTINUE WITH EMAIL</p>
                  <span />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit}>

              {mode === "signup" && (
                <div className="input-group">
                  <label>Full Name</label>

                  <input
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                  />
                </div>
              )}

              {mode === "forgot" ? (
                resetStage === "email" ? (
                  <div className="input-group">
                    <label>Email Address</label>

                    <input
                      type="email"
                      placeholder="Enter your registered email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                    />
                  </div>
                ) : (
                  <>
                    <p className="verification-email">
                      Reset code sent to: <strong>{email}</strong>
                    </p>

                    <div className="otp-timer">
                      <p>
                        Code expires in:
                        <strong> {formatTime(resetExpiresIn)}</strong>
                      </p>
                    </div>

                    <div className="input-group">
                      <label>6-Digit Reset Code</label>

                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="000000"
                        value={resetCode}
                        onChange={e =>
                          setResetCode(e.target.value.replace(/\D/g, ""))
                        }
                        required
                      />
                    </div>

                    <div className="input-group">
                      <label>New Password</label>

                      <input
                        type="password"
                        placeholder="Enter new password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        minLength={8}
                        maxLength={128}
                        required
                      />
                    </div>

                    <div className="input-group">
                      <label>Confirm New Password</label>

                      <input
                        type="password"
                        placeholder="Confirm new password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        minLength={8}
                        maxLength={128}
                        required
                      />
                    </div>

                    {newPassword.length > 0 && (() => {
                      const result = getPasswordStrength(newPassword);

                      return (
                        <div className="password-strength">
                          <div className="strength-heading">
                            <span>Password strength</span>
                            <strong>{result.strength}</strong>
                          </div>

                          <div className="strength-bars">
                            {[1, 2, 3, 4, 5].map(number => (
                              <span
                                key={number}
                                className={
                                  number <= result.score
                                    ? `filled strength-${result.strength.toLowerCase()}`
                                    : ""
                                }
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      className="back-login"
                      onClick={resendResetOTP}
                      disabled={loading || resetResendIn > 0}
                    >
                      {resetResendIn > 0
                        ? `Resend code in ${formatTime(resetResendIn)}`
                        : "Resend Reset Code"}
                    </button>
                  </>
                )
              ) : (
                <>
                  <div className="input-group">
                    <label>Email Address</label>

                    <input
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>Password</label>

                    <div className="password-field">
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        minLength={8}
                        maxLength={128}
                        required
                      />

                      <button
                        type="button"
                        className="show-password"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  {mode === "signup" && password.length > 0 && (() => {
                    const result = getPasswordStrength(password);

                    return (
                      <div className="password-strength">
                        <div className="strength-heading">
                          <span>Password strength</span>
                          <strong>{result.strength}</strong>
                        </div>

                        <div className="strength-bars">
                          {[1, 2, 3, 4, 5].map(number => (
                            <span
                              key={number}
                              className={
                                number <= result.score
                                  ? `filled strength-${result.strength.toLowerCase()}`
                                  : ""
                              }
                            />
                          ))}
                        </div>

                        <div className="password-requirements">
                          <p className={result.checks.length ? "valid" : ""}>
                            ✓ At least 8 characters
                          </p>

                          <p className={result.checks.uppercase ? "valid" : ""}>
                            ✓ One uppercase letter
                          </p>

                          <p className={result.checks.lowercase ? "valid" : ""}>
                            ✓ One lowercase letter
                          </p>

                          <p className={result.checks.number ? "valid" : ""}>
                            ✓ One number
                          </p>

                          <p className={result.checks.special ? "valid" : ""}>
                            ✓ One special character
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  {mode === "login" && (
                    <div className="login-options">
                      <label className="remember-option">
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={e => setRemember(e.target.checked)}
                        />

                        Remember this device
                      </label>

                      <button
                        type="button"
                        className="text-link"
                        onClick={() => switchMode("forgot")}
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                </>
              )}
              
              {(
               mode === "login" ||
               mode === "signup" ||
               (mode === "forgot" && resetStage === "email")
              ) && (
                <div className="captcha-container">
                 <Turnstile
                   key={captchaKey}
                   siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                   onSuccess={(token) => setCaptchaToken(token)}
                   onExpire={() => setCaptchaToken("")}
                   onError={() => setCaptchaToken("")}
                 />
                </div>
              )}
              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                  ? "Sign In"
                  : mode === "signup"
                  ? "Create Account"
                  : resetStage === "email"
                  ? "Send Reset Code"
                  : "Reset Password"}
              </button>
            </form>

            {mode === "forgot" && (
              <button
                type="button"
                className="back-login"
                onClick={() => switchMode("login")}
              >
                ← Back to Sign In
              </button>
            )}

            {mode === "login" && (
              <div className="signup-text">
                New to MUSICA?

                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                >
                  Create an account
                </button>
              </div>
            )}

            {mode === "signup" && (
              <div className="signup-text">
                Already have an account?

                <button
                  type="button"
                  onClick={() => switchMode("login")}
                >
                  Sign In
                </button>
              </div>
            )}
          </>
        ) : (
          // EMAIL OTP SCREEN
          <div className="mfa-section">
            <div className="mfa-icon">✧</div>

            <h1>
              {verificationPurpose === "signup"
                ? "Verify Your Email"
                : "Two-Step Verification"}
            </h1>

            <p>
              {verificationPurpose === "signup"
                ? "We've sent a 6-digit verification code to your email."
                : "Enter the 6-digit login verification code sent to your email."}
            </p>

            {!editingEmail ? (
              <p className="verification-email">
                <strong>{email}</strong>
              </p>
            ) : (
              <div className="input-group">
                <label>Correct Email Address</label>

                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter correct email"
                  required
                />
              </div>
            )}

            <div className="otp-timer">
              <p>
                Code expires in:
                <strong> {formatTime(expiresIn)}</strong>
              </p>

              {expiresIn === 0 && (
                <p className="otp-expired">
                  Your verification code has expired.
                </p>
              )}
            </div>

            {!editingEmail ? (
              <form onSubmit={verifyMFA}>
                <div className="input-group">
                  <label>6-Digit Verification Code</label>

                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    value={code}
                    onChange={e =>
                      setCode(e.target.value.replace(/\D/g, ""))
                    }
                    required
                  />
                </div>

                <button
                  className="login-button"
                  disabled={loading || code.length !== 6 || expiresIn === 0}
                >
                  {loading ? "Verifying..." : "Verify Email"}
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="login-button"
                onClick={changeEmail}
                disabled={loading}
              >
                {loading ? "Sending..." : "Change Email & Send New Code"}
              </button>
            )}

            {!editingEmail && (
              <button
                type="button"
                className="back-login"
                onClick={resendOTP}
                disabled={loading || resendIn > 0}
              >
                {resendIn > 0
                  ? `Resend code in ${formatTime(resendIn)}`
                  : "Resend Verification Code"}
              </button>
            )}

            {verificationPurpose === "signup" && (
              <button
                type="button"
                className="back-login"
                onClick={() => {
                  setEditingEmail(!editingEmail);
                  setMessage("");
                }}
              >
                {editingEmail
                  ? "← Back to verification"
                  : "Change email address"}
              </button>
            )}

            <button
              type="button"
              className="back-login"
              onClick={() => switchMode("login")}
            >
              ← Back to Login
            </button>
          </div>
        )}

        {message && (
          <div className="auth-message">
            {message}
          </div>
        )}

      </div>

      <div className="login-footer">
        EXPERIENCE MUSIC DIFFERENTLY
      </div>
    </div>
  );
}
