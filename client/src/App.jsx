import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { TenantProvider, useTenant } from './context/TenantContext';
import ProtectedRoute from './components/ProtectedRoute';

// ShalaOne Platform Pages
import ShalaOneLanding from './pages/platform/ShalaOneLanding';
import SuperAdminLogin from './pages/platform/SuperAdminLogin';
import SuperAdminDesk from './pages/platform/SuperAdminDesk';

// Public Landing Page Components
import AnnouncementBar from './components/AnnouncementBar';
import Header from './components/Header';
import HeroCarousel from './components/HeroCarousel';
import AboutSection from './components/AboutSection';
import OurLeadership from './components/OurLeadership';
import CampusLifeSection from './components/CampusLifeSection';
import AdmissionsCallout from './components/AdmissionsCallout';
import NewsSection from './components/NewsSection';
import UpcomingHolidaysSection from './components/UpcomingHolidaysSection';
import EnquiryForm from './components/EnquiryForm';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';
import BackToTopButton from './components/BackToTopButton';
import MobileQuickActionsGrid from './components/MobileQuickActionsGrid';
import MobileBottomTabBar from './components/MobileBottomTabBar';
import InstallPwaBanner from './components/InstallPwaBanner';
import FloatingWhatsAppButton from './components/FloatingWhatsAppButton';

// Staff & Teacher Portal Pages & Modules
import ShalaOneChatWidget from './components/chat/ShalaOneChatWidget';
import PortalLogin from './pages/PortalLogin';
import PortalDashboard from './pages/PortalDashboard';
import PortalLayout from './components/portal/PortalLayout';
import AdminEnquiryDesk from './components/portal/AdminEnquiryDesk';
import TeacherClassDesk from './components/portal/TeacherClassDesk';
import StaffManagement from './components/portal/StaffManagement';
import NoticePublisher from './components/portal/NoticePublisher';
import OverviewDashboard from './components/portal/OverviewDashboard';
import StaffTimesheetDesk from './components/portal/StaffTimesheetDesk';
import AdminStaffAttendanceRegister from './components/portal/AdminStaffAttendanceRegister';
import StudentDirectoryDesk from './components/portal/StudentDirectoryDesk';
import SchoolCmsEditor from './components/portal/SchoolCmsEditor';
import DailyAttendanceDesk from './components/portal/DailyAttendanceDesk';
import HolidayCalendarDesk from './components/portal/HolidayCalendarDesk';
import TimetableManager from './pages/erp/TimetableManager';
import StudentParentPortal from './components/portal/StudentParentPortal';

