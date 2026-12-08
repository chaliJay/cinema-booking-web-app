import { useEffect } from "react";
import { minAge } from "../ageRating.js";
import "../css/ageWarning.css";

export default function AgeWarningModal({ movie, onContinue, onCancel }) {
  const age = minAge(movie?.age_rating);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="aw-overlay" role="alertdialog" aria-modal="true">
      <div className="aw-modal">
        <div className="aw-badge">{age}+</div>
        <h2>This is a {age}+ movie</h2>
        <p className="aw-title">{movie?.title}</p>
        <p>Do you wish to continue?</p>
        <p className="aw-small">
          Children under 12 are not admitted. You may be asked to show proof of age at the cinema.
        </p>
        <div className="aw-actions">
          <button className="aw-secondary" onClick={onCancel}>
            No, go back
          </button>
          <button onClick={onContinue}>Yes, continue</button>
        </div>
      </div>
    </div>
  );
}