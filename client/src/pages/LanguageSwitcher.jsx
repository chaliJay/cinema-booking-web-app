
import { useTranslation } from "react-i18next";
import "../css/languageSwitcher.css";

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const currentLanguage = (i18n.resolvedLanguage || i18n.language || "en")
    .split("-")[0];

  const isEnglish = currentLanguage === "en";

  async function toggleLanguage() {
    const nextLanguage = isEnglish ? "fi" : "en";
    await i18n.changeLanguage(nextLanguage);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isEnglish}
      aria-label={isEnglish ? "Switch to Finnish" : "Switch to English"}
      className={`lang-switch ${isEnglish ? "is-en" : "is-fi"}`}
      onClick={toggleLanguage}
    >
      <span className="lang-switch__label">FI</span>
      <span className="lang-switch__label">EN</span>
      <span className="lang-switch__knob" />
    </button>
  );
}
