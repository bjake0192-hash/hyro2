import { createBrowserRouter } from "react-router-dom";

import Home from "../pages/Home";
import About from "../pages/About";
import Contact from "../pages/Contact";

import Login from "../pages/Auth/Login";
import Register from "../pages/Auth/Register";

import VendorDashboard from "../pages/Dashboard/Vendor";
import ClientDashboard from "../pages/Dashboard/Client";
import AdminDashboard from "../pages/Dashboard/Admin";
import CorporateDashboard from "../pages/Dashboard/Corporate";

export const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/about", element: <About /> },
  { path: "/contact", element: <Contact /> },

  // Auth
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },

  // Dashboards
  { path: "/dashboard/vendor", element: <VendorDashboard /> },
  { path: "/dashboard/client", element: <ClientDashboard /> },
  { path: "/dashboard/admin", element: <AdminDashboard /> },
  { path: "/dashboard/corporate", element: <CorporateDashboard /> },
]);