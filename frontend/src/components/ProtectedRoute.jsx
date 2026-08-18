import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="h-9 w-9 rounded-full border-2 border-slate-200 border-t-[#3196EF] animate-spin" />
      </div>
    );
  }
  if (!user && !location.state?.user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}