function PublicHomePage({ defaultHash = '' }) {
  const { isAuthenticated, logout } = useAuth();
  const { school } = useTenant();
  const { hash } = useLocation();
  const headerTabs = school?.cmsContent?.headerTabs || {};
  const isTabVisible = (tabId) => headerTabs[tabId] !== false;

  // Automatically end staff portal session whenever the user returns to the public website
  // so clicking "Staff Portal" requires signing in again.
  useEffect(() => {
    if (isAuthenticated) {
      logout();
    }
  }, [isAuthenticated, logout]);

  // Reliably scroll to hash anchors (e.g. /#enquiry from Instagram/Facebook bio links)
  // on cold first load even while images & async sections above finish decoding.
  useEffect(() => {
    const targetHash =
      hash || defaultHash || (typeof window !== 'undefined' ? window.location.hash : '');
    if (!targetHash) return undefined;

    const targetId = targetHash.replace(/^#/, '');
    if (!targetId) return undefined;

    let userInteracted = false;
    let lockWindowActive = true;
    const markInteracted = () => {
      userInteracted = true;
    };

    const scrollToTarget = (behavior = 'auto') => {
      if (userInteracted || !lockWindowActive) return;
      const el = document.getElementById(targetId);
      if (!el) return;
      const headerOffset = 88;
      const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
      window.scrollTo({ top: Math.max(0, top), behavior });
    };

    window.addEventListener('wheel', markInteracted, { passive: true });
    window.addEventListener('touchstart', markInteracted, { passive: true });
    window.addEventListener('pointerdown', markInteracted, { passive: true });

    const onWindowLoad = () => scrollToTarget('auto');
    window.addEventListener('load', onWindowLoad);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(() => {
        scrollToTarget('auto');
      });
      resizeObserver.observe(document.body);
    }

    const rafId = window.requestAnimationFrame(() => scrollToTarget('auto'));
    const t1 = window.setTimeout(() => scrollToTarget('auto'), 250);
    const t2 = window.setTimeout(() => scrollToTarget('auto'), 700);
    const t3 = window.setTimeout(() => scrollToTarget('smooth'), 1400);
    const releaseLockTimer = window.setTimeout(() => {
      lockWindowActive = false;
      if (resizeObserver) resizeObserver.disconnect();
    }, 3200);

    return () => {
      lockWindowActive = false;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(releaseLockTimer);
      window.removeEventListener('wheel', markInteracted);
      window.removeEventListener('touchstart', markInteracted);
      window.removeEventListener('pointerdown', markInteracted);
      window.removeEventListener('load', onWindowLoad);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [hash, defaultHash]);

  return (
    <div className="bg-brand-cream text-slate-800 font-sans antialiased min-h-screen flex flex-col pb-20 md:pb-0 selection:bg-brand-goldSoft selection:text-brand-navyDark">
      {/* 1. Top Navy Announcement Bar */}
      <AnnouncementBar />

      {/* 2. Sticky Header & Mobile Drawer Navigation */}
      <Header />

      {/* 3. Main Content Container */}
      <main className="flex-grow" id="home">
        <HeroCarousel />
        <MobileQuickActionsGrid />
        {isTabVisible('about') && <AboutSection />}
        {isTabVisible('leadership') && <OurLeadership />}
        {isTabVisible('campusLife') && <CampusLifeSection />}
        {isTabVisible('admissions') && <AdmissionsCallout />}
        {isTabVisible('news') && <NewsSection />}
        <UpcomingHolidaysSection />
        <EnquiryForm />
        {isTabVisible('contact') && <ContactSection />}
      </main>

      {/* 4. Navy Footer */}
      <Footer />

      <BackToTopButton />
      <FloatingWhatsAppButton />
      <InstallPwaBanner />
      <MobileBottomTabBar />
    </div>
  );
}

function LegacySchoolRedirect() {
  const location = useLocation();
  const targetPath = location.pathname.replace(/^\/s(?=\/|$)/, '/school');
  return <Navigate to={`${targetPath}${location.search}${location.hash}`} replace />;
}

function TenantWorkspaceRoutes() {
  return (
    <TenantProvider>
      <Routes>
        <Route index element={<PublicHomePage />} />
        <Route path="enquiry" element={<PublicHomePage defaultHash="#enquiry" />} />
        <Route path="login" element={<PortalLogin />} />
        <Route path="portal/login" element={<PortalLogin />} />
        <Route
          path="portal/student"
          element={
            <ProtectedRoute allowedRoles={['parent', 'admin', 'school_admin', 'teacher']}>
              <StudentParentPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="portal"
          element={
            <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher']}>
              <PortalLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PortalDashboard />} />
          <Route
            path="overview"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin']}>
                <OverviewDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin']}>
                <AdminEnquiryDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="students"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher']}>
                <StudentDirectoryDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="attendance-register"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin']}>
                <AdminStaffAttendanceRegister />
              </ProtectedRoute>
            }
          />
          <Route
            path="timesheet"
            element={
              <ProtectedRoute allowedRoles={['teacher', 'admin', 'school_admin']}>
                <StaffTimesheetDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="notices"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher']}>
                <NoticePublisher />
              </ProtectedRoute>
            }
          />
          <Route
            path="cms"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin']}>
                <SchoolCmsEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="staff"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin']}>
                <StaffManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="daily-attendance"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher', 'super_admin']}>
                <DailyAttendanceDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="holidays"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher', 'super_admin']}>
                <HolidayCalendarDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="timetable"
            element={
              <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher', 'super_admin']}>
                <TimetableManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher"
            element={
              <ProtectedRoute allowedRoles={['teacher', 'admin', 'school_admin']}>
                <TeacherClassDesk />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="" replace />} />
      </Routes>
    </TenantProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* ShalaOne Global Directory & Super Admin Console */}
            <Route path="/" element={<ShalaOneLanding />} />
            <Route path="/super-admin/login" element={<SuperAdminLogin />} />
            <Route
              path="/super-admin"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminDesk />
                </ProtectedRoute>
              }
            />

            {/* Multi-Tenant School Portals (/school/:schoolSlug/*) */}
            <Route path="/school/:schoolSlug/*" element={<TenantWorkspaceRoutes />} />

            {/* Backward-Compatible Redirects for Legacy /s/:schoolSlug Links */}
            <Route path="/s/:schoolSlug" element={<LegacySchoolRedirect />} />
            <Route path="/s/:schoolSlug/*" element={<LegacySchoolRedirect />} />

            {/* Legacy KES Routes (preserved for backward compatibility) */}
            <Route
              path="/enquiry"
              element={
                <TenantProvider overrideSlug="kes-khanatti">
                  <PublicHomePage defaultHash="#enquiry" />
                </TenantProvider>
              }
            />
            <Route
              path="/portal/*"
              element={
                <TenantProvider overrideSlug="kes-khanatti">
                  <Routes>
                    <Route path="login" element={<PortalLogin />} />
                    <Route
                      path="student"
                      element={
                        <ProtectedRoute allowedRoles={['parent', 'admin', 'school_admin', 'teacher']}>
                          <StudentParentPortal />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="*"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'school_admin', 'teacher']}>
                          <PortalLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<PortalDashboard />} />
                      <Route path="overview" element={<OverviewDashboard />} />
                      <Route path="admin" element={<AdminEnquiryDesk />} />
                      <Route path="students" element={<StudentDirectoryDesk />} />
                      <Route path="attendance-register" element={<AdminStaffAttendanceRegister />} />
                      <Route path="timesheet" element={<StaffTimesheetDesk />} />
                      <Route path="notices" element={<NoticePublisher />} />
                      <Route path="cms" element={<SchoolCmsEditor />} />
                      <Route path="staff" element={<StaffManagement />} />
                      <Route path="daily-attendance" element={<DailyAttendanceDesk />} />
                      <Route path="holidays" element={<HolidayCalendarDesk />} />
                      <Route path="timetable" element={<TimetableManager />} />
                      <Route path="teacher" element={<TeacherClassDesk />} />
                    </Route>
                  </Routes>
                </TenantProvider>
              }
            />

            {/* Fallback redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          {/* Global Role-Aware Multi-Tenant AI Assistant */}
          <ShalaOneChatWidget />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
