import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const PAGE_SIZE = 10;
const COLORS = ["#4caf50", "#f44336"];

const computeSha256 = async (file) => {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
};

export default function App() {
  const [movements, setMovements] = useState([]);
  const [filters, setFilters] = useState({ from: "", to: "", type: "ALL", warehouse: "ALL" });
  const [page, setPage] = useState(0);
  const [file, setFile] = useState(null);
  const [sha, setSha] = useState("");
  const [hashStatus, setHashStatus] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadRecords, setUploadRecords] = useState([]);
  const [error, setError] = useState("");

  const warehouses = useMemo(() => {
    const list = Array.from(new Set(movements.map((move) => move.warehouse || "Unknown")));
    return ["ALL", ...list.sort()];
  }, [movements]);

  useEffect(() => {
    fetchMovements();
  }, []);

  const fetchMovements = async (params = {}) => {
    try {
      setError("");
      const response = await axios.get("http://localhost:8080/api/movements", { params });
      setMovements(response.data);
      setPage(0);
    } catch (err) {
      setError("Unable to load movement data. Check backend status.");
    }
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    if (!filters.from || !filters.to) {
      setError("Please select both From and To dates before filtering.");
      return;
    }
    setError("");
    const params = {};
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.type && filters.type !== "ALL") params.type = filters.type;
    if (filters.warehouse && filters.warehouse !== "ALL") params.warehouse = filters.warehouse;
    fetchMovements(params);
  };

  const handleFileChange = async (event) => {
    const selected = event.target.files[0];
    setFile(selected || null);
    setSha("");
    setHashStatus("");
    setUploadMessage("");
    setUploadRecords([]);
    setError("");

    if (!selected) {
      return;
    }

    try {
      setHashStatus("Computing SHA-256 digest...");
      const digest = await computeSha256(selected);
      setSha(digest);
      setHashStatus("SHA-256 digest computed.");
    } catch (err) {
      setHashStatus("");
      setError("Unable to compute SHA-256 digest for the selected file.");
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError("Please select a JSON file to upload.");
      return;
    }
    if (!sha) {
      setError("SHA-256 digest has not been computed.");
      return;
    }

    setError("");
    setHashStatus("Uploading file and validating hash...");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("sha", sha);

    try {
      const response = await axios.post("http://localhost:8080/api/verify-file", formData);
      setUploadRecords(response.data);
      setUploadMessage(`Upload succeeded: ${response.data.length} records validated and stored.`);
      setHashStatus("SHA-256 validation passed.");
      setFile(null);
      setSha("");
      fetchMovements(filters.from && filters.to ? {
        from: filters.from,
        to: filters.to,
        ...(filters.type !== "ALL" ? { type: filters.type } : {}),
        ...(filters.warehouse !== "ALL" ? { warehouse: filters.warehouse } : {}),
      } : {});
    } catch (err) {
      setUploadMessage("");
      setHashStatus("SHA-256 validation failed.");
      setError(err.response?.data || "Upload failed. Verify the file content and SHA digest.");
    }
  };

  const pieData = useMemo(() => {
    const totals = movements.reduce(
      (acc, move) => {
        if (move.movementType === "IN") acc.IN += move.quantity || 0;
        if (move.movementType === "OUT") acc.OUT += move.quantity || 0;
        return acc;
      },
      { IN: 0, OUT: 0 }
    );
    return [
      { name: "IN", value: totals.IN },
      { name: "OUT", value: totals.OUT },
    ];
  }, [movements]);

  const timeSeriesData = useMemo(() => {
    const bucketMap = new Map();
    movements.forEach((move) => {
      const dateKey = move.timestamp?.slice(0, 10) || "";
      if (!dateKey) return;
      const stats = bucketMap.get(dateKey) || { date: dateKey, IN: 0, OUT: 0 };
      if (move.movementType === "IN") stats.IN += move.quantity || 0;
      if (move.movementType === "OUT") stats.OUT += move.quantity || 0;
      bucketMap.set(dateKey, stats);
    });
    return Array.from(bucketMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [movements]);

  const pageCount = Math.max(1, Math.ceil(movements.length / PAGE_SIZE));
  const currentRows = movements.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div style={{ padding: 24, fontFamily: "Arial, sans-serif", maxWidth: 1200, margin: "0 auto" }}>
      <h1>Inventory Movement Dashboard</h1>

      <section style={{ marginBottom: 24, padding: 20, border: "1px solid #ddd", borderRadius: 8, background: "#fafafa" }}>
        <h2>Upload JSON + SHA Validation</h2>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 300px" }}>
            <input type="file" accept="application/json" onChange={handleFileChange} />
          </div>
          <div style={{ flex: "1 1 100%" }}>
            <button onClick={handleUpload} style={{ padding: "10px 18px", cursor: "pointer" }}>
              Upload and Verify
            </button>
          </div>
        </div>
        {sha && (
          <div style={{ marginTop: 12 }}>
            <strong>SHA-256:</strong> <code style={{ wordBreak: "break-all" }}>{sha}</code>
          </div>
        )}
        {hashStatus && <div style={{ marginTop: 8 }}>{hashStatus}</div>}
        {uploadMessage && <div style={{ marginTop: 8, color: "green" }}>{uploadMessage}</div>}
      </section>

      <section style={{ marginBottom: 24, padding: 20, border: "1px solid #ddd", borderRadius: 8 }}>
        <h2>Filters</h2>
        <form onSubmit={handleFilterSubmit} style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label>
            From
            <input
              type="date"
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              required
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              required
            />
          </label>
          <label>
            Movement Type
            <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="ALL">All</option>
              <option value="IN">IN</option>
              <option value="OUT">OUT</option>
            </select>
          </label>
          <label>
            Warehouse
            <select value={filters.warehouse} onChange={(e) => setFilters({ ...filters, warehouse: e.target.value })}>
              {warehouses.map((warehouse) => (
                <option key={warehouse} value={warehouse}>
                  {warehouse}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
            <button type="submit" style={{ padding: "10px 18px", cursor: "pointer" }}>
              Apply Filters
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters({ from: "", to: "", type: "ALL", warehouse: "ALL" });
                setError("");
                fetchMovements();
              }}
              style={{ padding: "10px 18px", cursor: "pointer" }}
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {error && <div style={{ marginBottom: 24, color: "#c62828" }}>{error}</div>}

      <section style={{ marginBottom: 24, padding: 20, border: "1px solid #ddd", borderRadius: 8, background: "#fafafa" }}>
        <h2>Charts</h2>
        <div style={{ display: "grid", gap: 24, gridTemplateColumns: "1fr 1fr", minHeight: 320 }}>
          <div style={{ minHeight: 320, background: "#fff", padding: 16, borderRadius: 8, border: "1px solid #eee" }}>
            <h3>IN vs OUT Quantity</h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={4}>
                  {pieData.map((entry, index) => (
                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={{ minHeight: 320, background: "#fff", padding: 16, borderRadius: 8, border: "1px solid #eee" }}>
            <h3>Daily Quantity Trend</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={timeSeriesData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="IN" stroke="#4caf50" activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="OUT" stroke="#f44336" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section style={{ padding: 20, border: "1px solid #ddd", borderRadius: 8 }}>
        <h2>Stock Movements</h2>
        <div style={{ marginBottom: 12 }}>Showing {movements.length} record(s).</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #ddd" }}>Date / Time</th>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #ddd" }}>SKU</th>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #ddd" }}>Type</th>
                <th style={{ textAlign: "right", padding: 10, borderBottom: "1px solid #ddd" }}>Quantity</th>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #ddd" }}>Warehouse</th>
              </tr>
            </thead>
            <tbody>
              {currentRows.map((movement) => (
                <tr key={movement.id}>
                  <td style={{ padding: 10, borderBottom: "1px solid #f0f0f0" }}>{new Date(movement.timestamp).toLocaleString()}</td>
                  <td style={{ padding: 10, borderBottom: "1px solid #f0f0f0" }}>{movement.sku}</td>
                  <td style={{ padding: 10, borderBottom: "1px solid #f0f0f0" }}>{movement.movementType}</td>
                  <td style={{ padding: 10, textAlign: "right", borderBottom: "1px solid #f0f0f0" }}>{movement.quantity}</td>
                  <td style={{ padding: 10, borderBottom: "1px solid #f0f0f0" }}>{movement.warehouse || "N/A"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
          <div>
            Page {page + 1} of {pageCount}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setPage((prev) => Math.max(prev - 1, 0))}
              disabled={page === 0}
              style={{ padding: "8px 12px", cursor: page === 0 ? "not-allowed" : "pointer" }}
            >
              Previous
            </button>
            <button
              onClick={() => setPage((prev) => Math.min(prev + 1, pageCount - 1))}
              disabled={page >= pageCount - 1}
              style={{ padding: "8px 12px", cursor: page >= pageCount - 1 ? "not-allowed" : "pointer" }}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {uploadRecords.length > 0 && (
        <section style={{ marginTop: 24, padding: 20, border: "1px solid #ddd", borderRadius: 8, background: "#f4fffb" }}>
          <h2>Parsed JSON Preview</h2>
          <div>First {Math.min(5, uploadRecords.length)} records from the validated upload:</div>
          <pre style={{ overflowX: "auto", marginTop: 12, background: "#fff", padding: 12, borderRadius: 6, border: "1px solid #e0e0e0" }}>
            {JSON.stringify(uploadRecords.slice(0, 5), null, 2)}
          </pre>
        </section>
      )}
    </div>
  );
}
