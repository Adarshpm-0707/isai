import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAdminAuth from '../../hooks/useAdminAuth';

export default function AdminRoute({ children }) {
  const { adminUser, adminRole, adminLoading } = useAdminAuth();
  const location = useLocation();

  const isAdmin = Boolean(
    adminUser && (adminRole === 'admin' || adminRole === 'superadmin')
  );

  if (adminLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] bg-[#120B09] text-[#FDF8F4] space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#D4AF37]"></div>
        <p className="text-xs uppercase tracking-widest text-[#DFC18A] font-medium">
          Verifying Admin Access...
        </p>
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}
