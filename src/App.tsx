import { useEffect, useState } from "react";
import { API_BASE_URL } from "./config";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import "./App.css";

type Role = "ADMIN" | "AUDITOR" | "TECHNICIAN";

type Pallet = {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
};

type Location = {
  id: number;
  code: string;
  is_transfer: boolean;
  pallet: Pallet | null;
};

type UserInfo = {
  username: string;
  role: Role;
};

async function api(
  path: string,
  options: RequestInit = {},
) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || data.detail || "Request failed");
  }

  return data;
}

export default function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selected, setSelected] = useState<Location | null>(null);
  const [page, setPage] = useState("warehouse");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [shuttle, setShuttle] = useState<any>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loginForm, setLoginForm] = useState({
    username: "demo_admin",
    password: "ChangeMe12345!",
  });

  const [loadForm, setLoadForm] = useState({
    pallet_number: "",
    barcode: "",
    product_name: "",
    quantity: 1,
    location_code: "",
  });

  const refresh = async () => {
    const map = await api("/warehouse/");
    setLocations(map);
  };

  const loadData = async () => {
    await refresh();

    if (user?.role === "ADMIN" || user?.role === "AUDITOR") {
      setDashboard(await api("/dashboard/"));
    }

    setShuttle(await api("/shuttle/"));

    if (user?.role === "ADMIN") {
      setUsers(await api("/users/"));
    }
  };

  useEffect(() => {
    api("/me/")
      .then(async (u: UserInfo) => {
        setUser(u);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;

    loadData().catch((e) => setError(e.message));

    const timer = window.setInterval(() => {
      refresh().catch((e) => setError(e.message));
    }, 5000);

    return () => window.clearInterval(timer);
  }, [user]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const u = await api("/login/", {
        method: "POST",
        body: JSON.stringify(loginForm),
      });

      setUser(u);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const logout = async () => {
    try {
      await api("/logout/", { method: "POST" });
    } finally {
      setUser(null);
      setLocations([]);
      setDashboard(null);
      setShuttle(null);
      setSelected(null);
    }
  };

  const loadPallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      await api("/load/", {
        method: "POST",
        body: JSON.stringify(loadForm),
      });

      setMessage("Pallet loaded successfully.");
      setLoadForm({
        pallet_number: "",
        barcode: "",
        product_name: "",
        quantity: 1,
        location_code: "",
      });

      await refresh();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const unloadPallet = async (code: string) => {
    if (!confirm(`Unload pallet from ${code}?`)) return;

    try {
      await api("/unload/", {
        method: "POST",
        body: JSON.stringify({ location_code: code }),
      });

      setMessage("Pallet unloaded.");
      setSelected(null);
      await refresh();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!user) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={login}>
          <h1>Warehouse WMS</h1>
          <p>Inventory & Shuttle Management</p>

          {error && <div className="alert error">{error}</div>}

          <label>Username</label>
          <input
            value={loginForm.username}
            onChange={(e) =>
              setLoginForm({ ...loginForm, username: e.target.value })
            }
          />

          <label>Password</label>
          <input
            type="password"
            value={loginForm.password}
            onChange={(e) =>
              setLoginForm({ ...loginForm, password: e.target.value })
            }
          />

          <button type="submit">Sign in</button>
        </form>
      </div>
    );
  }

  const occupied = locations.filter(
    (l) => !l.is_transfer && l.pallet,
  ).length;

  const free = 24 - occupied;

  const canOperate =
    user.role === "ADMIN" || user.role === "TECHNICIAN";

  const canDashboard =
    user.role === "ADMIN" || user.role === "AUDITOR";

  const canAdmin = user.role === "ADMIN";

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Warehouse WMS</h1>
          <small>Warehouse & Shuttle Management</small>
        </div>

        <div className="user-info">
          <span>{user.username}</span>
          <span className="role">{user.role}</span>
          <button className="secondary" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <nav>
        <button
          className={page === "warehouse" ? "active" : ""}
          onClick={() => setPage("warehouse")}
        >
          Warehouse
        </button>

        <button
          className={page === "shuttle" ? "active" : ""}
          onClick={() => setPage("shuttle")}
        >
          Shuttle
        </button>

        {canDashboard && (
          <button
            className={page === "dashboard" ? "active" : ""}
            onClick={() => setPage("dashboard")}
          >
            Dashboard
          </button>
        )}

        {canAdmin && (
          <button
            className={page === "users" ? "active" : ""}
            onClick={() => setPage("users")}
          >
            Users
          </button>
        )}
      </nav>

      <main>
        {error && (
          <div className="alert error">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}

        {message && (
          <div className="alert success">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}

        {page === "warehouse" && (
          <>
            <section className="stats">
              <div className="stat">
                <span>Occupied</span>
                <strong>{occupied}</strong>
              </div>
              <div className="stat">
                <span>Available</span>
                <strong>{free}</strong>
              </div>
              <div className="stat">
                <span>Capacity</span>
                <strong>24</strong>
              </div>
            </section>

            <div className="legend">
              <span className="legend-item">
                <i className="green" /> Free
              </span>
              <span className="legend-item">
                <i className="red" /> Occupied
              </span>
              <span className="legend-item">
                <i className="blue" /> Transfer A1
              </span>
            </div>

            <section className="warehouse-layout">
              <div className="warehouse-grid">
                {locations.map((loc) => (
                  <button
                    key={loc.code}
                    className={`cell ${
                      loc.is_transfer
                        ? "transfer"
                        : loc.pallet
                          ? "occupied"
                          : "free"
                    }`}
                    onClick={() => setSelected(loc)}
                  >
                    <strong>{loc.code}</strong>
                    <small>
                      {loc.is_transfer
                        ? "TRANSFER"
                        : loc.pallet
                          ? "OCCUPIED"
                          : "FREE"}
                    </small>
                  </button>
                ))}
              </div>

              <div className="details">
                <h2>Location Details</h2>

                {!selected && <p>Select a warehouse cell.</p>}

                {selected && (
                  <>
                    <h3>{selected.code}</h3>

                    {selected.is_transfer && (
                      <p>Transfer point A1</p>
                    )}

                    {!selected.is_transfer && !selected.pallet && (
                      <p>This location is empty.</p>
                    )}

                    {selected.pallet && (
                      <div className="pallet-details">
                        <p>
                          <b>Pallet:</b>{" "}
                          {selected.pallet.pallet_number}
                        </p>
                        <p>
                          <b>Barcode:</b>{" "}
                          {selected.pallet.barcode}
                        </p>
                        <p>
                          <b>Product:</b>{" "}
                          {selected.pallet.product_name}
                        </p>
                        <p>
                          <b>Quantity:</b>{" "}
                          {selected.pallet.quantity}
                        </p>

                        {canOperate && (
                          <button
                            className="danger"
                            onClick={() =>
                              unloadPallet(selected.code)
                            }
                          >
                            Unload pallet
                          </button>
                        )}
                      </div>
                    )}

                    {canOperate &&
                      !selected.is_transfer &&
                      !selected.pallet && (
                        <button
                          onClick={() =>
                            setLoadForm({
                              ...loadForm,
                              location_code: selected.code,
                            })
                          }
                        >
                          Load pallet here
                        </button>
                      )}
                  </>
                )}
              </div>
            </section>

            {canOperate && (
              <section className="panel">
                <h2>Load pallet</h2>

                <form className="load-form" onSubmit={loadPallet}>
                  <input
                    placeholder="Pallet number"
                    required
                    value={loadForm.pallet_number}
                    onChange={(e) =>
                      setLoadForm({
                        ...loadForm,
                        pallet_number: e.target.value,
                      })
                    }
                  />

                  <input
                    placeholder="Barcode"
                    required
                    value={loadForm.barcode}
                    onChange={(e) =>
                      setLoadForm({
                        ...loadForm,
                        barcode: e.target.value,
                      })
                    }
                  />

                  <input
                    placeholder="Product name"
                    required
                    value={loadForm.product_name}
                    onChange={(e) =>
                      setLoadForm({
                        ...loadForm,
                        product_name: e.target.value,
                      })
                    }
                  />

                  <input
                    type="number"
                    min="1"
                    required
                    value={loadForm.quantity}
                    onChange={(e) =>
                      setLoadForm({
                        ...loadForm,
                        quantity: Number(e.target.value),
                      })
                    }
                  />

                  <select
                    required
                    value={loadForm.location_code}
                    onChange={(e) =>
                      setLoadForm({
                        ...loadForm,
                        location_code: e.target.value,
                      })
                    }
                  >
                    <option value="">Destination</option>
                    {locations
                      .filter(
                        (l) =>
                          !l.is_transfer &&
                          !l.pallet,
                      )
                      .map((l) => (
                        <option
                          key={l.code}
                          value={l.code}
                        >
                          {l.code}
                        </option>
                      ))}
                  </select>

                  <button type="submit">
                    Load pallet
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {page === "shuttle" && (
          <section className="panel">
            <h2>Shuttle Status</h2>

            {shuttle && (
              <div className="shuttle-card">
                <h3>{shuttle.identifier}</h3>
                <p>Status: {shuttle.status}</p>
                <p>Battery: {shuttle.battery}%</p>
                <div className="battery">
                  <div
                    style={{
                      width: `${shuttle.battery}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {page === "dashboard" && canDashboard && (
          <section className="panel">
            <h2>Occupancy Dashboard</h2>

            <div className="stats">
              <div className="stat">
                <span>Occupied</span>
                <strong>{dashboard?.occupied ?? occupied}</strong>
              </div>
              <div className="stat">
                <span>Free</span>
                <strong>{dashboard?.free ?? free}</strong>
              </div>
            </div>

            <h3>Occupancy History</h3>

            <div className="chart">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={dashboard?.history || []}>
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="occupied" name="Occupied" />
                  <Bar dataKey="free" name="Free" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p>
              Daily snapshots are recorded on the day of a stock
              operation. This MVP does not yet prepopulate seven
              days of reproducible historical data.
            </p>
          </section>
        )}

        {page === "users" && canAdmin && (
          <UserManagement users={users} refreshUsers={() =>
            api("/users/").then(setUsers)
          } />
        )}
      </main>
    </div>
  );
}

function UserManagement({
  users,
  refreshUsers,
}: {
  users: any[];
  refreshUsers: () => void;
}) {
  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "TECHNICIAN",
  });
  const [error, setError] = useState("");

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      await api("/users/", {
        method: "POST",
        body: JSON.stringify(form),
      });

      setForm({
        username: "",
        password: "",
        role: "TECHNICIAN",
      });

      refreshUsers();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const remove = async (username: string) => {
    if (!confirm(`Remove ${username}?`)) return;

    try {
      await api(`/users/${encodeURIComponent(username)}/`, {
        method: "DELETE",
      });
      refreshUsers();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <section className="panel">
      <h2>User Management</h2>

      {error && <div className="alert error">{error}</div>}

      <form className="load-form" onSubmit={create}>
        <input
          placeholder="Username"
          required
          value={form.username}
          onChange={(e) =>
            setForm({ ...form, username: e.target.value })
          }
        />

        <input
          type="password"
          placeholder="Password (12+ characters)"
          required
          value={form.password}
          onChange={(e) =>
            setForm({ ...form, password: e.target.value })
          }
        />

        <select
          value={form.role}
          onChange={(e) =>
            setForm({ ...form, role: e.target.value })
          }
        >
          <option value="ADMIN">Admin</option>
          <option value="TECHNICIAN">Technician</option>
          <option value="AUDITOR">Auditor</option>
        </select>

        <button type="submit">Create user</button>
      </form>

      <div className="user-list">
        {users.map((u) => (
          <div key={u.username} className="user-row">
            <span>{u.username}</span>
            <span>{u.role}</span>
            <button
              className="danger"
              onClick={() => remove(u.username)}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}