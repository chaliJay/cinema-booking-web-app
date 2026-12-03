import { useTranslation } from "react-i18next";
import "../css/languageSwitcher.css";


export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";

  const toggle = () => i18n.changeLanguage(isEnglish ? "fi" : "en");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isEnglish}
      aria-label={isEnglish ? "Switch to Finnish" : "Vaihda englanniksi"}
      className={`lang-switch ${isEnglish ? "is-en" : "is-fi"}`}
      onClick={toggle}
    >
      <span className="lang-switch__label">FI</span>
      <span className="lang-switch__label">EN</span>
      <span className="lang-switch__knob" />
    </button>
  );
}