
import "./Home.css";
import React, { useEffect, useMemo, useState } from "react";

import {
  Menu,
  X,
  Home as HomeIcon,
  Settings,
  Crown,
  UserRound,
  UploadCloud,
  LogOut,
  Search,
  CircleHelp,
  ChevronRight,
  Play,
  Music2,
  LockKeyhole,
  Gem,
  ArrowRight,
  BadgeCheck,
} from "lucide-react";

// BACKGROUNDS
import bg3 from "../components/bg3.jfif";
import dashboardBg from "../components/background.jfif";
import profilePicture from "../components/profile_picture.jfif";

// STICKERS
import sticker2 from "../components/sticker2.png";
import sticker3 from "../components/sticker3.png";
import sticker4 from "../components/sticker4.png";
import sticker5 from "../components/sticker5.png";
import sticker6 from "../components/sticker6.png";
import sticker7 from "../components/sticker7.png";
import sticker8 from "../components/sticker8.png";
import sticker9 from "../components/sticker9.png";
import sticker10 from "../components/sticker10.png";

// ==========================================
// WELCOME HERO
// ==========================================

function WelcomeHero() {
  const message = "Enjoy your life while listening to MUSICA";

  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let timeout;

    if (!deleting && text.length < message.length) {
      timeout = setTimeout(() => {
        setText(message.slice(0, text.length + 1));
      }, 75);
    } else if (!deleting && text.length === message.length) {
      timeout = setTimeout(() => setDeleting(true), 1800);
    } else if (deleting && text.length > 0) {
      timeout = setTimeout(() => {
        setText(text.slice(0, -1));
      }, 35);
    } else {
      timeout = setTimeout(() => setDeleting(false), 500);
    }

    return () => clearTimeout(timeout);
  }, [text, deleting]);

  return (
    <section
      className="musica-welcome"
      style={{ backgroundImage: `url(${bg3})` }}
    >
      <div className="welcome-overlay" />

      <img
        src={sticker8}
        alt=""
        className="welcome-headphones"
      />

      <div className="welcome-content">
        <h1 className="welcome-title">MUSICA</h1>

        <div className="welcome-tagline">
          <span>{text}</span>
          <span className="typing-cursor">|</span>
        </div>
      </div>
    </section>
  );
}

// ==========================================
// PREMIUM MEMBERSHIP BANNER
// ==========================================

function PremiumBanner({ onNavigate, isPremium }) {
  return (
    <section className="premium-banner">
      <div className="premium-banner-glow" />

      <div className="premium-banner-content">
        <div className="premium-banner-label">
          <Crown size={15} />
          <span>MUSICA MEMBERSHIP</span>
        </div>

        <h2>
          Your music.
          <br />
          <span>Your experience.</span>
        </h2>

        <p>
          Discover a better way to enjoy music with MUSICA.
          Choose the membership that fits you.
        </p>

        <div className="premium-banner-actions">
          <button
            className="premium-explore-button"
            onClick={() => onNavigate("premium")}
          >
            {isPremium ? "View Membership" : "Explore Plans"}
            <ArrowRight size={17} />
          </button>

          <span className="premium-banner-note">
            <Gem size={15} />
            Plans from 100 Zems / month
          </span>
        </div>
      </div>

      <div className="premium-banner-art">
        <div className="premium-orbit orbit-one" />
        <div className="premium-orbit orbit-two" />

        <div className="premium-crown-circle">
          <Crown size={68} strokeWidth={1.3} />
        </div>

        <div className="premium-floating-gem gem-one">
          <Gem size={24} />
        </div>

        <div className="premium-floating-gem gem-two">
          <Gem size={17} />
        </div>

        <div className="premium-verified-pill">
          <BadgeCheck size={15} />
          Artist benefits
        </div>
      </div>
    </section>
  );
}

// ==========================================
// HOME PAGE
// ==========================================

