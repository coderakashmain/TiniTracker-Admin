'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import CreateHospitalModal from './CreateHospitalModal';

export default function AdminLayout({ children, title, subtitle, onRefreshData, isRefreshing }) {
  const router = useRouter();
  const { isAuthenticated, loading, connectionError, retrySession } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated && !connectionError) {
      router.replace('/login');
    }
  }, [loading, isAuthenticated, connectionError, router]);

  if (loading) {
    return (
      <div style={{
        height: '100vh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-muted)',
        gap: '1rem',
      }}>
        <div style={{
          width: 48,
          height: 48,
          borderRadius: '14px',
          background: 'linear-gradient(135deg, #6366f1, #06b6d4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.5rem',
          boxShadow: '0 0 25px rgba(99, 102, 241, 0.5)',
          animation: 'pulseGlow 1.5s infinite ease-in-out',
        }}>
          🛡️
        </div>
        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)' }}>
          Authenticating Provider Session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated && connectionError) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        padding: '1rem',
        textAlign: 'center',
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-main)',
      }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>Could not reach the server</div>
        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          You are still signed in. Please wait a moment and try again.
        </div>
        <button onClick={retrySession} className="btn-primary">Try Again</button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-primary)', display: 'flex' }}>
      {/* Fixed Left Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div style={{
        marginLeft: 'var(--sidebar-width)',
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
      }}>
        {/* Sticky Topbar */}
        <Topbar
          title={title}
          subtitle={subtitle}
          onRefresh={onRefreshData}
          isRefreshing={isRefreshing}
          onOpenCreateHospital={() => setShowCreateModal(true)}
        />

        {/* Dynamic Page Content */}
        <main style={{
          flex: 1,
          padding: '2rem',
          maxWidth: '1600px',
          width: '100%',
          margin: '0 auto',
        }}>
          {children}
        </main>
      </div>

      {/* Global Create Hospital Modal */}
      {/* Mounted only while open, so the next hospital starts with an empty form */}
      {showCreateModal && (
        <CreateHospitalModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => onRefreshData?.()}
        />
      )}
    </div>
  );
}
