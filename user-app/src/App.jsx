
import { useState } from "react";

import Login from "./pages/Login";
import Home from "./pages/Home";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import Premium from "./pages/Premium";
import Security from "./pages/Security";

import "./styles.css";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activePage, setActivePage] = useState("home");

  const handleLogin = () => {
    setIsLoggedIn(true);
    setActivePage("home");
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setActivePage("home");
  };

  const handleNavigate = (page) => {
    setActivePage(page.toLowerCase());
  };

  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  // HOME DASHBOARD
  if (activePage === "home") {
    return (
      <Home
        user={null}
        musicData={{
          recentlyPlayed: [],
          playlists: [],
          artists: [],
          popularSongs: [],
          podcasts: [],
        }}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  // SETTINGS PAGE
  if (activePage === "settings") {
    return (
      <Settings
        user={null}
        onNavigate={handleNavigate}
      />
    );
  }

  // PROFILE PAGE
  if (activePage === "profile") {
    return (
      <Profile
        user={null}
        musicData={{
          recentlyPlayed: [],
          playlists: [],
          artists: [],
        }}
        onNavigate={handleNavigate}
      />
    );
  }

  // PREMIUM PAGE
  if (activePage === "premium") {
    return (
      <Premium
        user={null}
        onNavigate={handleNavigate}
      />
    );
  }

  // SECURITY PAGE
  if (activePage === "security") {
    return (
      <Security
        onNavigate={handleNavigate}
      />
    );
  }

  // TEMPORARY PAGES
  const pageTitles = {
    explore: "Explore",
    about: "About MUSICA",
    "add-song": "Add Song",
    song: "Songs",
    playlist: "Playlists",
    artist: "Artists",
    podcast: "Podcasts",
  };

  return (
    <div className="app-shell">
      <div className="page-content inner-page">
        <button
          className="primary-button"
          onClick={() => setActivePage("home")}
        >
          Back to Home
        </button>

        <h1>{pageTitles[activePage] || "MUSICA"}</h1>

        <p>This section will be connected in the next step.</p>

        {activePage === "add-song" && (
          <p>Song uploading will be available to Premium users.</p>
        )}

        <button
          className="primary-button"
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    </div>
  );
}

export default App;
