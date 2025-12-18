import { useEffect } from "react";

export default function Account() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");

    if (sessionId) {
      console.log("Subscription completed!");
    }
  }, []);

  return <div>Your Account</div>;
}