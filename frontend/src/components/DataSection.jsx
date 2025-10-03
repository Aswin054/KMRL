import React from "react";
import JobcardsTable from "./tables/JobcardsTable";
import CertificatesTable from "./tables/CertificatesTable";
import CleaningTable from "./tables/CleaningTable";
import BrandingTable from "./tables/BrandingTable";
import StablingTable from "./tables/StablingTable";
import OverridesTable from "./tables/OverridesTable";
import MileageTable from "./tables/MileageTable";
import HarmonizedDataTable from "./tables/HarmonizedDataTable"; // NEW IMPORT

export default function DataSection({ activeSection, canonical }) {
  switch (activeSection) {
    case "jobcards":
      return <JobcardsTable canonical={canonical} />;
    case "certificates":
      return <CertificatesTable canonical={canonical} />;
    case "cleaning":
      return <CleaningTable canonical={canonical} />;
    case "branding":
      return <BrandingTable canonical={canonical} />;
    case "stabling":
      return <StablingTable canonical={canonical} />;
    case "overrides":
      return <OverridesTable canonical={canonical} />;
    case "mileage":
      return <MileageTable canonical={canonical} />;
    case "harmonized": // NEW CASE
      return <HarmonizedDataTable canonical={canonical} />;
    default:
      return <p>Select a section above to view data</p>;
  }
}
