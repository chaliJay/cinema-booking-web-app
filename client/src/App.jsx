
import { Routes, Route } from "react-router-dom";

import Home from "./pages/Home.jsx";
import Movies from "./pages/Movies.jsx";
import SeatReservation from "./pages/SeatReservation.jsx";
import Success from "./pages/Success.jsx";
import Cancel from "./pages/Cancel.jsx";
import Account from "./pages/Account.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import ShowSelect from "./pages/ShowSelect.jsx";
import Cashier from "./pages/Cashier.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";
import AdminRoute from "./pages/AdminRoute.jsx";
import TicketSelect from "./pages/TicketsSelect.jsx";
import OrderSummary from "./pages/OrderSummary.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact";


export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/home" element={<Home />} />
      <Route path="/movies" element={<Movies />} />
      <Route path="/seats" element={<SeatReservation />} />
      <Route path="/success" element={<Success />} />
      <Route path="/cancel" element={<Cancel />} />
      <Route path="/account" element={<Account />} />

      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/showtimes" element={<ShowSelect />} />
    
      <Route path="/cashier" element={<Cashier />} />
      <Route path="/adminpanel" element={<AdminPanel />} />
      <Route path="/adminpanel"element={<AdminRoute />}/>
      <Route path="/tickets" element={<TicketSelect />} />
      <Route path="/summary" element={<OrderSummary />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
    </Routes>
  );
}
