import { createPortal } from "react-dom";

export const OWNER_PHONE = "(+358) 8 5542 3890 (Oulu)   (+358) 2 2641 7520 (Tampare)"; 

const overlay = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,.75)",
  display: "flex", alignItems: "center", justifyContent: "center",
  zIndex: 2147483647,
};
const box = {
  background: "#1c1c1c", color: "#fff", border: "1px solid #e8bd70",
  borderRadius: 12, padding: 28, maxWidth: 820, width: "90%", textAlign: "center",
};
const btn = {
  padding: "12px 28px", borderRadius: 999, border: "none",
  cursor: "pointer", fontWeight: 700, margin: 6,
};

export default function OwnerPopup({ open, count, limit = 6, onYes, onCancel }) {
  if (!open) return null;
  return createPortal(
    <div style={overlay} onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div style={box} role="dialog" aria-modal="true">
        <h2 style={{ color: "#e8bd70", marginTop: 0 }}>More than {limit} tickets</h2>
        <p>
          You selected {count} seats.Reservations are limited to {limit} tickets, so
          these tickets need immediate payment. To reserve more than {limit} tickets,
          please call the owner:
        </p>
        <p>
          <a style={{ color: "#e8bd70", fontSize: 20 }} href={`tel:${OWNER_PHONE.replace(/\s/g, "")}`}>
            {OWNER_PHONE}
          </a>
        </p>
        <p><strong>Do you wish to continue?</strong></p>
        <button style={{ ...btn, background: "#e8bd70", color: "#000" }} onClick={onYes}>Yes</button>
        <button style={{ ...btn, background: "transparent", color: "#fff", border: "1px solid #888" }} onClick={onCancel}>Cancel</button>
      </div>
    </div>,
    document.body
  );
}