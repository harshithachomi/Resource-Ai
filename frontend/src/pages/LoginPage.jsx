import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Droplets,
  Zap,
  Sprout,
  TrendingUp,
  User,
  BarChart3,
  ShieldCheck,
  Users,
  LogIn,
} from 'lucide-react';
import { useAuth, getDashboardPathForRole } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api, { getApiErrorMessage } from '../services/api';
import BrandLogo from '../components/BrandLogo';
import Modal from '../components/Modal';
import reservoirBg from '../assets/reservoir-bg.jpg';

const ROLE_TABS = [
  { id: 'admin', label: 'Admin', icon: User },
  { id: 'analyst', label: 'Analyst', icon: BarChart3 },
  { id: 'farmer', label: 'Farmer', icon: Sprout },
  { id: 'citizen', label: 'Citizen', icon: Users },
];

export default function LoginPage() {
  const { login, register } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('resourcetwin_remember_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem('resourcetwin_remember_email'));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot Password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  // Create Account modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'Citizen',
    department: '',
  });
  const [regError, setRegError] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (rememberMe) {
        localStorage.setItem('resourcetwin_remember_email', email.trim());
      } else {
        localStorage.removeItem('resourcetwin_remember_email');
      }
      const loggedUser = await login(email.trim(), password, role || undefined);
      navigate(getDashboardPathForRole(loggedUser?.role));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMessage('');
    if (!forgotEmail.trim()) {
      setForgotError('Please enter your email address.');
      return;
    }
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      setForgotMessage(res.data.message);
    } catch (err) {
      setForgotError(getApiErrorMessage(err));
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    if (!regForm.full_name.trim() || !regForm.email.trim() || regForm.password.length < 6) {
      setRegError('Full name, valid email, and a password of at least 6 characters are required.');
      return;
    }
    setRegSubmitting(true);
    try {
      const createdUser = await register(regForm);
      setRegisterOpen(false);
      navigate(getDashboardPathForRole(createdUser?.role));
    } catch (err) {
      setRegError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setRegSubmitting(false);
    }
  };

  return (
    <div className="login-split" style={{ backgroundImage: `url(${reservoirBg})` }}>
      {/* Top-Right Segmented Theme Toggle */}
      <div className="login-theme-switch" role="group" aria-label="Theme toggle">
        <button
          type="button"
          className={`login-theme-btn ${theme === 'light' ? 'active' : ''}`}
          onClick={() => setTheme('light')}
          aria-label="Light mode"
          title="Light Mode"
        >
          <Sun size={15} />
        </button>
        <button
          type="button"
          className={`login-theme-btn ${theme === 'dark' ? 'active' : ''}`}
          onClick={() => setTheme('dark')}
          aria-label="Dark mode"
          title="Dark Mode"
        >
          <Moon size={15} />
        </button>
      </div>

      <div className="login-container">
        {/* Left Side: Branding, Hero Tagline, 4 Feature Highlights & Analytics Info Panel */}
        <section className="login-left" aria-label="ResourceTwin overview">
          <div className="login-brand-row">
            <BrandLogo size={46} />
            <div>
              <div className="login-brand-name">
                Resource<span style={{ color: 'var(--cyan)' }}>Twin</span>
              </div>
              <div className="login-brand-kicker">
                AI-Powered Predictive Resource Management System
              </div>
            </div>
          </div>

          <div>
            <h1 className="login-hero-heading">
              Smarter Insights.
              <br />
              A Sustainable <span style={{ color: 'var(--cyan)' }}>Tomorrow.</span>
            </h1>
            <p className="login-hero-lead" style={{ marginTop: 12 }}>
              Predict. Plan. Optimize resources for a water-secure, energy-efficient and food-rich
              future.
            </p>
          </div>

          {/* 4 Resource Feature Highlight Cards */}
          <div className="login-feature-grid">
            <div className="login-feature-tile">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  backgroundColor: 'rgba(6, 182, 212, 0.16)',
                  color: 'var(--cyan)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Droplets size={19} />
              </div>
              <span>Water Prediction</span>
            </div>

            <div className="login-feature-tile">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  backgroundColor: 'rgba(245, 158, 11, 0.16)',
                  color: 'var(--amber)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Zap size={19} />
              </div>
              <span>Electricity Forecasting</span>
            </div>

            <div className="login-feature-tile">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  backgroundColor: 'rgba(16, 185, 129, 0.16)',
                  color: 'var(--green)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Sprout size={19} />
              </div>
              <span>Food Production</span>
            </div>

            <div className="login-feature-tile">
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  backgroundColor: 'rgba(37, 99, 235, 0.18)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TrendingUp size={19} />
              </div>
              <span>Smart Analytics</span>
            </div>
          </div>

          {/* Resource Analytics Information Panel */}
          <div className="login-info-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: 'rgba(6, 182, 212, 0.15)',
                  color: 'var(--cyan)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <BarChart3 size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                  Building a Resilient &amp; Resource-Efficient World
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Cross-domain forecasting, shortage alerts &amp; NetworkX dependency planning
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 4,
                flexShrink: 0,
              }}
            >
              <span className="badge badge-info" style={{ fontSize: 11 }}>
                3 ML Domains
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500 }}>
                Role-Based Access
              </span>
            </div>
          </div>
        </section>

        {/* Right Side: Professional Login Card */}
        <section className="login-card" aria-label="Sign in form">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              marginBottom: 18,
            }}
          >
            <BrandLogo size={38} />
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: 'var(--text-primary)' }}>
              Resource<span style={{ color: 'var(--cyan)' }}>Twin</span>
            </div>
            <h2 style={{ margin: '10px 0 3px', fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
              Welcome Back!
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
              Sign in to access your account
            </p>
          </div>

          {/* 4-Pill Role Selector */}
          <div className="login-role-bar" role="tablist" aria-label="Role selection">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = role === tab.id;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`login-role-tab ${active ? 'active' : ''}`}
                  onClick={() => setRole(tab.id)}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="notice-banner notice-error" style={{ marginBottom: 14 }}>
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <Mail
                size={16}
                style={{
                  position: 'absolute',
                  left: 13,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                }}
              />
              <input
                id="login-email"
                aria-label="Email Address"
                type="email"
                className="input"
                style={{ width: '100%', height: 42, paddingLeft: 38 }}
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div style={{ position: 'relative' }}>
              <Lock
                size={16}
                style={{
                  position: 'absolute',
                  left: 13,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                }}
              />
              <input
                id="login-password"
                aria-label="Password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ width: '100%', height: 42, paddingLeft: 38, paddingRight: 38 }}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
                marginTop: 2,
              }}
            >
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setForgotOpen(true);
                  setForgotMessage('');
                  setForgotError('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--cyan)',
                  cursor: 'pointer',
                  padding: 0,
                  fontWeight: 500,
                }}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', height: 42, marginTop: 4, fontSize: 14.5 }}
            >
              <LogIn size={16} />
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div
            style={{
              textAlign: 'center',
              marginTop: 18,
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => {
                setRegisterOpen(true);
                setRegError('');
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--cyan)',
                cursor: 'pointer',
                padding: 0,
                fontWeight: 600,
              }}
            >
              Create Account
            </button>
          </div>
        </section>
      </div>

      <Modal open={forgotOpen} title="Reset Password" onClose={() => setForgotOpen(false)}>
        <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Enter your registered email address to request a password reset from your administrator.
          </p>
          {forgotError && <div className="notice-banner notice-error">{forgotError}</div>}
          {forgotMessage && <div className="notice-banner notice-info">{forgotMessage}</div>}
          <div className="field-group">
            <label className="field-label" htmlFor="forgot-email">
              Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              className="input"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="name@organization.org"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setForgotOpen(false)}>
              Close
            </button>
            <button type="submit" className="btn btn-primary">
              Request Reset
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={registerOpen} title="Create ResourceTwin Account" onClose={() => setRegisterOpen(false)}>
        <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {regError && <div className="notice-banner notice-error">{regError}</div>}
          <div className="field-group">
            <label className="field-label">Full Name</label>
            <input
              type="text"
              className="input"
              value={regForm.full_name}
              onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
              placeholder="Enter full name"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Email Address</label>
            <input
              type="email"
              className="input"
              value={regForm.email}
              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
              placeholder="name@organization.org"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Password (min 6 chars)</label>
            <input
              type="password"
              className="input"
              value={regForm.password}
              onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
              placeholder="Create password"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Role</label>
            <select
              className="select"
              value={regForm.role}
              onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}
            >
              <option value="Farmer">Farmer</option>
              <option value="Citizen">Citizen (Public Read-Only)</option>
              <option value="Resource Analyst">Resource Analyst</option>
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Department / Organization (Optional)</label>
            <input
              type="text"
              className="input"
              value={regForm.department}
              onChange={(e) => setRegForm({ ...regForm, department: e.target.value })}
              placeholder="e.g., Water Resources Department"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRegisterOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={regSubmitting}>
              {regSubmitting ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
