import { AuthProvider } from "./contexts/AuthContext";
import { LocaleProvider } from "./contexts/LocaleContext";
import { VatProvider } from "./contexts/VatContext";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";

export default function App() {
  return (
    <LocaleProvider>
      <VatProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </VatProvider>
    </LocaleProvider>
  );
}