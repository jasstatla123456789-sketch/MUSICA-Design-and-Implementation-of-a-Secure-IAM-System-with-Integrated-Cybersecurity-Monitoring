
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  UserRound,
  Palette,
  Headphones,
  Bell,
  Shield,
  ShieldCheck,
  Info,
  Moon,
  Volume2,
  Check,
  Save,
} from "lucide-react";
import "./Settings.css";

const API_BASE = "http://localhost:8000/api/auth";

const ACCENT_COLORS = {
  purple: "#8B5CF6",
  pink: "#EC4899",
  blue: "#3B82F6",
  green: "#22C55E",
};

function getAccentName(hex) {
  const entry = Object.entries(ACCENT_COLORS).find(
    ([, value]) => value.toLowerCase() === hex?.toLowerCase()
  );

  return entry ? entry[0] : "purple";
}

function Settings({ user, onNavigate }) {
  const [activeTab, setActiveTab] = useState("account");

  const [settings, setSettings] = useState({
    displayName: user?.name || "",
    email: user?.email || "",
    theme: "dark",
    accent: "purple",
    autoplay: true,
    audioQuality: "high",
    notifications: true,
    newReleases: true,
    recommendations: true,
    privateProfile: false,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("");

  // --------------------------------------------------
  // LOAD USER AND SAVED SETTINGS
  // --------------------------------------------------

  useEffect(() => {
    let isMounted = true;

    async function loadSettings() {
      try {
        setLoading(true);

        const [userResponse, settingsResponse] = await Promise.all([
          fetch(`${API_BASE}/me`, {
            method: "GET",
            credentials: "include",
          }),
          fetch(`${API_BASE}/settings`, {
            method: "GET",
            credentials: "include",
          }),
        ]);

        if (userResponse.status === 401 || settingsResponse.status === 401) {
          throw new Error("Your session has expired. Please log in again.");
        }

        if (!userResponse.ok || !settingsResponse.ok) {
          throw new Error("Could not load your settings.");
        }

        const userData = await userResponse.json();
        const settingsData = await settingsResponse.json();

        if (!userData.authenticated || !settingsData.success) {
          throw new Error("Could not load your account information.");
        }

        const saved = settingsData.settings;
        const currentUser = userData.user;

        if (!isMounted) return;

        setSettings({
          displayName: currentUser.name || "",
          email: currentUser.email || "",
          theme: saved.theme || "dark",
          accent: getAccentName(saved.accent_color),
          autoplay: Boolean(saved.autoplay),
          audioQuality: saved.audio_quality || "high",
          notifications: Boolean(saved.notifications),
          newReleases: Boolean(saved.new_releases),
          recommendations: Boolean(saved.recommendations),
          privateProfile: Boolean(saved.private_profile),
        });

      } catch (error) {
        if (isMounted) {
          setStatusType("error");
          setStatusMessage(error.message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadSettings();

    return () => {
      isMounted = false;
    };
  }, []);

  // --------------------------------------------------
  // UPDATE LOCAL SETTINGS
  // --------------------------------------------------

  const updateSetting = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setStatusMessage("");
  };

  // --------------------------------------------------
  // SAVE PROFILE AND SETTINGS
  // --------------------------------------------------

  const handleSave = async () => {
    const displayName = settings.displayName.trim();

    if (!displayName) {
      setStatusType("error");
      setStatusMessage("Display name cannot be empty.");
      return;
    }

    try {
      setSaving(true);
      setStatusMessage("");

      // Save display name
      const profileResponse = await fetch(`${API_BASE}/profile`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          display_name: displayName,
        }),
      });

      const profileData = await profileResponse.json();

      if (!profileResponse.ok || !profileData.success) {
        throw new Error(
          profileData.detail || "Could not save your display name."
        );
      }

      // Save remaining preferences
      const settingsResponse = await fetch(`${API_BASE}/settings`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          theme: settings.theme,
          accent_color: ACCENT_COLORS[settings.accent],
          autoplay: settings.autoplay,
          audio_quality: settings.audioQuality,
          notifications: settings.notifications,
          new_releases: settings.newReleases,
          recommendations: settings.recommendations,
          private_profile: settings.privateProfile,
        }),
      });

      const settingsData = await settingsResponse.json();

      if (!settingsResponse.ok || !settingsData.success) {
        throw new Error(
          settingsData.detail || "Could not save your preferences."
        );
      }

      setSettings((previous) => ({
        ...previous,
        displayName,
      }));

      setStatusType("success");
      setStatusMessage("Your profile and settings have been saved!");

    } catch (error) {
      setStatusType("error");
      setStatusMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // TOGGLE COMPONENT
  // --------------------------------------------------

  const Toggle = ({ value, onChange }) => (
    <button
      type="button"
      className={`settings-toggle ${value ? "enabled" : ""}`}
      onClick={() => onChange(!value)}
      aria-pressed={value}
    >
      <span />
    </button>
  );

  // --------------------------------------------------
  // SETTINGS TABS
  // --------------------------------------------------

  const tabs = [
    { id: "account", label: "Account", icon: UserRound },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "playback", label: "Playback", icon: Headphones },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy", icon: Shield },
    { id: "security", label: "Security & Login Activity", icon: ShieldCheck },
    { id: "about", label: "About MUSICA", icon: Info },
  ];

  // --------------------------------------------------
  // TAB CONTENT
  // --------------------------------------------------

  const renderContent = () => {
    switch (activeTab) {
      case "account":
        return (
          <>
            <h2>Account Settings</h2>
            <p className="settings-description">
              Manage your personal account information.
            </p>

            <div className="settings-field">
              <label>Display Name</label>
              <input
                value={settings.displayName}
                onChange={(e) =>
                  updateSetting("displayName", e.target.value)
                }
                placeholder="Enter your name"
                maxLength={100}
              />
            </div>

            <div className="settings-field">
              <label>Email Address</label>
              <input
                type="email"
                value={settings.email}
                readOnly
              />
              <p className="settings-note">
                Email changes require a separate verification process.
              </p>
            </div>
          </>
        );

      case "appearance":
        return (
          <>
            <h2>Appearance</h2>
            <p className="settings-description">
              Customize the look and feel of MUSICA.
            </p>

            <div className="settings-option">
              <div className="settings-option-info">
                <Moon size={20} />
                <div>
                  <h3>Theme</h3>
                  <p>Choose your preferred appearance.</p>
                </div>
              </div>

              <select
                value={settings.theme}
                onChange={(e) => updateSetting("theme", e.target.value)}
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>

            <div className="settings-field">
              <label>Accent Colour</label>

              <div className="accent-options">
                {["purple", "pink", "blue", "green"].map((colour) => (
                  <button
                    type="button"
                    key={colour}
                    className={`accent-circle ${colour} ${
                      settings.accent === colour ? "selected" : ""
                    }`}
                    onClick={() => updateSetting("accent", colour)}
                    aria-label={`${colour} accent`}
                    aria-pressed={settings.accent === colour}
                  >
                    {settings.accent === colour && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
          </>
        );

      case "playback":
        return (
          <>
            <h2>Playback</h2>
            <p className="settings-description">
              Adjust your listening experience.
            </p>

            <div className="settings-option">
              <div className="settings-option-info">
                <Volume2 size={20} />
                <div>
                  <h3>Autoplay</h3>
                  <p>Automatically continue playing music.</p>
                </div>
              </div>

              <Toggle
                value={settings.autoplay}
                onChange={(value) => updateSetting("autoplay", value)}
              />
            </div>

            <div className="settings-field">
              <label>Audio Quality</label>

              <select
                value={settings.audioQuality}
                onChange={(e) =>
                  updateSetting("audioQuality", e.target.value)
                }
              >
                <option value="low">Low</option>
                <option value="medium">Normal</option>
                <option value="high">High</option>
              </select>
            </div>
          </>
        );

      case "notifications":
        return (
          <>
            <h2>Notifications</h2>
            <p className="settings-description">
              Choose which updates you want to receive.
            </p>

            {[
              ["notifications", "Push Notifications", "Receive app updates."],
              ["newReleases", "New Releases", "Get updates about new music."],
              ["recommendations", "Recommendations", "Receive music suggestions."],
            ].map(([key, title, description]) => (
              <div className="settings-option" key={key}>
                <div className="settings-option-info">
                  <Bell size={20} />
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </div>

                <Toggle
                  value={settings[key]}
                  onChange={(value) => updateSetting(key, value)}
                />
              </div>
            ))}
          </>
        );

      case "privacy":
        return (
          <>
            <h2>Privacy</h2>
            <p className="settings-description">
              Manage your profile privacy preferences.
            </p>

            <div className="settings-option">
              <div className="settings-option-info">
                <Shield size={20} />
                <div>
                  <h3>Private Profile</h3>
                  <p>Keep your profile visible only to you.</p>
                </div>
              </div>

              <Toggle
                value={settings.privateProfile}
                onChange={(value) =>
                  updateSetting("privateProfile", value)
                }
              />
            </div>
          </>
        );

      case "security":
        return (
          <>
            <h2>Security & Login Activity</h2>
            <p className="settings-description">
              Review your login activity and monitor suspicious account access.
            </p>

            <div className="settings-option">
              <div className="settings-option-info">
                <ShieldCheck size={22} />
                <div>
                  <h3>Account Security Dashboard</h3>
                  <p>
                    View login locations, devices, security alerts
                    and recent account activity.
                  </p>
                </div>
              </div>

              <button
                className="security-open-button"
                onClick={() => onNavigate?.("security")}
              >
                Open
              </button>
            </div>
          </>
        );

      case "about":
        return (
          <>
            <h2>About MUSICA</h2>
            <p className="settings-description">
              Your music. Your world.
            </p>

            <div className="about-logo">
              <Headphones size={42} />
              <h3>MUSICA</h3>
              <span>Music streaming experience</span>
            </div>

            <div className="about-row">
              <span>Application</span>
              <strong>MUSICA</strong>
            </div>

            <div className="about-row">
              <span>Version</span>
              <strong>1.0.0</strong>
            </div>

            <div className="about-row">
              <span>Platform</span>
              <strong>Web Application</strong>
            </div>
          </>
        );

      default:
        return null;
    }
  };

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <div className="settings-page">
      <header className="settings-header">
        <button
          className="settings-back"
          onClick={() => onNavigate?.("home")}
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>

        <div>
          <span className="settings-eyebrow">
            PERSONALIZE YOUR EXPERIENCE
          </span>
          <h1>Settings</h1>
          <p>Make MUSICA feel more like yours.</p>
        </div>
      </header>

      <div className="settings-layout">
        <aside className="settings-sidebar">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                className={`settings-tab ${
                  activeTab === tab.id ? "active" : ""
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={19} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <main className="settings-panel">
          {loading ? (
            <p className="settings-description">
              Loading your saved settings...
            </p>
          ) : (
            renderContent()
          )}

          {statusMessage && (
            <p
              className={`settings-save-message ${statusType}`}
              role="status"
            >
              {statusMessage}
            </p>
          )}

          <div className="settings-footer">
            <span>
              Your changes are saved to your MUSICA account.
            </span>

            <button
              onClick={handleSave}
              disabled={loading || saving}
            >
              <Save size={17} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Settings;
