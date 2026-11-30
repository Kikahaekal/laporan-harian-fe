import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router";
import {
  History,
  Search,
  RotateCcw,
  Eye,
  X,
  AlertCircle,
  ShieldCheck,
  Filter,
} from "lucide-react";
import apiBe from "../../lib/axiosBe";
import { useAuth } from "../../context/AuthContext";
import { Pagination } from "../../components/Pagination";
import { TableRowsSkeleton } from "../../components/TableSkeleton";

interface ActivityLogRow {
  id: number;
  user_id: number | null;
  user_name: string | null;
  role: string | null;
  sales_type: string | null;
  action: string;
  subject_type: string;
  subject_id: number | null;
  outlet_id: number | null;
  summary: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  user?: {
    id: number;
    name: string;
    email?: string;
    role?: string;
    sales_type?: string | null;
  } | null;
  outlet?: {
    id: number;
    code: string;
    name: string;
  } | null;
}

interface FilterUserOption {
  id: number;
  name: string;
  role: string;
  sales_type: string | null;
}

interface ActivityLogResponse {
  data: ActivityLogRow[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  retention_days?: number;
  migration_pending?: boolean;
  message?: string;
  filter_options?: {
    users: FilterUserOption[];
    actions: string[];
    subject_types: string[];
  };
}

const ACTION_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  create: { label: "Tambah", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  update: { label: "Ubah", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  delete: { label: "Hapus", cls: "bg-red-50 text-red-700 border-red-200" },
  cancel: { label: "Batal", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  void: { label: "Void", cls: "bg-red-50 text-red-700 border-red-200" },
  dropping: { label: "Dropping", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  invoice: { label: "Invoice", cls: "bg-teal-50 text-teal-700 border-teal-200" },
  remittance: { label: "Setoran", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  closed_photo: { label: "Toko Tutup", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  transfer: { label: "Transfer", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  login: { label: "Login", cls: "bg-slate-100 text-slate-700 border-slate-200" },
};

function fmtDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
}

function formatRoleLabel(role?: string | null, salesType?: string | null): string {
  if (!role) return "Sistem";
  if (role === "admin") return "Admin";
  if (salesType === "delivery") return "Kurir";
  if (salesType === "supervisor") return "Supervisor";
  return "Sales TO";
}

export default function Riwayat() {
  const { isAdmin } = useAuth();

  const [rows, setRows] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [totalItems, setTotalItems] = useState(0);
  const [retentionDays, setRetentionDays] = useState(90);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  const [userOptions, setUserOptions] = useState<FilterUserOption[]>([]);
  const [actionOptions, setActionOptions] = useState<string[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [userIdFilter, setUserIdFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedLog, setSelectedLog] = useState<ActivityLogRow | null>(null);

  const fetchLogs = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        setError(null);

        const params: Record<string, string | number> = {
          page,
          per_page: 25,
        };
        if (fromDate) params.from = fromDate;
        if (toDate) params.to = toDate;
        if (userIdFilter) params.user_id = userIdFilter;
        if (actionFilter) params.action = actionFilter;
        if (subjectFilter) params.subject_type = subjectFilter;
        if (searchQuery.trim()) params.q = searchQuery.trim();

        const res = await apiBe.get<ActivityLogResponse>("/api/web/activity-logs", {
          params,
        });

        const payload = res.data;
        setRows(payload.data || []);
        setCurrentPage(payload.current_page || page);
        setLastPage(payload.last_page || 1);
        setPerPage(payload.per_page || 25);
        setTotalItems(payload.total || 0);
        setMigrationNotice(
          payload.migration_pending
            ? payload.message ||
                "Tabel activity_logs belum dimigrasi. Buka menu Developer lalu jalankan php artisan migrate."
            : null
        );
        if (payload.retention_days) {
          setRetentionDays(payload.retention_days);
        }
        if (payload.filter_options) {
          setUserOptions(payload.filter_options.users || []);
          setActionOptions(payload.filter_options.actions || []);
          setSubjectOptions(payload.filter_options.subject_types || []);
        }
      } catch (err: any) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Gagal memuat riwayat aktivitas.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [fromDate, toDate, userIdFilter, actionFilter, subjectFilter, searchQuery]
  );

  useEffect(() => {
    if (isAdmin) {
      fetchLogs(1);
    }
  }, [isAdmin, fetchLogs]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const handleResetFilters = () => {
    setFromDate("");
    setToDate("");
    setUserIdFilter("");
    setActionFilter("");
    setSubjectFilter("");
    setSearchInput("");
    setSearchQuery("");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 shrink-0">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-800">
              Riwayat Aktivitas Sistem
            </h2>
            <p className="text-sm text-gray-500">
              Audit jejak input, perubahan, penghapusan, dropping, invoice, dan
              setoran lintas Web &amp; Mobile.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 self-start sm:self-center">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Khusus Admin • Retensi {retentionDays} hari (3 bulan)</span>
        </div>
      </div>

      {migrationNotice && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold">Migrasi Database Belum Dijalankan</p>
            <p>{migrationNotice}</p>
          </div>
        </div>
      )}

      {/* Filter Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Filter className="w-4 h-4 text-gray-400" />
            <span>Filter Riwayat</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Pengguna
            </label>
            <select
              value={userIdFilter}
              onChange={(e) => setUserIdFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Semua Pengguna</option>
              {userOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({formatRoleLabel(u.role, u.sales_type)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Aksi
            </label>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Semua Aksi</option>
              {actionOptions.map((act) => (
                <option key={act} value={act}>
                  {ACTION_BADGE_MAP[act]?.label ?? act} ({act})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Tipe Data
            </label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Semua Tipe</option>
              {subjectOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Kata Kunci
            </label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Nota, toko, ringkasan..."
                  className="w-full pl-8 pr-2.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors shrink-0"
              >
                Cari
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Pelaku</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold">Objek &amp; Outlet</th>
                <th className="px-4 py-3 font-semibold">Ringkasan</th>
                <th className="px-4 py-3 font-semibold text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <TableRowsSkeleton rows={8} cols={6} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    Belum ada log aktivitas yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((log) => {
                  const badge = ACTION_BADGE_MAP[log.action] ?? {
                    label: log.action,
                    cls: "bg-gray-100 text-gray-700 border-gray-200",
                  };
                  const actorName = log.user?.name || log.user_name || "Sistem";
                  const roleLabel = formatRoleLabel(
                    log.user?.role ?? log.role,
                    log.user?.sales_type ?? log.sales_type
                  );
                  return (
                    <tr key={log.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">
                        <div>{fmtDateTime(log.created_at)}</div>
                        {log.ip_address && (
                          <div className="text-[11px] text-gray-400">
                            IP: {log.ip_address}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-800">{actorName}</div>
                        <div className="text-xs text-gray-500">{roleLabel}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-gray-700">
                          {log.subject_type}
                          {log.subject_id ? ` #${log.subject_id}` : ""}
                        </div>
                        {log.outlet ? (
                          <div className="text-xs text-gray-500">
                            {log.outlet.code} • {log.outlet.name}
                          </div>
                        ) : log.outlet_id ? (
                          <div className="text-xs text-gray-400">
                            Outlet #{log.outlet_id}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-gray-700 max-w-md">
                        <p className="line-clamp-2">{log.summary}</p>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Diff</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={lastPage}
          onPageChange={(page) => fetchLogs(page)}
          totalItems={totalItems}
          itemsPerPage={perPage}
        />
      </div>

      {/* Modal Detail Diff */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-bold text-gray-800">
                  Detail Log #{selectedLog.id} — {selectedLog.subject_type}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {fmtDateTime(selectedLog.created_at)} •{" "}
                  {selectedLog.user?.name || selectedLog.user_name || "Sistem"} (
                  {formatRoleLabel(
                    selectedLog.user?.role ?? selectedLog.role,
                    selectedLog.user?.sales_type ?? selectedLog.sales_type
                  )})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm text-gray-800">
                <div className="text-xs font-semibold text-gray-500 uppercase mb-1">
                  Ringkasan
                </div>
                <div>{selectedLog.summary}</div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-red-200 rounded-xl overflow-hidden bg-red-50/30">
                  <div className="px-3 py-2 bg-red-50 border-b border-red-200 text-xs font-bold text-red-800">
                    Sebelum (Old Values)
                  </div>
                  <pre className="p-3 text-xs text-gray-800 overflow-x-auto whitespace-pre-wrap break-all">
                    {selectedLog.old_values
                      ? JSON.stringify(selectedLog.old_values, null, 2)
                      : "Tidak ada snapshot sebelumnya"}
                  </pre>
                </div>

                <div className="border border-emerald-200 rounded-xl overflow-hidden bg-emerald-50/30">
                  <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 text-xs font-bold text-emerald-800">
                    Sesudah (New Values)
                  </div>
                  <pre className="p-3 text-xs text-gray-800 overflow-x-auto whitespace-pre-wrap break-all">
                    {selectedLog.new_values
                      ? JSON.stringify(selectedLog.new_values, null, 2)
                      : "Tidak ada data baru"}
                  </pre>
                </div>
              </div>

              {(selectedLog.ip_address || selectedLog.user_agent) && (
                <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3 border border-gray-200 space-y-1">
                  {selectedLog.ip_address && (
                    <div>
                      <span className="font-semibold">IP Address:</span>{" "}
                      {selectedLog.ip_address}
                    </div>
                  )}
                  {selectedLog.user_agent && (
                    <div className="break-all">
                      <span className="font-semibold">User-Agent:</span>{" "}
                      {selectedLog.user_agent}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
