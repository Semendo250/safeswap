import { lazy, Suspense, useContext, useEffect } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthContext } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatAssistant from './components/ChatAssistant';
import InstallPrompt from './components/InstallPrompt';
import AccessNotice from './components/admin/AccessNotice';
import Landing from './pages/Landing';
import Browse from './pages/Browse';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ListingDetail from './pages/ListingDetail';
import PageSkeleton from './components/Skeleton';

// Loads a page only when it is opened. If a new version was deployed while this tab was open,
// the old file is gone, so reload once to pick up the new version.
function lazyPage(loader) {
  return lazy(() =>
    loader()
      .then((m) => {
        try {
          sessionStorage.removeItem('chunk-reloaded');
        } catch (e) {
          // storage unavailable, ignore
        }
        return m;
      })
      .catch((err) => {
        let already = false;
        try {
          already = !!sessionStorage.getItem('chunk-reloaded');
          if (!already) sessionStorage.setItem('chunk-reloaded', '1');
        } catch (e) {
          already = true;
        }
        if (!already) {
          window.location.reload();
          return new Promise(() => {});
        }
        throw err;
      })
  );
}

const VerifyOtp = lazyPage(() => import('./pages/VerifyOtp'));
const CreateListing = lazyPage(() => import('./pages/CreateListing'));
const ChatRoute = lazyPage(() => import('./pages/ChatRoute'));
const SellerProfile = lazyPage(() => import('./pages/SellerProfile'));
const Inbox = lazyPage(() => import('./pages/Inbox'));
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'));
const Profile = lazyPage(() => import('./pages/Profile'));
const Terms = lazyPage(() => import('./pages/Terms'));
const Privacy = lazyPage(() => import('./pages/Privacy'));
const AssistantStats = lazyPage(() => import('./pages/admin/Assistant'));
const Support = lazyPage(() => import('./pages/Support'));
const MyComplaints = lazyPage(() => import('./pages/MyComplaints'));
const MyPurchases = lazyPage(() => import('./pages/MyPurchases'));
const Saved = lazyPage(() => import('./pages/Saved'));
const ReportListing = lazyPage(() => import('./pages/ReportListing'));
const ComplaintThread = lazyPage(() => import('./pages/ComplaintThread'));
const Requests = lazyPage(() => import('./pages/Requests'));
const RequestDetail = lazyPage(() => import('./pages/RequestDetail'));

const Dashboard = lazyPage(() => import('./pages/admin/Dashboard'));
const FlaggedQueue = lazyPage(() => import('./pages/admin/FlaggedQueue'));
const VerificationQueue = lazyPage(() => import('./pages/admin/VerificationQueue'));
const BlacklistManager = lazyPage(() => import('./pages/admin/BlacklistManager'));
const Users = lazyPage(() => import('./pages/admin/Users'));
const Listings = lazyPage(() => import('./pages/admin/Listings'));
const Payments = lazyPage(() => import('./pages/admin/Payments'));
const Finance = lazyPage(() => import('./pages/admin/Finance'));
const Activity = lazyPage(() => import('./pages/admin/Activity'));
const Disputes = lazyPage(() => import('./pages/admin/Disputes'));
const Offers = lazyPage(() => import('./pages/admin/Offers'));
const Broadcast = lazyPage(() => import('./pages/admin/Broadcast'));
const SafeZones = lazyPage(() => import('./pages/admin/SafeZones'));
const Reports = lazyPage(() => import('./pages/admin/Reports'));
const Reviews = lazyPage(() => import('./pages/admin/Reviews'));
const Blocks = lazyPage(() => import('./pages/admin/Blocks'));
const AdminRequests = lazyPage(() => import('./pages/admin/Requests'));
const AdminHandovers = lazyPage(() => import('./pages/admin/Handovers'));
const AdminListingStats = lazyPage(() => import('./pages/admin/ListingStats'));
const AdminReferrals = lazyPage(() => import('./pages/admin/Referrals'));
const AdminAdmins = lazyPage(() => import('./pages/admin/Admins'));

// Opens every new page at the top, so footer links don't land halfway down
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function StudentOnly({ children }) {
  const { user, loading } = useContext(AuthContext);
  if (loading) return null;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return children;
}

// Courtesy guard for admin pages. The server is the real protection: every admin API
// route checks the permission again, so changing this file can never grant access.
function AdminRoute({ permission, children }) {
  const { user, loading, hasPermission, accessRevoked } = useContext(AuthContext);
  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;
  // Someone whose admin access was removed sees one clear message instead of a page full of errors
  if (user.role !== 'admin') {
    return accessRevoked ? <AccessNotice variant="revoked" /> : <Navigate to="/" replace />;
  }
  // A profile saved before this update has no permissions yet. Wait for the fresh one.
  if (!Array.isArray(user.permissions)) return null;
  if (!user.adminRole) return <AccessNotice variant="norole" />;
  if (permission && !hasPermission(permission)) {
    return <Navigate to="/admin" replace state={{ denied: true }} />;
  }
  return children;
}

