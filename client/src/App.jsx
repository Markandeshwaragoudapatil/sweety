import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useLocation } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const api = axios.create({ baseURL: API_URL });

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const DEFAULT_SLOTS = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];

const emptyForm = () => ({
  reading_date: today(),
  time_slot: "",
  value: "",
});


function TrendChart({ data }) {
  const points = data.filter((item) => item.average !== null);
  if (!points.length) return <p className="py-16 text-center text-sm text-slate-400">No readings available for this period.</p>;
  const values = points.map((item) => item.average);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const coordinates = points.map((item, index) => ({
    ...item,
    x: points.length === 1 ? 320 : 42 + (index * 556) / (points.length - 1),
    y: 188 - ((item.average - min) / range) * 145
  }));
  return <div>
    <svg viewBox="0 0 640 220" role="img" aria-label="Daily average glucose trend" className="h-64 w-full overflow-visible">
      {[40, 90, 140, 190].map((y) => <line key={y} x1="38" y1={y} x2="610" y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />)}
      <polyline points={coordinates.map((point) => point.x + "," + point.y).join(" ")} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {coordinates.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="4" fill="#2563eb"><title>{point.date}: {point.average} mg/dl</title></circle>)}
      <text x="40" y="15" fontSize="11" fill="#64748b">{max} mg/dl</text>
      <text x="40" y="210" fontSize="11" fill="#64748b">{min} mg/dl</text>
    </svg>
    <div className="flex justify-between px-2 text-[10px] text-slate-400"><span>{points[0].date}</span><span>{points[points.length - 1].date}</span></div>
  </div>;
}

function SlotComparisonChart({ data }) {
  const max = Math.max(1, ...data.map((item) => item.average || 0));
  return <div className="space-y-4 py-2">{data.map((item) => <div key={item.timeSlot}>
    <div className="mb-1 flex justify-between gap-3 text-xs"><span className="font-medium text-slate-700">{item.timeSlot}</span><span className="text-slate-500">{item.count ? item.average + " mg/dl · " + item.count + " readings" : "No readings"}</span></div>
    <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600" style={{ width: (item.average ? item.average / max * 100 : 0) + "%" }} /></div>
  </div>)}</div>;
}

function ConsistencyChart({ data }) {
  const max = Math.max(4, ...data.map((item) => item.readingCount));
  return <div className="overflow-x-auto pb-2"><div className="flex h-48 min-w-max items-end gap-1 border-b border-slate-200 px-1">
    {data.map((item) => <div key={item.date} className="flex h-full w-5 flex-col items-center justify-end gap-1">
      <span className="text-[9px] text-slate-500">{item.readingCount || ""}</span>
      <div title={item.date + ": " + item.readingCount + " readings"} className="w-full rounded-t bg-violet-500" style={{ height: Math.max(item.readingCount ? 5 : 0, item.readingCount / max * 145) + "px" }} />
      <span className="text-[8px] text-slate-400">{item.date.slice(-2)}</span>
    </div>)}
  </div></div>;
}

