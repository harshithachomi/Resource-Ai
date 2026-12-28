import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Droplets,
  Zap,
  Sprout,
  BarChart3,
  IndianRupee,
  AlertTriangle,
  SlidersHorizontal,
  Activity,
  Radio,
  FileText,
  Bell,
  Settings,
  Globe,
  Menu,
  Sun,
  Moon,
  LogOut,
  User as UserIcon,
  Sparkles,
  TrendingUp,
  GitCompare,
  ArrowLeft,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth, getDashboardPathForRole } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import FloatingAIAssistant from '../components/FloatingAIAssistant';
import api from '../services/api';

export default function AppLayout() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, permissions } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isFarmerRoute = location.pathname.startsWith('/farmer');
  const activeFarmerTab = new URLSearchParams(location.search).get('tab') || 'overview';

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const dashboardPath = getDashboardPathForRole(user?.role);
  const role = permissions.role;
  const isFarmerWorkspace = role === 'farmer' && isFarmerRoute;

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { unread_only: true } });
      setUnreadCount(res.data?.unread_count || 0);
    } catch {
      // Non-blocking badge fetch
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const timer = setInterval(fetchUnreadCount, 60000);
    return () => clearInterval(timer);
  }, [fetchUnreadCount]);

  // Overview Dashboard first for Admin/Analyst/Citizen; Farmer Dashboard placed directly below Food Prediction
  const fullNavItems = [
    { to: dashboardPath, label: 'Overview Dashboard', icon: LayoutDashboard },
    { to: '/water', label: 'Water Management', icon: Droplets },
    { to: '/electricity', label: 'Electricity Management', icon: Zap },
    { to: '/food', label: 'Food Prediction', icon: Sprout },
    { to: '/farmer', label: 'Farmer Dashboard', icon: Sprout },
    { to: '/analytics', label: 'Resource Analytics', icon: BarChart3 },
    { to: '/cost-prediction', label: 'Resource Cost Prediction', icon: IndianRupee },
    { to: '/alerts', label: 'Shortage Detection', icon: AlertTriangle },
    { to: '/allocation', label: 'Smart Allocation', icon: SlidersHorizontal },
    { to: '/simulation', label: 'Scenario Simulation', icon: Activity },
    { to: '/live-data', label: 'Live Data Monitoring', icon: Radio },
    { to: '/reports', label: 'Reports', icon: FileText },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navItemsByRole = {
    admin: fullNavItems,
    analyst: fullNavItems.filter((i) => !['/allocation', '/simulation'].includes(i.to)),
    citizen: [
      { to: '/citizen', label: 'Overview Dashboard', icon: LayoutDashboard },
      { to: '/resource-availability', label: 'Resource Availability', icon: Globe },
      { to: '/water-info', label: 'Water Information', icon: Droplets },
      { to: '/electricity-info', label: 'Electricity Information', icon: Zap },
      { to: '/food-info', label: 'Food Information', icon: Sprout },
      { to: '/farmer', label: 'Farmer Dashboard', icon: Sprout },
      { to: '/alerts', label: 'Shortage Detection', icon: AlertTriangle },
      { to: '/live-data', label: 'Live Data Monitoring', icon: Radio },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
    farmer: [
      { to: '/farmer', label: 'Farmer Dashboard', icon: Sprout },
      { to: '/resource-availability', label: 'Resource Availability', icon: Globe },
      { to: '/alerts', label: 'Agricultural Alerts', icon: AlertTriangle },
      { to: '/live-data', label: 'Live Data Monitoring', icon: Radio },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  };

  const farmerNavItems = [
    { tab: 'overview', label: 'Farmer Overview', icon: LayoutDashboard },
    { tab: 'advisor', label: 'Smart Crop Advisor', icon: Sparkles },
    { tab: 'production', label: 'Crop Production Prediction', icon: TrendingUp },
    { tab: 'irrigation', label: 'Smart Irrigation Advisor', icon: Droplets },
    { tab: 'profitability', label: 'Crop Profitability Calculator', icon: IndianRupee },
    { tab: 'comparison', label: 'Crop Comparison', icon: GitCompare },
    { tab: 'alerts', label: 'Agricultural Alerts', icon: AlertTriangle },
    { tab: 'resources', label: 'Resource Availability', icon: Globe },
    { tab: 'reports', label: 'Farmer Reports', icon: FileText },
    { tab: 'settings', label: 'Farmer Settings', icon: Settings },
  ];

  const navItems = navItemsByRole[role] || navItemsByRole.citizen;

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setMobileOpen((m) => !m);
    } else {
      setCollapsed((c) => !c);
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <NavLink to={dashboardPath} className="brand-mark" onClick={() => setMobileOpen(false)}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BrandLogo size={24} />
            </span>
            <span>
              Resource<span className="brand-mark-accent">Twin</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="topbar-icon-btn"
            onClick={handleToggleSidebar}
            aria-label="Toggle navigation sidebar"
            title="Toggle sidebar"
          >
            <Menu size={18} />
          </button>
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className="topbar-icon-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <div className="topbar-bell-wrap">
            <button
              type="button"
              className="topbar-icon-btn"
              onClick={() => navigate('/notifications')}
              aria-label="View notifications"
              title="Notifications"
            >
              <Bell size={17} />
            </button>
            {unreadCount > 0 && (
              <span className="topbar-notif-badge" aria-label={`${unreadCount} unread notifications`}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="topbar-profile-btn"
              onClick={() => setProfileOpen((p) => !p)}
            >
              <UserIcon size={15} />
              <span>{(user?.name || user?.full_name || 'User').split(' ')[0]}</span>
              <span className="topbar-role-badge">{user?.role}</span>
            </button>

            {profileOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 44,
                  width: 230,
                  padding: 12,
                  zIndex: 60,
                  color: 'var(--text-primary)',
                }}
              >
                <div style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{user?.name || user?.full_name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{user?.email}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--primary)', marginTop: 4, textTransform: 'capitalize' }}>
                    {user?.role}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ justifyContent: 'flex-start', height: 34 }}
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                  >
                    <Settings size={14} /> Settings
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ justifyContent: 'flex-start', height: 34, color: 'var(--danger)' }}
                    onClick={handleLogout}
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div
        className={`mobile-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''} ${isFarmerWorkspace ? 'farmer-sidebar' : ''}`}>
        {isFarmerWorkspace ? (
          <>
            <nav className="sidebar-nav" aria-label="Farmer Dashboard navigation">
              {!collapsed && (
                <div style={{ padding: '4px 10px 8px', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#34D399' }}>
                  Farmer Workspace
                </div>
              )}
              {farmerNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeFarmerTab === item.tab;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate(`/farmer?tab=${item.tab}`);
                    }}
                    className={`nav-item ${active ? 'active' : ''}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{item.label}</span>}
                  </button>
                );
              })}
            </nav>

            <div className="sidebar-footer">
              {role !== 'farmer' && (
                <button
                  type="button"
                  className="nav-item"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(dashboardPath);
                  }}
                  title="Back to Main App"
                >
                  <ArrowLeft size={18} />
                  {!collapsed && <span>Back to Main App</span>}
                </button>
              )}
              <button
                type="button"
                className="nav-item"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut size={18} />
                {!collapsed && <span>Logout</span>}
              </button>
            </div>
          </>
        ) : (
          <>
            <nav className="sidebar-nav" aria-label="Main navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>

            <div className="sidebar-footer">
              <button
                type="button"
                className="nav-item"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut size={18} />
                {!collapsed && <span>Logout</span>}
              </button>
            </div>
          </>
        )}
      </aside>

      <div className={`main-area ${collapsed ? 'sidebar-collapsed' : ''} ${isFarmerRoute ? 'farmer-main-area' : ''}`}>
        <main className={`page-content ${isFarmerRoute ? 'farmer-page-content' : ''}`}>
          <Outlet />
        </main>
      </div>

      <FloatingAIAssistant />
    </div>
  );
}
