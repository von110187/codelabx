import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import EditorPage from './features/editor/pages/EditorPage';
import AdminPage from './features/admin/pages/AdminPage';
import LoginPage from './features/auth/pages/LoginPage';
import RegisterPage from './features/auth/pages/RegisterPage';
import ForgotPasswordPage from './features/auth/pages/ForgotPasswordPage';
import ResetPasswordPage from './features/auth/pages/ResetPasswordPage';
import { useAppContext } from './shared/context';

const Loader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--text3)' }}>
    Loading…
  </div>
);

function AdminRoute() {
  const { user, setUser, authenticated, bootstrapping } = useAppContext();
  if (bootstrapping) return <Loader />;
  if (!authenticated) return <Navigate to="/auth/login" replace />;
  if (!user) return <Loader />;
  return user.is_admin ? <AdminPage user={user} setUser={setUser} /> : <Navigate to="/" replace />;
}

function PrivateRoute() {
  const { user, authenticated, bootstrapping } = useAppContext();
  if (bootstrapping) return <Loader />;
  if (!authenticated) return <Navigate to="/auth/login" replace />;
  if (!user) return <Loader />;
  // Redirect admins to /admin unless they explicitly navigated to the app
  if (user.is_admin && sessionStorage.getItem('admin_use_app') !== 'true') {
    return <Navigate to="/admin" replace />;
  }
  return <EditorPage />;
}

function AuthRoute({ element }) {
  const { authenticated, bootstrapping } = useAppContext();
  if (bootstrapping) return <Loader />;
  if (authenticated) return <Navigate to="/" replace />;
  return element;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth/login"            element={<AuthRoute element={<LoginPage />} />} />
        <Route path="/auth/register"         element={<AuthRoute element={<RegisterPage />} />} />
        <Route path="/auth/forgot-password"  element={<AuthRoute element={<ForgotPasswordPage />} />} />
        <Route path="/auth/reset-password"   element={<ResetPasswordPage />} />
        <Route path="/admin"         element={<AdminRoute />} />
        <Route path="*"              element={<PrivateRoute />} />
      </Routes>
    </BrowserRouter>
  );
}