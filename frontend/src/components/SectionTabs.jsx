import React from "react";

export default function SectionTabs({ activeSection, setActiveSection }) {
  const sections = [
    { key: "jobcards", label: "JOBCARDS", icon: "🔧" },
    { key: "certificates", label: "CERTIFICATES", icon: "📋" },
    { key: "cleaning", label: "CLEANING", icon: "🧽" },
    { key: "branding", label: "BRANDING", icon: "🎨" },
    { key: "stabling", label: "STABLING", icon: "🚉" },
    { key: "overrides", label: "OVERRIDES", icon: "⚙️" },
    { key: "mileage", label: "MILEAGE", icon: "📊" },
    { key: "harmonized", label: "HARMONIZED", icon: "🔄" },
    { key: "simulator", label: "WHAT-IF SIM", icon: "🔮" } // NEW SIMULATOR TAB
  ];

  return (
    <div className="section-tabs">
      {sections.map((section) => (
        <button
          key={section.key}
          className={activeSection === section.key ? "section-tab active" : "section-tab"}
          onClick={() => setActiveSection(section.key)}
        >
          {section.icon} {section.label}
        </button>
      ))}
    </div>
  );
}