function PageLoading() {
  return <PageSkeleton />;
}

function App() {
  const { pathname } = useLocation();
  const { user } = useContext(AuthContext);
  const hideFooter =
    user?.role === 'admin' ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/chat') ||
    pathname === '/messages';

  return (
    <div className="app-shell">
      <ScrollToTop />
      <Navbar />
      <div className="app-main">
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/admin/assistant" element={<AdminRoute permission="assistant.stats"><AssistantStats /></AdminRoute>} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/messages" element={<Inbox />} />
            <Route path="/admin" element={<AdminRoute><Dashboard /></AdminRoute>} />
            <Route path="/admin/users" element={<AdminRoute permission="users.manage"><Users /></AdminRoute>} />
            <Route path="/admin/verification" element={<AdminRoute permission="verification.manage"><VerificationQueue /></AdminRoute>} />
            <Route path="/admin/listings" element={<AdminRoute permission="listings.manage"><Listings /></AdminRoute>} />
            <Route path="/admin/flagged" element={<AdminRoute permission="flagged.manage"><FlaggedQueue /></AdminRoute>} />
            <Route path="/admin/payments" element={<AdminRoute permission="payments.view"><Payments /></AdminRoute>} />
            <Route path="/admin/finance" element={<AdminRoute permission="finance.view"><Finance /></AdminRoute>} />
            <Route path="/admin/blacklist" element={<AdminRoute permission="blacklist.manage"><BlacklistManager /></AdminRoute>} />
            <Route path="/admin/disputes" element={<AdminRoute permission="complaints.manage"><Disputes /></AdminRoute>} />
            <Route path="/admin/offers" element={<AdminRoute permission="offers.view"><Offers /></AdminRoute>} />
            <Route path="/admin/broadcast" element={<AdminRoute permission="broadcast.manage"><Broadcast /></AdminRoute>} />
            <Route path="/admin/safe-zones" element={<AdminRoute permission="safezones.manage"><SafeZones /></AdminRoute>} />
            <Route path="/admin/activity" element={<AdminRoute permission="audit.view"><Activity /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute permission="reports.manage"><Reports /></AdminRoute>} />
            <Route path="/admin/reviews" element={<AdminRoute permission="reviews.manage"><Reviews /></AdminRoute>} />
            <Route path="/admin/blocks" element={<AdminRoute permission="blocks.view"><Blocks /></AdminRoute>} />
            <Route path="/admin/requests" element={<AdminRoute permission="requests.manage"><AdminRequests /></AdminRoute>} />
            <Route path="/admin/handovers" element={<AdminRoute permission="handovers.view"><AdminHandovers /></AdminRoute>} />
            <Route path="/admin/listing-stats" element={<AdminRoute permission="listingstats.view"><AdminListingStats /></AdminRoute>} />
            <Route path="/admin/referrals" element={<AdminRoute permission="referrals.manage"><AdminReferrals /></AdminRoute>} />
            <Route path="/admin/admins" element={<AdminRoute permission="admins.manage"><AdminAdmins /></AdminRoute>} />
            <Route path="/requests/:id" element={<RequestDetail />} />
            <Route path="/" element={<Landing />} />
            <Route path="/browse" element={<Browse />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
            <Route path="/create-listing" element={<CreateListing />} />
            <Route path="/listings/:id" element={<ListingDetail />} />
            <Route path="/chat/:listingId" element={<ChatRoute />} />
            <Route path="/sellers/:id" element={<SellerProfile />} />
            <Route path="/terms" element={<StudentOnly><Terms /></StudentOnly>} />
            <Route path="/privacy" element={<StudentOnly><Privacy /></StudentOnly>} />
            <Route path="/support" element={<StudentOnly><Support /></StudentOnly>} />
            <Route path="/my-purchases" element={<StudentOnly><MyPurchases /></StudentOnly>} />
            <Route path="/saved" element={<StudentOnly><Saved /></StudentOnly>} />
            <Route path="/requests" element={<StudentOnly><Requests /></StudentOnly>} />
            <Route path="/report/:id" element={<StudentOnly><ReportListing /></StudentOnly>} />
            <Route path="/my-complaints" element={<StudentOnly><MyComplaints /></StudentOnly>} />
            <Route path="/my-complaints/:id" element={<StudentOnly><ComplaintThread /></StudentOnly>} />
          </Routes>
        </Suspense>
      </div>
      {!hideFooter && <Footer />}
      <ChatAssistant />
      <InstallPrompt />
    </div>
  );
}

export default App;