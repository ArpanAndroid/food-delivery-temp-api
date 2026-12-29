import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminApiClient,
  AuthSession,
  formatPaise,
  getDefaultApiUrl,
  loadSession,
  ORDER_STATUSES,
  setSavedApiUrl,
} from './api';

type Tab = 'dashboard' | 'restaurants' | 'orders' | 'users' | 'coupons' | 'finance' | 'audit';

interface DashboardData {
  kpis: {
    totalUsers: number;
    totalRestaurants: number;
    pendingRestaurants: number;
    approvedRestaurants: number;
    totalOrders: number;
    totalDeliveryPartners: number;
    gmvPaise: number;
    totalCommissionPaise: number;
    totalRestaurantPayablePaise: number;
  };
  ordersByStatus: Array<{ _id: string; count: number }>;
}

const statusBadge = (status: string) => {
  if (['APPROVED', 'ACTIVE', 'DELIVERED', 'PAID', 'COD_COLLECTED', 'VERIFIED'].includes(status)) return 'green';
  if (['PENDING', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'COD_PENDING'].includes(status)) return 'amber';
  if (['REJECTED', 'SUSPENDED', 'CANCELLED', 'FAILED', 'DELIVERY_FAILED'].includes(status)) return 'red';
  return 'blue';
};

export default function App() {
  const [apiUrl, setApiUrl] = useState(getDefaultApiUrl);
  const api = useMemo(() => new AdminApiClient(apiUrl), [apiUrl]);
  const [session, setSession] = useState<AuthSession | null>(loadSession);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Login form
  const [identifier, setIdentifier] = useState('admin@suruchisadhan.in');
  const [password, setPassword] = useState('');

  // Data states
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [riders, setRiders] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Create coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'FLAT' | 'PERCENTAGE'>('FLAT');
  const [couponValue, setCouponValue] = useState('5000');
  const [couponMinOrder, setCouponMinOrder] = useState('19900');

  const loadTabData = useCallback(async (activeTab: Tab) => {
    setError('');
    setLoading(true);
    try {
      if (activeTab === 'dashboard') {
        setDashboard(await api.request<DashboardData>('/admin/dashboard'));
      } else if (activeTab === 'restaurants') {
        const res = await api.request<{ items: any[] }>('/admin/restaurants');
        setRestaurants(res.items);
      } else if (activeTab === 'orders') {
        const params = new URLSearchParams();
        if (orderFilter) params.set('status', orderFilter);
        if (orderSearch.trim()) params.set('search', orderSearch.trim());
        const qs = params.toString();
        const res = await api.request<{ items: any[] }>(`/admin/orders${qs ? `?${qs}` : ''}`);
        setOrders(res.items);
      } else if (activeTab === 'users') {
        const [u, r] = await Promise.all([
          api.request<{ items: any[] }>('/admin/users'),
          api.request<{ items: any[] }>('/admin/delivery-partners'),
        ]);
        setUsers(u.items);
        setRiders(r.items);
      } else if (activeTab === 'coupons') {
        const res = await api.request<{ items: any[] }>('/admin/coupons');
        setCoupons(res.items);
      } else if (activeTab === 'finance') {
        const [p, c] = await Promise.all([
          api.request<{ items: any[] }>('/admin/payments'),
          api.request<{ records: any[] }>('/admin/commissions'),
        ]);
        setPayments(p.items);
        setCommissions(c.records);
      } else if (activeTab === 'audit') {
        const res = await api.request<{ items: any[] }>('/admin/audit-logs?limit=50');
        setAuditLogs(res.items);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [api, orderFilter, orderSearch]);

  useEffect(() => {
    if (session) loadTabData(tab);
  }, [session, tab, loadTabData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedApiUrl(apiUrl);
    api.setBaseUrl(apiUrl);
    try {
      const s = await api.login(identifier, password);
      setSession(s);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setSession(null);
  };

  const updateRestaurantApproval = async (id: string, approvalStatus: string) => {
    const reason = window.prompt(`Reason for setting restaurant to ${approvalStatus}:`, 'Reviewed by operations');
    if (!reason) return;
    try {
      await api.request(`/admin/restaurants/${id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus, reason }),
      });
      loadTabData('restaurants');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval');
    }
  };

  const overrideOrderStatus = async (id: string, status: string) => {
    const reason = window.prompt(`Audit reason for moving order to ${status}:`);
    if (!reason) return;
    try {
      await api.request(`/admin/orders/${id}/override-status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      });
      loadTabData('orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status');
    }
  };

  const assignDelivery = async (id: string) => {
    try {
      await api.request(`/admin/orders/${id}/assign-delivery`, { method: 'PATCH', body: JSON.stringify({}) });
      loadTabData('orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No available delivery partner');
    }
  };

  const toggleUserStatus = async (id: string, current: string) => {
    const next = current === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const reason = window.prompt(`Reason for changing user status to ${next}:`, 'Admin moderation');
    if (!reason) return;
    try {
      await api.request(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next, reason }),
      });
      loadTabData('users');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    }
  };

  const createCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.request('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode,
          type: couponType,
          value: Number(couponValue),
          minOrderPaise: Number(couponMinOrder),
          validFrom: new Date().toISOString(),
          validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
        }),
      });
      setCouponCode('');
      loadTabData('coupons');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create coupon');
    }
  };

  if (!session) {
    return (
      <div className="login-wrap">
        <form className="card login-card" onSubmit={handleLogin}>
          <h1 style={{ margin: 0, fontSize: 22 }}>Suruchi Sadhan Admin</h1>
          <p style={{ color: 'var(--muted)', fontSize: 13.5, marginTop: 4 }}>
            Operations, Onboarding, Orders, Finance &amp; Audit Dashboard
          </p>
          {error && <div className="error-box">{error}</div>}
          <label>API Base URL (/api/v1)</label>
          <input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} required />
          <label>Admin Email or Phone</label>
          <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button className="btn primary" style={{ width: '100%', marginTop: 18, padding: 10 }}>
            Sign In
          </button>
        </form>
      </div>
    );
  }

  const maxStatusCount = Math.max(1, ...(dashboard?.ordersByStatus.map((s) => s.count) || [1]));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>Suruchi Sadhan</h1>
          <small>Operations Admin</small>
        </div>
        {(
          [
            ['dashboard', 'Dashboard'],
            ['restaurants', 'Restaurants'],
            ['orders', 'Orders'],
            ['users', 'Users & Riders'],
            ['coupons', 'Coupons'],
            ['finance', 'Payments & Ledger'],
            ['audit', 'Audit Logs'],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            className={`nav-btn ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
        <button className="nav-btn" style={{ marginTop: 'auto' }} onClick={handleLogout}>
          Sign Out ({session.user.name.split(' ')[0]})
        </button>
      </aside>

      <main className="main">
        <div className="topbar">
          <h2 style={{ textTransform: 'capitalize' }}>{tab.replace('-', ' ')}</h2>
          <button className="btn" onClick={() => loadTabData(tab)}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        {tab === 'dashboard' && dashboard && (
          <>
            <div className="kpi-grid">
              <div className="card"><div className="kpi-label">Total Orders</div><div className="kpi-value">{dashboard.kpis.totalOrders}</div></div>
              <div className="card"><div className="kpi-label">Gross Order Value</div><div className="kpi-value">{formatPaise(dashboard.kpis.gmvPaise)}</div></div>
              <div className="card"><div className="kpi-label">Platform Commission</div><div className="kpi-value">{formatPaise(dashboard.kpis.totalCommissionPaise)}</div></div>
              <div className="card"><div className="kpi-label">Restaurant Payable</div><div className="kpi-value">{formatPaise(dashboard.kpis.totalRestaurantPayablePaise)}</div></div>
              <div className="card"><div className="kpi-label">Approved Restaurants</div><div className="kpi-value">{dashboard.kpis.approvedRestaurants}</div></div>
              <div className="card"><div className="kpi-label">Pending Approval</div><div className="kpi-value">{dashboard.kpis.pendingRestaurants}</div></div>
              <div className="card"><div className="kpi-label">Total Users</div><div className="kpi-value">{dashboard.kpis.totalUsers}</div></div>
              <div className="card"><div className="kpi-label">Delivery Partners</div><div className="kpi-value">{dashboard.kpis.totalDeliveryPartners}</div></div>
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Orders by Status</h3>
              {dashboard.ordersByStatus.length === 0 && <p style={{ color: 'var(--muted)' }}>No orders yet.</p>}
              {dashboard.ordersByStatus.map((row) => (
                <div className="bar-row" key={row._id}>
                  <span>{row._id}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(row.count / maxStatusCount) * 100}%` }} />
                  </div>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'restaurants' && (
          <div className="card">
            <table>
              <thead>
                <tr><th>Name</th><th>Owner</th><th>Area</th><th>Approval</th><th>Open</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {restaurants.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{r.name}</strong><br /><small style={{ color: 'var(--muted)' }}>{r.phone}</small></td>
                    <td>{r.ownerUserId?.name || '—'}<br /><small style={{ color: 'var(--muted)' }}>{r.ownerUserId?.phone}</small></td>
                    <td>{r.address?.area || r.address?.city}</td>
                    <td><span className={`badge ${statusBadge(r.approvalStatus)}`}>{r.approvalStatus}</span></td>
                    <td>{r.isOpen ? 'Open' : 'Closed'}</td>
                    <td>
                      <div className="btn-row">
                        <button className="btn success" onClick={() => updateRestaurantApproval(r._id, 'APPROVED')}>Approve</button>
                        <button className="btn danger" onClick={() => updateRestaurantApproval(r._id, 'REJECTED')}>Reject</button>
                        <button className="btn" onClick={() => updateRestaurantApproval(r._id, 'SUSPENDED')}>Suspend</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'orders' && (
          <div className="card">
            <div className="form-grid">
              <input placeholder="Search SS-2027-..." value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} />
              <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
                <option value="">All Statuses</option>
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button className="btn primary" onClick={() => loadTabData('orders')}>Filter</button>
            </div>
            <table>
              <thead>
                <tr><th>Order #</th><th>Customer</th><th>Restaurant</th><th>Total</th><th>Payment</th><th>Status</th><th>Override / Assign</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td><strong>{o.orderNumber}</strong></td>
                    <td>{o.customerId?.name || '—'}<br /><small>{o.customerId?.phone}</small></td>
                    <td>{o.restaurantId?.name || '—'}</td>
                    <td>{formatPaise(o.priceBreakdown?.grandTotalPaise)}</td>
                    <td><span className={`badge ${statusBadge(o.paymentStatus)}`}>{o.paymentMethod} · {o.paymentStatus}</span></td>
                    <td><span className={`badge ${statusBadge(o.orderStatus)}`}>{o.orderStatus}</span></td>
                    <td>
                      <div className="btn-row">
                        <select defaultValue="" onChange={(e) => e.target.value && overrideOrderStatus(o._id, e.target.value)}>
                          <option value="">Set status…</option>
                          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        {!o.deliveryPartnerId && (
                          <button className="btn" onClick={() => assignDelivery(o._id)}>Assign Rider</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'users' && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Users ({users.length})</h3>
              <table>
                <thead><tr><th>Name</th><th>Phone / Email</th><th>Roles</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td>{u.name}</td>
                      <td>{u.phone}<br /><small style={{ color: 'var(--muted)' }}>{u.email || '—'}</small></td>
                      <td>{u.roles?.join(', ')}</td>
                      <td><span className={`badge ${statusBadge(u.status)}`}>{u.status}</span></td>
                      <td><button className="btn" onClick={() => toggleUserStatus(u._id, u.status)}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Delivery Partners ({riders.length})</h3>
              <table>
                <thead><tr><th>Partner</th><th>Vehicle</th><th>Verification</th><th>Availability</th></tr></thead>
                <tbody>
                  {riders.map((r) => (
                    <tr key={r._id}>
                      <td>{r.userId?.name || '—'}<br /><small>{r.userId?.phone}</small></td>
                      <td>{r.vehicleType} · {r.vehicleNumber}</td>
                      <td><span className={`badge ${statusBadge(r.verificationStatus)}`}>{r.verificationStatus}</span></td>
                      <td>{r.isAvailable ? 'Online / Available' : 'Busy / Offline'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'coupons' && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Create Coupon</h3>
            <form onSubmit={createCoupon} className="form-grid">
              <input placeholder="CODE (e.g. WELCOME50)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} required />
              <select value={couponType} onChange={(e) => setCouponType(e.target.value as 'FLAT' | 'PERCENTAGE')}>
                <option value="FLAT">FLAT (paise)</option>
                <option value="PERCENTAGE">PERCENTAGE (%)</option>
              </select>
              <input type="number" placeholder="Value (paise or %)" value={couponValue} onChange={(e) => setCouponValue(e.target.value)} required />
              <input type="number" placeholder="Min order (paise)" value={couponMinOrder} onChange={(e) => setCouponMinOrder(e.target.value)} required />
              <button className="btn primary">Create Coupon</button>
            </form>
            <table>
              <thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Min Order</th><th>Usage</th><th>Active</th></tr></thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c._id}>
                    <td><strong>{c.code}</strong></td>
                    <td>{c.type}</td>
                    <td>{c.type === 'FLAT' ? formatPaise(c.value) : `${c.value}%`}</td>
                    <td>{formatPaise(c.minOrderPaise)}</td>
                    <td>{c.usedCount} / {c.usageLimit ?? '∞'}</td>
                    <td><span className={`badge ${c.isActive ? 'green' : 'red'}`}>{c.isActive ? 'YES' : 'NO'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'finance' && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Payments ({payments.length})</h3>
              <table>
                <thead><tr><th>Order #</th><th>Gateway</th><th>Amount</th><th>Status</th><th>Idempotency Key</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td>{p.orderId?.orderNumber || '—'}</td>
                      <td>{p.gateway}</td>
                      <td>{formatPaise(p.amountPaise)}</td>
                      <td><span className={`badge ${statusBadge(p.status)}`}>{p.status}</span></td>
                      <td><small>{p.idempotencyKey}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Commission Ledger ({commissions.length})</h3>
              <table>
                <thead><tr><th>Order #</th><th>Restaurant</th><th>Order Total</th><th>Commission</th><th>Restaurant Payable</th></tr></thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c._id}>
                      <td>{c.orderId?.orderNumber || '—'}</td>
                      <td>{c.restaurantId?.name || '—'}</td>
                      <td>{formatPaise(c.orderTotalPaise)}</td>
                      <td>{c.commissionPercent}% ({formatPaise(c.commissionPaise)})</td>
                      <td><strong>{formatPaise(c.restaurantPayablePaise)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="card">
            <table>
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a._id}>
                    <td><small>{new Date(a.createdAt).toLocaleString()}</small></td>
                    <td>{a.actorId?.name || '—'}<br /><small>{a.actorRole}</small></td>
                    <td><span className="badge blue">{a.action}</span></td>
                    <td>{a.targetType}: <small>{a.targetId}</small></td>
                    <td>{a.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
