// src/layouts/DashboardLayout.tsx
import React, { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ChatBox from "../components/ChatBox";
import AIChatbot from "../components/AIChatbot";
import MobileBottomNav from "../components/MobileBottomNav";
import ScrollToTop from "../components/ScrollToTop";

export default function DashboardLayout() {
  const navigate = useNavigate();

  // Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatData, setChatData] = useState({
    bookingId: "",
    otherUserId: "",
    otherUserName: "",
    bookingStatus: "",
    listingTitle: "",
  });

  // Open chat box
  const handleOpenChat = (
    bookingId: string,
    otherUserId: string,
    otherUserName: string,
    bookingStatus: string,
    listingTitle?: string
  ) => {
    setChatData({
      bookingId,
      otherUserId,
      otherUserName,
      bookingStatus,
      listingTitle: listingTitle || "",
    });
    setChatOpen(true);
  };

  // Navigate to other pages
  const handleNavigate = (page: string, data?: string) => {
    if (data) navigate(`/${page}/${data}`);
    else navigate(`/${page}`);
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <ScrollToTop />
      <Navbar onOpenChat={handleOpenChat} />

      <div className="flex-grow">
        {/* ✅ Pass context to all child routes */}
        <Outlet context={{ onNavigate: handleNavigate, onOpenChat: handleOpenChat }} />
      </div>

      <Footer />

      {chatOpen && (
        <ChatBox
          bookingId={chatData.bookingId}
          otherUserId={chatData.otherUserId}
          otherUserName={chatData.otherUserName}
          bookingStatus={chatData.bookingStatus}
          listingTitle={chatData.listingTitle}
          onClose={() => setChatOpen(false)}
        />
      )}

      <AIChatbot />
      <MobileBottomNav />
    </div>
  );
}