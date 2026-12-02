
import React, { useState } from "react";
import {
  Crown,
  Gem,
  Music2,
  BadgeCheck,
  Check,
  X,
  ArrowLeft,
  Sparkles,
  UploadCloud,
  ShieldCheck,
} from "lucide-react";

import "./Premium.css";

const plans = [
  {
    id: "free",
    name: "Free",
    price: 0,
    description: "A simple way to enjoy your music.",
    features: [
      { text: "Listen to music", included: true },
      { text: "Standard music experience", included: true },
      { text: "Advertisements included", included: true },
      { text: "Ad-free listening", included: false },
      { text: "Artist song uploads", included: false },
      { text: "Artist verification request", included: false },
    ],
  },
  {
    id: "standard",
    name: "Standard",
    price: 100,
    description: "Enjoy music without interruptions.",
    features: [
      { text: "Listen to music", included: true },
      { text: "Ad-free listening", included: true },
      { text: "Standard account", included: true },
      { text: "Artist song uploads", included: false },
      { text: "Artist verification request", included: false },
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 1000,
    description: "The complete MUSICA experience.",
    features: [
      { text: "Everything in Standard", included: true },
      { text: "Ad-free listening", included: true },
      { text: "Artist account features", included: true },
      { text: "Upload and publish songs", included: true },
      { text: "Request artist verification", included: true },
      { text: "Verified badge after approval", included: true },
    ],
  },
];

function Premium({ user = null, onNavigate }) {
  const [selectedPlan, setSelectedPlan] = useState(
    user?.plan || "free"
  );

  const [message, setMessage] = useState("");

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan.id);

    setMessage(
      plan.id === "free"
        ? "Free plan selected for this demo."
        : `${plan.name} plan selected for this demo. No payment has been made.`
    );
  };

  return (
    <div className="premium-page">
      <header className="premium-page-header">
        <button
          className="premium-back-button"
          onClick={() => onNavigate?.("home")}
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>

        <div className="premium-page-brand">
          MUSICA<span>.</span>
        </div>
      </header>

      <main className="premium-page-content">
        {/* INTRO */}

        <section className="premium-intro">
          <div className="premium-intro-icon">
            <Crown size={29} />
          </div>

          <div className="premium-eyebrow">
            <Sparkles size={14} />
            THE MUSICA EXPERIENCE
          </div>

          <h1>
            Find your perfect
            <span> membership.</span>
          </h1>

          <p>
            Whether you love listening or creating music,
            there is a place for you at MUSICA.
          </p>
        </section>

        {/* ZEMS INFORMATION */}

        <div className="zems-info">
          <Gem size={20} />

          <div>
            <strong>Introducing Zems</strong>
            <p>
              Choose your plan using Zems. For this demo,
              1 Zem = ₹0. Real payments will be added later.
            </p>
          </div>
        </div>

        {/* PLANS */}

        <section className="premium-plans">
          {plans.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            const isPremiumPlan = plan.id === "premium";

            return (
              <article
                key={plan.id}
                className={`premium-plan-card ${
                  isPremiumPlan ? "featured-plan" : ""
                } ${isSelected ? "selected-plan" : ""}`}
              >
                {isPremiumPlan && (
                  <div className="plan-popular-label">
                    <Crown size={13} />
                    FOR MUSIC CREATORS
                  </div>
                )}

                {isSelected && (
                  <div className="plan-current-label">
                    <Check size={13} />
                    SELECTED
                  </div>
                )}

                <div className="plan-icon">
                  {plan.id === "free" && <Music2 size={24} />}
                  {plan.id === "standard" && <Gem size={24} />}
                  {plan.id === "premium" && <Crown size={24} />}
                </div>

                <h2>{plan.name}</h2>

                <p className="plan-description">
                  {plan.description}
                </p>

                <div className="plan-price">
                  <strong>{plan.price.toLocaleString("en-IN")}</strong>
                  <div>
                    <span>Zems</span>
                    <small>/ month</small>
                  </div>
                </div>

                <div className="plan-features">
                  {plan.features.map((feature, index) => (
                    <div
                      className={`plan-feature ${
                        !feature.included ? "feature-disabled" : ""
                      }`}
                      key={index}
                    >
                      {feature.included ? (
                        <Check size={16} />
                      ) : (
                        <X size={16} />
                      )}

                      <span>{feature.text}</span>
                    </div>
                  ))}
                </div>

                <button
                  className={`plan-select-button ${
                    isPremiumPlan ? "premium-select-button" : ""
                  }`}
                  onClick={() => handleSelectPlan(plan)}
                >
                  {isSelected ? "Selected" : `Choose ${plan.name}`}
                </button>
              </article>
            );
          })}
        </section>

        {/* ARTIST INFORMATION */}

        <section className="artist-benefits">
          <div className="artist-benefits-icon">
            <UploadCloud size={28} />
          </div>

          <div className="artist-benefits-content">
            <span>FOR ARTISTS</span>
            <h2>Your music deserves a platform.</h2>

            <p>
              With MUSICA Premium, eligible creators can
              upload and publish songs through their artist
              account and request artist verification.
            </p>

            <div className="artist-benefit-points">
              <div>
                <Check size={16} />
                Song uploads
              </div>

              <div>
                <Check size={16} />
                Artist profile
              </div>

              <div>
                <ShieldCheck size={16} />
                Verification review
              </div>
            </div>
          </div>

          <div className="artist-benefits-badge">
            <BadgeCheck size={46} />
          </div>
        </section>

        {/* SELECTION MESSAGE */}

        {message && (
          <div className="plan-selection-message">
            <Check size={18} />
            {message}
          </div>
        )}

        <p className="premium-disclaimer">
          This is a demonstration membership system.
          Selecting a plan does not process payments or
          automatically change your account permissions.
        </p>
      </main>
    </div>
  );
}

export default Premium;
