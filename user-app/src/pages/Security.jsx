
import { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  MapPin,
  Monitor,
  Smartphone,
  Globe,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  LockKeyhole,
} from "lucide-react";

const API_BASE = "http://localhost:8000/api/auth";

function formatDate(dateString) {
  if (!dateString) return "Unknown";

  const date = new Date(
    dateString.replace(" ", "T") + "Z"
  );

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  return date.toLocaleString();
}

function getDevice(userAgent = "") {
  if (/Android/i.test(userAgent)) return "Android device";
  if (/iPhone|iPad/i.test(userAgent)) return "Apple device";
  if (/Windows/i.test(userAgent)) return "Windows computer";
  if (/Macintosh|Mac OS/i.test(userAgent)) return "Mac computer";
  if (/Linux/i.test(userAgent)) return "Linux computer";

  return "Unknown device";
}

function Security({ onNavigate }) {
  const [loginHistory, setLoginHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingAlert, setUpdatingAlert] = useState(null);

  const fetchSecurityData = async () => {
    setLoading(true);
    setError("");

    try {
      const [historyResponse, alertsResponse] =
        await Promise.all([
          fetch(`${API_BASE}/security/login-history`, {
            method: "GET",
            credentials: "include",
          }),

          fetch(`${API_BASE}/security/alerts`, {
            method: "GET",
            credentials: "include",
          }),
        ]);

      if (historyResponse.status === 401 ||
          alertsResponse.status === 401) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      if (!historyResponse.ok || !alertsResponse.ok) {
        throw new Error(
          "Unable to load security information."
        );
      }

      const historyData = await historyResponse.json();
      const alertsData = await alertsResponse.json();

      setLoginHistory(historyData.login_history || []);
      setAlerts(alertsData.alerts || []);

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
  }, []);

  const markAsRead = async (alertId) => {
    setUpdatingAlert(alertId);

    try {
      const response = await fetch(
        `${API_BASE}/security/alerts/${alertId}/read`,
        {
          method: "PATCH",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Could not update this alert.");
      }

      setAlerts((previousAlerts) =>
        previousAlerts.map((alert) =>
          alert.id === alertId
            ? { ...alert, is_read: 1 }
            : alert
        )
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingAlert(null);
    }
  };

  const unreadCount = alerts.filter(
    (alert) => !alert.is_read
  ).length;

  return (
    <div className="security-page">
      <div className="security-header">
        <div>
          <div className="security-heading">
            <ShieldCheck size={32} />
            <h1>Account Security</h1>
          </div>

          <p>
            Monitor your login activity and protect your MUSICA account.
          </p>
        </div>

        <button
          className="security-refresh"
          onClick={fetchSecurityData}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="security-error">
          <AlertTriangle size={19} />
          {error}
        </div>
      )}

      <div className="security-stats">
        <div className="security-stat-card">
          <div className="security-stat-icon">
            <Monitor size={23} />
          </div>
          <div>
            <span>Total Login Records</span>
            <h2>{loginHistory.length}</h2>
          </div>
        </div>

        <div className="security-stat-card">
          <div className="security-stat-icon">
            <ShieldAlert size={23} />
          </div>
          <div>
            <span>Security Alerts</span>
            <h2>{alerts.length}</h2>
          </div>
        </div>

        <div className="security-stat-card">
          <div className="security-stat-icon">
            <LockKeyhole size={23} />
          </div>
          <div>
            <span>Unread Alerts</span>
            <h2>{unreadCount}</h2>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="security-loading">
          <RefreshCw className="security-spinner" size={28} />
          <p>Loading your security information...</p>
        </div>
      ) : (
        <>
          {/* SECURITY ALERTS */}

          <section className="security-section">
            <div className="security-section-heading">
              <div>
                <ShieldAlert size={23} />
                <h2>Security Alerts</h2>
              </div>

              <span className="security-count">
                {unreadCount} unread
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="security-empty">
                <CheckCircle size={35} />
                <h3>No security alerts</h3>
                <p>
                  You don't have any recorded security alerts.
                </p>
              </div>
            ) : (
              <div className="security-list">
                {alerts.map((alert) => (
                  <div
                    className={`security-alert ${
                      alert.is_read ? "read" : "unread"
                    }`}
                    key={alert.id}
                  >
                    <div className="security-alert-icon">
                      <AlertTriangle size={22} />
                    </div>

                    <div className="security-alert-content">
                      <div className="security-alert-top">
                        <h3>
                          {alert.alert_type.replaceAll("_", " ")}
                        </h3>

                        <span
                          className={`severity ${alert.severity}`}
                        >
                          {alert.severity}
                        </span>
                      </div>

                      <p>{alert.message}</p>

                      <small>
                        <Clock size={13} />
                        {formatDate(alert.created_at)}
                      </small>

                      {!alert.is_read && (
                        <button
                          className="mark-read-button"
                          onClick={() => markAsRead(alert.id)}
                          disabled={updatingAlert === alert.id}
                        >
                          {updatingAlert === alert.id
                            ? "Updating..."
                            : "Mark as read"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* LOGIN HISTORY */}

          <section className="security-section">
            <div className="security-section-heading">
              <div>
                <Clock size={23} />
                <h2>Recent Login Activity</h2>
              </div>

              <span className="security-count">
                Last 50 records
              </span>
            </div>

            {loginHistory.length === 0 ? (
              <div className="security-empty">
                <Globe size={35} />
                <h3>No login records yet</h3>
                <p>
                  Your successful login activity will appear here.
                </p>
              </div>
            ) : (
              <div className="security-list">
                {loginHistory.map((login) => (
                  <div
                    className="security-login"
                    key={login.id}
                  >
                    <div className="security-login-icon">
                      {getDevice(login.user_agent).includes("device")
                        ? <Smartphone size={23} />
                        : <Monitor size={23} />}
                    </div>

                    <div className="security-login-content">
                      <h3>{getDevice(login.user_agent)}</h3>

                      <p>
                        <MapPin size={14} />
                        {[login.city, login.country]
                          .filter(Boolean)
                          .join(", ") || "Location unavailable"}
                      </p>

                      <p>
                        <Globe size={14} />
                        IP: {login.ip_address || "Unavailable"}
                      </p>

                      <div className="security-login-meta">
                        <span>
                          Method: {login.auth_method || "Unknown"}
                        </span>

                        <span>
                          {formatDate(login.login_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <button
        className="security-back-button"
        onClick={() => onNavigate("settings")}
      >
        Back to Settings
      </button>
    </div>
  );
}

export default Security;
