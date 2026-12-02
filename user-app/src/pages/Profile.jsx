
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Edit3,
  Music2,
  Heart,
  ListMusic,
  UserRound,
  Mail,
  Check,
  X,
} from "lucide-react";

import "./Profile.css";
import profilePicture from "../components/profile_picture.jfif";

const API_BASE = "http://localhost:8000/api/auth";

function Profile({ user, musicData = {}, onNavigate }) {
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [profile, setProfile] = useState({
    name: user?.name || "",
    email: user?.email || "",
    bio: "",
  });

  const [originalProfile, setOriginalProfile] = useState({
    name: "",
    email: "",
    bio: "",
  });

  const playlists = musicData.playlists || [];
  const recentlyPlayed = musicData.recentlyPlayed || [];
  const artists = musicData.artists || [];

  // Load the saved profile from the backend.
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await fetch(`${API_BASE}/profile`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Please log in again."
              : "Could not load your profile."
          );
        }

        const data = await response.json();

        const savedProfile = {
          name: data.name || "",
          email: data.email || "",
          bio: data.bio || "",
        };

        setProfile(savedProfile);
        setOriginalProfile(savedProfile);
      } catch (error) {
        setMessage(error.message);
        setMessageType("error");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const updateProfile = (key, value) => {
    setProfile((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    if (!profile.name.trim()) {
      setMessage("Your name cannot be empty.");
      setMessageType("error");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE}/profile`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          display_name: profile.name.trim(),
          bio: profile.bio,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not save your profile.");
      }

      const savedProfile = {
        ...profile,
        name: profile.name.trim(),
        bio: profile.bio.trim(),
      };

      setProfile(savedProfile);
      setOriginalProfile(savedProfile);
      setEditing(false);

      setMessage("Your profile has been saved successfully!");
      setMessageType("success");
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setProfile(originalProfile);
    setEditing(false);
    setMessage("");
  };

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-container">
          <p>Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <button
          className="profile-back-button"
          onClick={() => onNavigate?.("home")}
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>

        <div>
          <span className="profile-eyebrow">YOUR MUSICA SPACE</span>
          <h1>My Profile</h1>
          <p>Your music identity, all in one place.</p>
        </div>
      </header>

      <main className="profile-container">
        <section className="profile-cover">
          <div className="profile-main-info">
            <div className="profile-avatar-wrapper">
              <img
                src={user?.avatar_url || profilePicture}
                alt="Profile"
                className="profile-avatar"
              />

              <button
                className="profile-camera-button"
                title="Profile picture"
                onClick={() =>
                  window.alert("Profile picture upload will be added next.")
                }
              >
                <Camera size={16} />
              </button>
            </div>

            <div className="profile-user-text">
              {editing ? (
                <input
                  className="profile-edit-name"
                  value={profile.name}
                  onChange={(e) =>
                    updateProfile("name", e.target.value)
                  }
                  placeholder="Your name"
                  maxLength={100}
                />
              ) : (
                <h2>{profile.name || "MUSICA Listener"}</h2>
              )}

              <p>{profile.email || "Welcome to your MUSICA profile"}</p>

              <span className="profile-member-tag">
                <Music2 size={14} />
                MUSICA Member
              </span>
            </div>
          </div>

          {!editing ? (
            <button
              className="profile-edit-button"
              onClick={() => {
                setMessage("");
                setEditing(true);
              }}
            >
              <Edit3 size={16} />
              Edit Profile
            </button>
          ) : (
            <div className="profile-edit-actions">
              <button
                className="profile-cancel-button"
                onClick={handleCancel}
                disabled={saving}
              >
                <X size={16} />
                Cancel
              </button>

              <button
                className="profile-save-button"
                onClick={handleSave}
                disabled={saving}
              >
                <Check size={16} />
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          )}
        </section>

        {message && (
          <div className={`profile-save-message ${messageType}`}>
            {message}
          </div>
        )}

        <section className="profile-details-grid">
          <div className="profile-card profile-about-card">
            <div className="profile-card-heading">
              <UserRound size={19} />
              <h3>About Me</h3>
            </div>

            {editing ? (
              <textarea
                value={profile.bio}
                onChange={(e) =>
                  updateProfile("bio", e.target.value)
                }
                placeholder="Write something about yourself..."
                rows={4}
                maxLength={500}
              />
            ) : (
              <p className="profile-bio">
                {profile.bio ||
                  "Your personal music space. Add a little description about yourself!"}
              </p>
            )}
          </div>

          <div className="profile-card">
            <div className="profile-card-heading">
              <Mail size={19} />
              <h3>Account Information</h3>
            </div>

            <div className="profile-detail-row">
              <span>Email Address</span>
              <strong>{profile.email || "Not added yet"}</strong>
            </div>

            <div className="profile-detail-row">
              <span>Account Type</span>
              <strong>Standard Member</strong>
            </div>

            <div className="profile-detail-row">
              <span>Platform</span>
              <strong>MUSICA Web</strong>
            </div>
          </div>
        </section>

        <section className="profile-music-section">
          <div className="profile-section-heading">
            <div>
              <span className="profile-eyebrow">YOUR COLLECTION</span>
              <h2>Your Music Overview</h2>
            </div>
          </div>

          <div className="profile-stat-grid">
            <div className="profile-stat-card">
              <div className="profile-stat-icon purple">
                <ListMusic size={22} />
              </div>
              <div>
                <strong>{playlists.length}</strong>
                <span>Playlists</span>
              </div>
            </div>

            <div className="profile-stat-card">
              <div className="profile-stat-icon pink">
                <Music2 size={22} />
              </div>
              <div>
                <strong>{recentlyPlayed.length}</strong>
                <span>Recently Played</span>
              </div>
            </div>

            <div className="profile-stat-card">
              <div className="profile-stat-icon blue">
                <Heart size={22} />
              </div>
              <div>
                <strong>0</strong>
                <span>Favourite Songs</span>
              </div>
            </div>

            <div className="profile-stat-card">
              <div className="profile-stat-icon green">
                <UserRound size={22} />
              </div>
              <div>
                <strong>{artists.length}</strong>
                <span>Artists</span>
              </div>
            </div>
          </div>
        </section>

        <section className="profile-card profile-playlists">
          <div className="profile-section-heading">
            <div>
              <span className="profile-eyebrow">
                YOUR PERSONAL COLLECTION
              </span>
              <h2>My Playlists</h2>
            </div>

            <button onClick={() => onNavigate?.("playlist")}>
              Explore Playlists
            </button>
          </div>

          {playlists.length > 0 ? (
            <div className="profile-playlist-grid">
              {playlists.map((playlist, index) => (
                <div
                  className="profile-playlist-item"
                  key={playlist.id || index}
                >
                  <div className="profile-playlist-icon">
                    <Music2 size={25} />
                  </div>
                  <h3>
                    {playlist.title ||
                      playlist.name ||
                      "Untitled Playlist"}
                  </h3>
                </div>
              ))}
            </div>
          ) : (
            <div className="profile-empty-state">
              <div className="profile-empty-icon">
                <ListMusic size={30} />
              </div>
              <h3>Your playlists will appear here</h3>
              <p>
                Once playlists are available, you'll find your collection here.
              </p>
            </div>
          )}
        </section>

        <section className="profile-card profile-recent">
          <div className="profile-section-heading">
            <div>
              <span className="profile-eyebrow">
                YOUR LISTENING SPACE
              </span>
              <h2>Recently Played</h2>
            </div>
          </div>

          {recentlyPlayed.length > 0 ? (
            <div className="profile-recent-list">
              {recentlyPlayed.map((song, index) => (
                <div
                  className="profile-recent-item"
                  key={song.id || index}
                >
                  <Music2 size={19} />
                  <div>
                    <strong>
                      {song.title || song.name || "Untitled Song"}
                    </strong>
                    <span>{song.artist || "Unknown Artist"}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="profile-empty-state">
              <div className="profile-empty-icon">
                <Music2 size={30} />
              </div>
              <h3>No listening history yet</h3>
              <p>Your recently played music will appear here.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Profile;
