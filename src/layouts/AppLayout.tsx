// src/layouts/AppLayout.tsx
import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AIChatbot from "../components/AIChatbot";
import ChatBox from "../components/ChatBox";
import ScrollToTop from "../components/ScrollToTop";
import MobileBottomNav from "../components/MobileBottomNav";

export default function AppLayout() {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatData, setChatData] = useState({
    bookingId: "",
    otherUserId: "",
    otherUserName: "",
    bookingStatus: "",
    listingTitle: "",
  });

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

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <ScrollToTop />
      <Navbar onOpenChat={handleOpenChat} />

      <div className="flex-grow">
        {/* 👇 REQUIRED FOR ROUTER TO WORK */}
        <Outlet />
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