function App() {
  const location = useLocation();
  const isAnalyticsPage = location.pathname === "/analytics";
  const [token, setToken] = useState(() => localStorage.getItem("sweety_token"));
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [selectedDate, setSelectedDate] = useState(today());
  const [readings, setReadings] = useState([]);
  const [availableSlots] = useState(DEFAULT_SLOTS);
  const [analytics, setAnalytics] = useState(null);
  const [summary, setSummary] = useState({ highest: null, lowest: null, average: null, count: 0 });
  const [reportType, setReportType] = useState("daily");
  const [periodStartDate, setPeriodStartDate] = useState(() => today().slice(0, 8) + "01");
  const [periodEndDate, setPeriodEndDate] = useState(today());
  const [reportTimeSlot, setReportTimeSlot] = useState("");
  const [reportLimit, setReportLimit] = useState(3);
  const [showMoreCount, setShowMoreCount] = useState(5);
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const authHeaders = useMemo(() => token ? { Authorization: `Bearer ${token}` } : {}, [token]);

  const logout = useCallback(() => {
    localStorage.removeItem("sweety_token");
    setToken(null);
    setUser(null);
    setReadings([]);
    setSummary({ highest: null, lowest: null, average: null, count: 0 });
  }, []);

  useEffect(() => {
    if (!token) return;
    api.get("/auth/me", { headers: authHeaders })
      .then((response) => setUser(response.data.user))
      .catch(() => logout());
  }, [token, authHeaders, logout]);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      let reportEndpoint = "/reports/daily";
      let reportParams = { date: selectedDate, limit: reportLimit, timeSlot: reportTimeSlot || undefined };
      let analyticsStart = selectedDate;
      let analyticsEnd = selectedDate;
      if (reportType === "month-to-date") {
        reportEndpoint = "/reports/month-to-date";
        analyticsStart = selectedDate.slice(0, 7) + "-01";
      } else if (reportType === "monthly") {
        reportEndpoint = "/reports/previous-month";
        const selected = new Date(selectedDate + "T00:00:00");
        const first = new Date(selected.getFullYear(), selected.getMonth() - 1, 1);
        const last = new Date(selected.getFullYear(), selected.getMonth(), 0);
        const format = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        analyticsStart = format(first);
        analyticsEnd = format(last);
      } else if (reportType === "custom") {
        reportEndpoint = "/reports/custom";
        reportParams = { startDate: periodStartDate, endDate: periodEndDate, limit: reportLimit, timeSlot: reportTimeSlot || undefined };
        analyticsStart = periodStartDate;
        analyticsEnd = periodEndDate;
      }
      const [reportResponse, analyticsResponse] = await Promise.all([
        api.get(reportEndpoint, { params: reportParams, headers: authHeaders }),
        api.get("/reports/analytics", { params: { startDate: analyticsStart, endDate: analyticsEnd, timeSlot: reportTimeSlot || undefined }, headers: authHeaders }).catch(() => null),
      ]);
      setReadings(reportResponse.data.readings || []);
      setSummary(reportResponse.data.summary || { highest: null, lowest: null, average: null, count: 0 });
      setAnalytics(analyticsResponse?.data || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load your glucose data.");
    } finally {
      setLoading(false);
    }
  }, [token, selectedDate, reportType, authHeaders, periodStartDate, periodEndDate, reportTimeSlot, reportLimit]);

  useEffect(() => {
    if (!token || !user) return undefined;

    // Schedule the dashboard request after the effect finishes. This avoids
    // starting a state update synchronously inside the effect body.
    const timeoutId = window.setTimeout(() => {
      loadDashboard();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [token, user, loadDashboard]);

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const payload = authMode === "login"
        ? { email: authForm.email, password: authForm.password }
        : authForm;
      const response = await api.post(endpoint, payload);
      localStorage.setItem("sweety_token", response.data.token);
      setToken(response.data.token);
      setUser(response.data.user);
      setAuthForm({ name: "", email: "", password: "" });
    } catch (requestError) {
      setAuthError(requestError.response?.data?.message || "Authentication failed. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  };

  const resetReadingForm = () => {
    setForm(emptyForm());
    setEditingId(null);
  };

  const handleReadingSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      const payload = { ...form, value: Number(form.value) };
      if (editingId) {
        await api.put(`/readings/${editingId}`, payload, { headers: authHeaders });
        setMessage("Reading updated successfully.");
      } else {
        await api.post("/readings", payload, { headers: authHeaders });
        setMessage("Reading added successfully.");
      }
      resetReadingForm();
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save reading.");
    }
  };

  const editReading = (reading) => {
    setEditingId(reading.id);
    setForm({
      reading_date: reading.reading_date,
      time_slot: reading.time_slot,
      value: String(reading.value),
    });
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteReading = async (id) => {
    if (!window.confirm("Delete this glucose reading?")) return;
    setMessage("");
    setError("");
    try {
      await api.delete(`/readings/${id}`, { headers: authHeaders });
      setMessage("Reading deleted successfully.");
      if (editingId === id) resetReadingForm();
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to delete reading.");
    }
  };

  if (!token || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-violet-50 px-4 py-10 flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white shadow-lg shadow-blue-200">S</div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sweety</h1>
            <p className="mt-1 text-sm text-slate-500">Your personal blood glucose tracker</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60">
            <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
              <button type="button" onClick={() => { setAuthMode("login"); setAuthError(""); }} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${authMode === "login" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>Login</button>
              <button type="button" onClick={() => { setAuthMode("register"); setAuthError(""); }} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${authMode === "register" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>Create account</button>
            </div>
            <h2 className="text-xl font-bold text-slate-900">{authMode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p className="mt-1 mb-5 text-sm text-slate-500">{authMode === "login" ? "Log in to view your readings." : "Start tracking your glucose readings."}</p>
            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && <div><label className="field-label">Full name</label><input className="field" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} placeholder="Your name" required maxLength={100} /></div>}
              <div><label className="field-label">Email address</label><input className="field" type="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com" required /></div>
              <div><label className="field-label">Password</label><input className="field" type="password" minLength={8} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="At least 8 characters" required /></div>
              {authError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{authError}</p>}
              <button className="primary-button w-full" disabled={authLoading}>{authLoading ? "Please wait..." : authMode === "login" ? "Login" : "Create account"}</button>
            </form>
          </div>
          <p className="mt-5 text-center text-xs text-slate-400">Keep track. Understand your trends. Take care.</p>
        </div>
      </div>
    );
  }

  const reportLabels = {
    daily: "Daily",
    "month-to-date": "Month-to-date",
    monthly: "Monthly",
    custom: "Custom period",
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-bold text-white">S</div>
            <div><h1 className="text-xl font-bold text-slate-900">Sweety</h1><p className="text-xs text-slate-500">Blood Glucose Tracker</p></div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className={`text-sm font-semibold ${!isAnalyticsPage ? "text-blue-700" : "text-slate-500 hover:text-slate-800"}`}>Dashboard</Link>
            <Link to="/analytics" className={`text-sm font-semibold ${isAnalyticsPage ? "text-blue-700" : "text-slate-500 hover:text-slate-800"}`}>Advanced Analytics</Link>
            <span className="hidden text-sm text-slate-600 sm:inline">Hi, {user.name}</span>
            <button onClick={logout} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Logout</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {isAnalyticsPage ? (
          <section className="space-y-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-semibold text-blue-600">DATA-DRIVEN OVERVIEW</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Glucose Analytics</h2>
                <p className="mt-1 text-sm text-slate-500">Explore trends, time-slot comparisons and recording consistency.</p>
                <p className="mt-2 text-xs text-slate-500">Showing: {reportLabels[reportType]} · {reportType === "daily" ? selectedDate : reportType === "month-to-date" ? selectedDate.slice(0, 7) + "-01 to " + selectedDate : reportType === "monthly" ? "Previous calendar month" : periodStartDate + " to " + periodEndDate}</p>
              </div>
              <div className="w-full sm:w-48"><label className="field-label">Selected date</label><input className="field" type="date" max={today()} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} /></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap gap-2">
                {Object.entries(reportLabels).map(([key, label]) => <button key={key} type="button" onClick={() => setReportType(key)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${reportType === key ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{label}</button>)}
              </div>
              {reportType === "custom" && <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><label className="field-label">From date</label><input className="field" type="date" max={today()} value={periodStartDate} onChange={(e) => setPeriodStartDate(e.target.value)} /></div>
                <div><label className="field-label">To date</label><input className="field" type="date" max={today()} value={periodEndDate} onChange={(e) => setPeriodEndDate(e.target.value)} /></div>
              </div>}
              <div className="mt-3 max-w-sm"><label className="field-label">Filter by time slot</label><select className="field" value={reportTimeSlot} onChange={(e) => setReportTimeSlot(e.target.value)}><option value="">All time slots</option>{availableSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}</select></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/" className="secondary-button">← Back to dashboard</Link>
            </div>
        <section className="space-y-5">
          <div>
            <p className="text-sm font-semibold text-blue-600">DATA-DRIVEN OVERVIEW</p>
            <h3 className="mt-1 text-2xl font-bold text-slate-900">Glucose Analytics</h3>
            <p className="mt-1 text-sm text-slate-500">Trends, time-slot comparisons and recording consistency for the selected report period.</p>
          </div>
          {!analytics || loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Preparing analytics...</div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Days recorded</p><p className="mt-1 text-2xl font-bold text-blue-700">{analytics.overview.daysRecorded}/{analytics.period.days}</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Days without readings</p><p className="mt-1 text-2xl font-bold text-violet-700">{analytics.overview.daysWithoutReadings}</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Average glucose</p><p className="mt-1 text-2xl font-bold text-slate-900">{analytics.overview.average ?? "--"} <span className="text-xs font-medium text-slate-400">mg/dl</span></p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Average change vs previous period</p><p className="mt-1 text-2xl font-bold text-slate-900">{analytics.periodComparison.averageDifference === null ? "--" : (analytics.periodComparison.averageDifference > 0 ? "+" : "") + analytics.periodComparison.averageDifference} <span className="text-xs font-medium text-slate-400">mg/dl</span></p></div>
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h4 className="font-bold text-slate-900">Glucose trend</h4><p className="mb-4 text-xs text-slate-500">Daily average across the selected period</p>
                  <TrendChart data={analytics.dailyTrend} />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h4 className="font-bold text-slate-900">Time-slot comparison</h4><p className="mb-4 text-xs text-slate-500">Average glucose by required reading slot</p>
                  <SlotComparisonChart data={analytics.slotComparison} />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h4 className="font-bold text-slate-900">Recording consistency</h4><p className="mb-4 text-xs text-slate-500">Number of readings recorded each day</p>
                <ConsistencyChart data={analytics.recordingConsistency} />
              </div>
              <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
                <h4 className="font-bold text-slate-900">Insights from this period</h4>
                {analytics.insights.length ? <ul className="mt-3 space-y-2">{analytics.insights.map((insight, index) => <li key={index} className="flex gap-2 text-sm text-slate-700"><span className="font-bold text-blue-600">•</span><span>{insight}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Add readings to generate insights.</p>}
                <p className="mt-4 text-xs text-slate-500">These are descriptive summaries of recorded data, not medical advice or diagnostic conclusions.</p>
              </div>
            </>
          )}
        </section>
          </section>
        ) : (
          <>
        <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div><p className="text-sm font-semibold text-blue-600">YOUR HEALTH OVERVIEW</p><h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Dashboard</h2><p className="mt-1 text-sm text-slate-500">Record and review your blood glucose readings.</p></div>
          <div className="w-full sm:w-48"><label className="field-label">Selected date</label><input className="field" type="date" max={today()} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} /></div>
        </section>

        {(message || error) && <div className={`rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{error || message}</div>}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Highest reading", value: summary.highest, tone: "text-rose-600", bg: "bg-rose-50", icon: "↑" },
            { label: "Lowest reading", value: summary.lowest, tone: "text-emerald-600", bg: "bg-emerald-50", icon: "↓" },
            { label: "Average reading", value: summary.average, tone: "text-blue-600", bg: "bg-blue-50", icon: "≈" },
            { label: "Total readings", value: summary.count, tone: "text-violet-600", bg: "bg-violet-50", icon: "#" },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className={`mb-4 flex h-9 w-9 items-center justify-center rounded-xl text-lg font-bold ${item.bg} ${item.tone}`}>{item.icon}</div>
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.tone}`}>{item.value ?? "--"} <span className="text-xs font-medium text-slate-400">{item.label === "Total readings" ? "" : "mg/dl"}</span></p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5"><h3 className="text-lg font-bold text-slate-900">{editingId ? "Edit reading" : "Add a reading"}</h3><p className="mt-1 text-sm text-slate-500">Enter a glucose value between 40 and 600 mg/dl.</p></div>
            <form onSubmit={handleReadingSubmit} className="space-y-4">
              <div><label className="field-label">Date</label><input className="field" type="date" max={today()} required value={form.reading_date} onChange={(e) => setForm({ ...form, reading_date: e.target.value })} /></div>
              <div>
                <label className="field-label">Time slot</label>
                <select className="field" required value={form.time_slot} onChange={(e) => setForm({ ...form, time_slot: e.target.value })}>
                  <option value="" disabled>Select a time slot</option>
                  {availableSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                </select>
                            </div>
              <div><label className="field-label">Glucose value (mg/dl)</label><input className="field" type="number" min="40" max="600" step="1" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="Enter value" /></div>
              <div className="flex gap-2 pt-1"><button className="primary-button flex-1">{editingId ? "Save changes" : "Add reading"}</button>{editingId && <button type="button" onClick={resetReadingForm} className="secondary-button">Cancel</button>}</div>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div><h3 className="text-lg font-bold text-slate-900">Reports</h3><p className="text-sm text-slate-500">Filter readings and analyse your selected period.</p></div>
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {Object.entries(reportLabels).map(([key, label]) => <button key={key} onClick={() => { setReportType(key); setReportLimit(3); }} className={`rounded-lg px-3 py-2 text-xs font-semibold ${reportType === key ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>{label}</button>)}
              </div>
            </div>
            {reportType === "custom" && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div><label className="field-label">From date</label><input className="field" type="date" max={today()} value={periodStartDate} onChange={(e) => { setPeriodStartDate(e.target.value); setReportLimit(3); }} /></div>
                <div><label className="field-label">To date</label><input className="field" type="date" max={today()} value={periodEndDate} onChange={(e) => { setPeriodEndDate(e.target.value); setReportLimit(3); }} /></div>
              </div>
            )}
            <div className="mb-4">
              <label className="field-label">Filter by time slot</label>
              <select className="field" value={reportTimeSlot} onChange={(e) => { setReportTimeSlot(e.target.value); setReportLimit(3); }}>
                <option value="">All time slots</option>
                {availableSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </select>
            </div>
            <div className="rounded-xl bg-blue-50 p-4">
              <p className="text-sm font-semibold text-blue-900">{reportLabels[reportType]} report</p>
              <p className="mt-1 text-xs text-blue-700">{reportType === "daily" ? selectedDate : reportType === "month-to-date" ? selectedDate.slice(0, 7) + "-01 to " + selectedDate : reportType === "monthly" ? "Whole previous calendar month" : periodStartDate + " to " + periodEndDate}</p>
              {reportTimeSlot && <p className="mt-1 text-xs text-blue-700">Time slot: {reportTimeSlot}</p>}
            </div>
            <div className="mt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-700">Readings ({summary.count} total)</h4>
                <label className="flex items-center gap-2 text-xs text-slate-500">Show more
                  <input className="field w-20 py-2" type="number" min="1" max="100" value={showMoreCount} onChange={(e) => setShowMoreCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} />
                </label>
              </div>
              {loading ? <p className="py-8 text-center text-sm text-slate-400">Loading readings...</p> : readings.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center"><p className="font-medium text-slate-600">No readings found</p><p className="mt-1 text-sm text-slate-400">Try another date range or time slot.</p></div> : <div className="space-y-2">{readings.map((reading) => <div key={reading.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{reading.time_slot}</p><p className="text-xs text-slate-400">{reading.reading_date}</p></div><div className="flex shrink-0 items-center gap-3"><p className="font-bold text-slate-900">{reading.value} <span className="text-xs font-medium text-slate-400">mg/dl</span></p><button onClick={() => editReading(reading)} className="text-xs font-semibold text-blue-600 hover:text-blue-800">Edit</button><button onClick={() => deleteReading(reading.id)} className="text-xs font-semibold text-rose-600 hover:text-rose-800">Delete</button></div></div>)}</div>}
              {readings.length < summary.count && <button type="button" className="secondary-button mt-3 w-full" onClick={() => setReportLimit((current) => Math.min(current + showMoreCount, 500))}>Show {Math.min(showMoreCount, summary.count - readings.length)} more readings</button>}
            </div>
          </div>
        </section>

          </>
        )}
        <p className="pb-4 text-center text-xs text-slate-400">Sweety stores your readings privately under your account.</p>
      </main>
    </div>
  );
}

export default App;