const Home = ({
  user = null,
  musicData = {},
  onLogout,
  onNavigate,
  onPlay,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");

  const isPremium =
    user?.is_premium === true ||
    user?.isPremium === true;

  const {
    recentlyPlayed = [],
    playlists = [],
    artists = [],
    popularSongs = [],
    podcasts = [],
  } = musicData;

  // MUSIC SECTIONS

  const sections = [
    {
      title: "Recently Played",
      items: recentlyPlayed,
      type: "song",
      sticker: sticker2,
      stickerPosition: "sticker-left",
    },
    {
      title: "Recommended Playlists",
      items: playlists,
      type: "playlist",
      sticker: sticker4,
      stickerPosition: "sticker-right",
    },
    {
      title: "Explore Artists",
      items: artists,
      type: "artist",
      sticker: sticker5,
      stickerPosition: "sticker-left-low",
    },
    {
      title: "Popular Songs",
      items: popularSongs,
      type: "song",
      sticker: sticker6,
      stickerPosition: "sticker-right-low",
    },
    {
      title: "Podcasts",
      items: podcasts,
      type: "podcast",
      sticker: sticker10,
      stickerPosition: "sticker-left",
    },
  ];

  // SEARCH

  const filteredSections = useMemo(() => {
    const term = search.trim().toLowerCase();

    return sections.map((section) => ({
      ...section,
      items: term
        ? section.items.filter((item) =>
            `${item.title || item.name || ""} ${
              item.artist || item.description || ""
            }`
              .toLowerCase()
              .includes(term)
          )
        : section.items,
    }));
  }, [
    search,
    recentlyPlayed,
    playlists,
    artists,
    popularSongs,
    podcasts,
  ]);

  // NAVIGATION

  const navigate = (page) => {
    setSidebarOpen(false);
    if (onNavigate) onNavigate(page);
  };

  // PLAY MUSIC

  const handlePlay = (item) => {
    if (onPlay) onPlay(item);
  };

  // RENDER MUSIC SECTIONS

  const renderSection = (section, index) => (
    <section className="music-section" key={section.title}>
      <div
        className={`section-sticker ${section.stickerPosition}`}
        aria-hidden="true"
      >
        <img
          src={section.sticker}
          alt=""
          className={`floating-music-sticker sticker-animation-${index + 1}`}
        />
      </div>

      <div className="section-heading">
        <h2>{section.title}</h2>

        <button
          className="see-all"
          onClick={() => navigate(section.type)}
        >
          See all <ChevronRight size={16} />
        </button>
      </div>

      {section.items.length === 0 ? (
        <div className="empty-section">
          <Music2 size={25} />
          <p>
            No {section.title.toLowerCase()} available yet.
          </p>
        </div>
      ) : (
        <div className="music-horizontal">
          {section.items.map((item, index) => (
            <article
              className={`music-card ${
                section.type === "artist" ? "artist-card" : ""
              }`}
              key={item.id || `${section.title}-${index}`}
            >
              <div className="music-image">
                {item.image_url || item.cover_url ? (
                  <img
                    src={item.image_url || item.cover_url}
                    alt={item.title || item.name}
                  />
                ) : (
                  <div className="image-placeholder">
                    <Music2 size={32} />
                  </div>
                )}

                {section.type === "song" && (
                  <button
                    className="card-play"
                    onClick={() => handlePlay(item)}
                    aria-label={`Play ${item.title || "song"}`}
                  >
                    <Play size={19} fill="currentColor" />
                  </button>
                )}
              </div>

              <h3>{item.title || item.name}</h3>

              <p>
                {item.artist || item.description || ""}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );

  // ==========================================
  // PAGE LAYOUT
  // ==========================================

  return (
    <div className="musica-layout">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`musica-sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="sidebar-brand">
          <h1>
            MUSICA<span>.</span>
          </h1>

          <button
            className="close-sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X />
          </button>
        </div>

        <p className="sidebar-label">MENU</p>

        <nav className="sidebar-nav">
          <button
            className="nav-item active"
            onClick={() => navigate("home")}
          >
            <HomeIcon size={19} />
            Home
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("settings")}
          >
            <Settings size={19} />
            Settings
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("premium")}
          >
            <Crown size={19} />
            Premium
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("profile")}
          >
            <UserRound size={19} />
            Profile
          </button>

          <button
            className={`nav-item ${
              !isPremium ? "locked-item" : ""
            }`}
            onClick={() =>
              isPremium
                ? navigate("add-song")
                : navigate("premium")
            }
          >
            {isPremium ? (
              <UploadCloud size={19} />
            ) : (
              <LockKeyhole size={19} />
            )}

            Add Song

            {!isPremium && (
              <Crown
                size={14}
                className="premium-lock"
              />
            )}
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button
            className="nav-item logout-item"
            onClick={onLogout}
          >
            <LogOut size={19} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN DASHBOARD */}

      <main
        className="musica-main"
        style={{
          backgroundImage: `
            linear-gradient(
              rgba(12, 7, 24, 0.57),
              rgba(12, 7, 24, 0.72)
            ),
            url("${dashboardBg}")
          `,
        }}
      >
        {/* NAVBAR */}

        <header className="musica-navbar">
          <div className="navbar-left">
            <button
              className="menu-button"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu />
            </button>

            <div className="navbar-search">
              <Search size={19} />

              <input
                type="text"
                placeholder="Search songs, artists, playlists..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {search && (
                <button onClick={() => setSearch("")}>
                  <X size={17} />
                </button>
              )}
            </div>
          </div>

          <div className="navbar-right">
            <button
              className="navbar-icon"
              title="About MUSICA"
              onClick={() => navigate("about")}
            >
              <CircleHelp size={21} />
            </button>

            <button
              className="profile-button"
              onClick={() => navigate("profile")}
            >
              <div className="navbar-profile-avatar">
                <img
                  src={user?.avatar_url || profilePicture}
                  alt="Profile"
                />
              </div>

              <span>{user?.name || "Profile"}</span>
            </button>
          </div>
        </header>

        {/* DASHBOARD CONTENT */}

        <div className="dashboard-content">
          <WelcomeHero />

          <PremiumBanner
            onNavigate={navigate}
            isPremium={isPremium}
          />

          {filteredSections.map(renderSection)}
        </div>
      </main>
    </div>
  );
};

export default Home;
