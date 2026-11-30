import { useState, useEffect, useCallback } from "react";
import {
  Users as UsersIcon,
  Plus,
  Search,
  Edit2,
  Trash2,
  Store,
  Link2Off,
  Eye,
  EyeOff,
  X,
  AlertCircle,
  CheckCircle,
  Loader2,
  Info,
  Copy,
  ClipboardList,
  Truck,
  ShieldCheck,
  Link2,
  ArrowRightLeft
} from "lucide-react";
import apiBe from "../../lib/axiosBe";
import { TableRowsSkeleton } from "../../components/TableSkeleton";
import { Pagination } from "../../components/Pagination";

interface UserData {
  id: number;
  name: string;
  email: string;
  role?: string;
  schedule_mode?: "normal" | "previous_workday";
  sales_type?: "to" | "delivery" | null;
  connected_sales_id?: number | null;
  connected_sales?: {
    id: number;
    name: string;
    email: string;
  } | null;
}

interface OutletSimple {
  id: number;
  code: string;
  name: string;
  visit_day?: string;
}

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const ROLES = ["sales", "admin"];

const EMPTY_FORM = {
  name: "",
  email: "",
  password: "",
  role: "sales",
  sales_type: "to" as "to" | "delivery",
  schedule_mode: "previous_workday" as "normal" | "previous_workday",
  connected_sales_id: null as number | null,
};

// ─── Component: Dialog Modal ─────────────────────────────────────────────────
function Modal({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[100]" onClick={onClose} />
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md pointer-events-auto flex flex-col max-h-full">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="font-bold text-gray-900 text-lg flex items-center gap-2">{title}</div>
            <button onClick={onClose} className="text-gray-400 hover:bg-gray-100 hover:text-gray-600 rounded-full p-1.5 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto">
            {children}
          </div>
          {actions && (
            <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50/50 rounded-b-2xl">
              {actions}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Component: Toast Notification ───────────────────────────────────────────
function Toast({ open, msg, type, onClose }: { open: boolean; msg: string; type: "success" | "error"; onClose: () => void }) {
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => onClose(), 3000);
      return () => clearTimeout(timer);
    }
  }, [open, onClose]);
  
  if (!open) return null;
  const isError = type === "error";
  
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[200] animate-in fade-in slide-in-from-bottom-4">
      <div className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border ${isError ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
        {isError ? <AlertCircle className="w-5 h-5 flex-shrink-0" /> : <CheckCircle className="w-5 h-5 flex-shrink-0" />}
        <span className="text-sm font-medium">{msg}</span>
        <button onClick={onClose} className={`ml-2 p-1 rounded-full ${isError ? 'hover:bg-red-100' : 'hover:bg-emerald-100'}`}>
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// Helper: tentukan apakah user adalah Sales TO, Pengantaran, atau Admin
function getUserTabGroup(u: UserData): "to" | "delivery" | "admin" {
  if (u.role === "admin") return "admin";
  if (u.sales_type === "delivery") return "delivery";
  return "to"; // default untuk sales existing maupun sales_type === 'to'
}

export default function Users() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"to" | "delivery" | "admin">("to");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [open, setOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [duplicateTarget, setDuplicateTarget] = useState<UserData | null>(null);
  const [duplicating, setDuplicating] = useState(false);

  const [outletDialogUser, setOutletDialogUser] = useState<UserData | null>(null);
  const [allOutlets, setAllOutlets] = useState<OutletSimple[]>([]);
  const [userOutlets, setUserOutlets] = useState<OutletSimple[]>([]);
  const [selectedOutletIds, setSelectedOutletIds] = useState<Set<number>>(new Set());
  const [outletLoading, setOutletLoading] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const [outletDayFilter, setOutletDayFilter] = useState("Semua");

  // ── Transfer Outlet State ──────────────────────────────────────────────────
  const [transferSourceUser, setTransferSourceUser] = useState<UserData | null>(null);
  const [transferTargetUserId, setTransferTargetUserId] = useState<number | null>(null);
  const [targetUserOutletIds, setTargetUserOutletIds] = useState<Set<number>>(new Set());
  const [transferMode, setTransferMode] = useState<"all" | "selected">("all");
  const [sourceOutlets, setSourceOutlets] = useState<OutletSimple[]>([]);
  const [transferSelectedOutletIds, setTransferSelectedOutletIds] = useState<Set<number>>(new Set());
  const [transferOutletSearch, setTransferOutletSearch] = useState("");
  const [transferDayFilter, setTransferDayFilter] = useState("Semua");
  const [detachFromSource, setDetachFromSource] = useState(true);
  const [transferring, setTransferring] = useState(false);
  const [loadingSourceOutlets, setLoadingSourceOutlets] = useState(false);

  const [snack, setSnack] = useState<{ open: boolean; msg: string; severity: "success" | "error" }>({
    open: false, msg: "", severity: "success",
  });
  const showSnack = (msg: string, severity: "success" | "error" = "success") =>
    setSnack({ open: true, msg, severity });

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await apiBe.get("/api/web/users");
      const raw = res.data;
      setUsers(Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []);
    } catch {
      showSnack("Gagal memuat data pengguna.", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllOutlets = async () => {
    try {
      const res = await apiBe.get("/api/web/outlets");
      const raw = res.data;
      setAllOutlets(Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []);
    } catch { /* silent */ }
  };

  const fetchUserOutlets = useCallback(async (userId: number) => {
    try {
      setOutletLoading(true);
      const res = await apiBe.get(`/api/web/outlets?user_id=${userId}`);
      const raw = res.data;
      setUserOutlets(Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []);
    } catch {
      showSnack("Gagal memuat outlet user.", "error");
    } finally {
      setOutletLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); fetchAllOutlets(); }, []);

  const salesToUsers = users.filter((u) => getUserTabGroup(u) === "to");
  const toCount = salesToUsers.length;
  const deliveryCount = users.filter((u) => getUserTabGroup(u) === "delivery").length;
  const adminCount = users.filter((u) => getUserTabGroup(u) === "admin").length;

  const filtered = users.filter((u) => {
    const matchTab = getUserTabGroup(u) === activeTab;
    const matchSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginatedUsers = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab]);

  // ── User CRUD ──────────────────────────────────────────────────────────────
  const handleOpenAdd = () => {
    setIsEdit(false);
    setEditId(null);
    const defaultRole = activeTab === "admin" ? "admin" : "sales";
    const defaultSalesType = activeTab === "delivery" ? "delivery" : "to";
    const defaultSchedule = defaultSalesType === "to" ? "previous_workday" : "normal";
    const firstSalesTo = salesToUsers[0];
    setFormData({
      name: "",
      email: "",
      password: "",
      role: defaultRole,
      sales_type: defaultSalesType,
      schedule_mode: defaultSchedule,
      connected_sales_id: defaultSalesType === "delivery" ? (firstSalesTo?.id ?? null) : null,
    });
    setShowPw(false);
    setOpen(true);
  };

  const handleOpenEdit = (user: UserData) => {
    setIsEdit(true);
    setEditId(user.id);
    const sType = user.sales_type ?? (user.schedule_mode === "previous_workday" ? "to" : "to");
    setFormData({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role ?? "sales",
      sales_type: sType,
      schedule_mode: user.schedule_mode ?? (sType === "to" ? "previous_workday" : "normal"),
      connected_sales_id: sType === "delivery" ? (user.connected_sales_id ?? null) : null,
    });
    setShowPw(false);
    setOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.email) {
      showSnack("Nama dan email wajib diisi!", "error");
      return;
    }
    if (!isEdit && !formData.password) {
      showSnack("Password wajib diisi untuk pengguna baru!", "error");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string | number | null> = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        schedule_mode: formData.role === "sales" ? formData.schedule_mode : "normal",
        sales_type: formData.role === "sales" ? formData.sales_type : null,
        connected_sales_id:
          formData.role === "sales" && formData.sales_type === "delivery"
            ? formData.connected_sales_id
            : null,
      };
      if (formData.password) payload.password = formData.password;

      if (isEdit && editId) {
        await apiBe.put(`/api/web/users/${editId}`, payload);
      } else {
        await apiBe.post("/api/web/users", payload);
      }
      await fetchUsers();
      setOpen(false);
      showSnack(isEdit ? "Pengguna berhasil diperbarui." : "Pengguna berhasil ditambahkan.");
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal menyimpan pengguna.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await apiBe.delete(`/api/web/users/${deleteId}`);
      await fetchUsers();
      setDeleteId(null);
      showSnack("Pengguna berhasil dihapus.");
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal menghapus pengguna.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async () => {
    if (!duplicateTarget) return;
    setDuplicating(true);
    try {
      await apiBe.post(`/api/web/users/${duplicateTarget.id}/duplicate`);
      await fetchUsers();
      setDuplicateTarget(null);
      showSnack(`Pengguna ${duplicateTarget.name} berhasil diduplikat.`);
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal menduplikat pengguna.", "error");
    } finally {
      setDuplicating(false);
    }
  };

  // ── Assign/Unassign Outlet ─────────────────────────────────────────────────
  const openOutletDialog = (user: UserData) => {
    setOutletDialogUser(user);
    setSelectedOutletIds(new Set());
    setOutletSearch("");
    setOutletDayFilter("Semua");
    fetchUserOutlets(user.id);
  };

  const handleAssignOutlet = async () => {
    if (!outletDialogUser || selectedOutletIds.size === 0) return;
    
    try {
      await apiBe.post(`/api/web/users/${outletDialogUser.id}/outlets/bulk-assign`, {
        outlet_ids: Array.from(selectedOutletIds),
      });
      setSelectedOutletIds(new Set());
      await fetchUserOutlets(outletDialogUser.id);
      showSnack(`${selectedOutletIds.size} outlet berhasil di-assign.`);
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal assign outlet.", "error");
    }
  };

  const handleUnassignOutlet = async (outlet: OutletSimple) => {
    if (!outletDialogUser) return;
    try {
      await apiBe.delete(`/api/web/users/${outletDialogUser.id}/outlets/${outlet.id}`);
      fetchUserOutlets(outletDialogUser.id);
      showSnack(`Outlet "${outlet.name}" berhasil di-unassign.`);
    } catch {
      showSnack("Gagal unassign outlet.", "error");
    }
  };

  // ── Transfer Outlet Handlers ───────────────────────────────────────────────
  const openTransferDialog = async (user: UserData) => {
    setTransferSourceUser(user);
    setTransferTargetUserId(null);
    setTargetUserOutletIds(new Set());
    setTransferMode("all");
    setTransferSelectedOutletIds(new Set());
    setTransferOutletSearch("");
    setTransferDayFilter("Semua");
    setDetachFromSource(true);
    setLoadingSourceOutlets(true);
    try {
      const res = await apiBe.get(`/api/web/outlets?user_id=${user.id}`);
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
      setSourceOutlets(list);
    } catch {
      showSnack("Gagal memuat outlet pengguna.", "error");
    } finally {
      setLoadingSourceOutlets(false);
    }
  };

  const handleTargetUserChange = async (targetId: number | null) => {
    setTransferTargetUserId(targetId);
    if (!targetId) {
      setTargetUserOutletIds(new Set());
      return;
    }
    try {
      const res = await apiBe.get(`/api/web/outlets?user_id=${targetId}`);
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
      setTargetUserOutletIds(new Set(list.map((o: any) => o.id)));
    } catch {
      setTargetUserOutletIds(new Set());
    }
  };

  const handleTransferSubmit = async () => {
    if (!transferSourceUser) return;
    if (!transferTargetUserId) {
      showSnack("Pilih akun tujuan transfer terlebih dahulu!", "error");
      return;
    }
    if (transferMode === "selected" && transferSelectedOutletIds.size === 0) {
      showSnack("Pilih minimal 1 outlet untuk ditransfer!", "error");
      return;
    }

    setTransferring(true);
    try {
      const payload = {
        target_user_id: transferTargetUserId,
        transfer_all: transferMode === "all",
        outlet_ids: transferMode === "selected" ? Array.from(transferSelectedOutletIds) : [],
        detach_from_source: detachFromSource,
      };

      const res = await apiBe.post(`/api/web/users/${transferSourceUser.id}/outlets/transfer`, payload);
      showSnack(res.data?.message || "Outlet berhasil ditransfer.");
      setTransferSourceUser(null);
      await fetchUsers();
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal mentransfer outlet.", "error");
    } finally {
      setTransferring(false);
    }
  };

  const filteredSourceOutlets = sourceOutlets.filter((o) => {
    const searchMatch =
      !transferOutletSearch.trim() ||
      o.name.toLowerCase().includes(transferOutletSearch.toLowerCase()) ||
      o.code.toLowerCase().includes(transferOutletSearch.toLowerCase());
    const dayMatch = transferDayFilter === "Semua" || o.visit_day === transferDayFilter;
    return searchMatch && dayMatch;
  });

  const availableOutlets = allOutlets.filter((o) => {
    if (userOutlets.some((uo) => uo.id === o.id)) return false;
    const searchMatch =
      !outletSearch.trim() ||
      o.name.toLowerCase().includes(outletSearch.toLowerCase()) ||
      o.code.toLowerCase().includes(outletSearch.toLowerCase());
    const dayMatch = outletDayFilter === "Semua" || o.visit_day === outletDayFilter;
    return searchMatch && dayMatch;
  });

  const deleteTarget = users.find((u) => u.id === deleteId);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 rounded-xl text-emerald-600">
            <UsersIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900">Manajemen Pengguna</h1>
              <span className="px-2.5 py-1 bg-gray-100 border border-gray-200 text-gray-700 rounded-lg text-xs font-semibold shadow-sm">
                {users.length} total akun
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Dipisahkan berdasarkan kategori: Sales Sebelum Pengantaran (TO), Akun Pengantaran, dan Admin Web
            </p>
          </div>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm w-full sm:w-auto justify-center"
        >
          <Plus className="w-5 h-5" /> Tambah Pengguna
        </button>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-2.5 p-3.5 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100">
        <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm space-y-1">
          <p>
            <strong>Sales Sebelum Pengantaran (TO):</strong> Memiliki daftar seluruh outlet (misal 60 outlet), melakukan kunjungan H-1, dan membuat pemesanan (Order) untuk outlet yang memesan barang (misal 30 outlet).
          </p>
          <p>
            <strong>Akun Pengantaran (Hari H):</strong> Terhubung langsung ke <strong>Akun Sales TO</strong> terkait. Di Map aplikasi mobile, akun pengantaran <strong>hanya menampilkan titik outlet yang sudah dipesan (order) oleh akun Sales TO yang terhubung</strong>, sehingga map tidak ramai.
          </p>
        </div>
      </div>

      {/* Category Tabs Card */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Main Category Tabs */}
        <div className="flex overflow-x-auto border-b border-gray-200 bg-gray-50/60">
          <button
            onClick={() => setActiveTab("to")}
            className={`flex items-center gap-2 px-5 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "to"
                ? "border-amber-600 text-amber-800 bg-white"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-white/50"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Sales Sebelum Pengantaran (TO)
            <span className={`px-2 py-0.5 rounded-full text-[11px] ${activeTab === "to" ? "bg-amber-100 text-amber-800" : "bg-gray-200 text-gray-600"}`}>
              {toCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("delivery")}
            className={`flex items-center gap-2 px-5 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "delivery"
                ? "border-blue-600 text-blue-700 bg-white"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-white/50"
            }`}
          >
            <Truck className="w-4 h-4" />
            Akun Pengantaran (Hari H)
            <span className={`px-2 py-0.5 rounded-full text-[11px] ${activeTab === "delivery" ? "bg-blue-100 text-blue-700" : "bg-gray-200 text-gray-600"}`}>
              {deliveryCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("admin")}
            className={`flex items-center gap-2 px-5 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "admin"
                ? "border-rose-600 text-rose-700 bg-white"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-white/50"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Admin Web
            <span className={`px-2 py-0.5 rounded-full text-[11px] ${activeTab === "admin" ? "bg-rose-100 text-rose-700" : "bg-gray-200 text-gray-600"}`}>
              {adminCount}
            </span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Filter Bar: Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Cari nama atau email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-sm outline-none"
              />
            </div>
          </div>

          {/* Tabel */}
          <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-emerald-600 text-white text-sm">
                    <th className="px-4 py-3 font-semibold w-12 text-center">No</th>
                    <th className="px-4 py-3 font-semibold">Nama</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Tipe Akun</th>
                    {activeTab !== "admin" && (
                      <>
                        <th className="px-4 py-3 font-semibold">
                          {activeTab === "delivery" ? "Terhubung ke Sales TO" : "Akun Pengantaran Terhubung"}
                        </th>
                        <th className="px-4 py-3 font-semibold">Mode Jadwal</th>
                      </>
                    )}
                    <th className="px-4 py-3 font-semibold text-center w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {loading ? (
                    <TableRowsSkeleton rows={itemsPerPage} cols={activeTab === "admin" ? 5 : 7} />
                  ) : paginatedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={activeTab === "admin" ? 5 : 7} className="px-4 py-8 text-center text-gray-500">
                        Tidak ada data pengguna pada kategori ini.
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((row, idx) => {
                      const actualIdx = (currentPage - 1) * itemsPerPage + idx + 1;
                      const group = getUserTabGroup(row);
                      const connectedSalesUser =
                        row.connected_sales ??
                        (row.connected_sales_id ? users.find((u) => u.id === row.connected_sales_id) : null);
                      const connectedDeliveries =
                        group === "to"
                          ? users.filter((u) => u.sales_type === "delivery" && u.connected_sales_id === row.id)
                          : [];
                      return (
                        <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 text-center text-gray-500">{actualIdx}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">{row.name}</td>
                          <td className="px-4 py-3 text-gray-500">{row.email}</td>
                          <td className="px-4 py-3">
                            {group === "admin" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <ShieldCheck className="w-3 h-3" /> Admin Web
                              </span>
                            ) : group === "delivery" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                <Truck className="w-3 h-3" /> Pengantaran (Hari H)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <ClipboardList className="w-3 h-3" /> Sales TO (H-1)
                              </span>
                            )}
                          </td>
                          {activeTab !== "admin" && (
                            <>
                              <td className="px-4 py-3">
                                {group === "delivery" ? (
                                  connectedSalesUser ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                                      <Link2 className="w-3.5 h-3.5 text-amber-600" />
                                      {connectedSalesUser.name}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 border border-gray-200">
                                      Belum dipilih
                                    </span>
                                  )
                                ) : connectedDeliveries.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {connectedDeliveries.map((d) => (
                                      <span
                                        key={d.id}
                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200"
                                      >
                                        <Truck className="w-3 h-3 text-blue-600" />
                                        {d.name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400">Belum ada akun pengantar</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                                  row.schedule_mode === "previous_workday"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-gray-50 text-gray-700 border-gray-200"
                                }`}>
                                  {row.schedule_mode === "previous_workday" ? "Mundur H-1 (TO)" : "Hari H (Normal)"}
                                </span>
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {group === "to" && (
                                <>
                                  <button
                                    onClick={() => openOutletDialog(row)}
                                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                    title="Kelola Outlet Sales TO"
                                  >
                                    <Store className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => openTransferDialog(row)}
                                    className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                    title="Transfer Outlet ke Akun Lain"
                                  >
                                    <ArrowRightLeft className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => setDuplicateTarget(row)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                title="Duplikat User & Outlet"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleOpenEdit(row)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteId(row.id)}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            
            {!loading && filtered.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
              />
            )}
          </div>
        </div>
      </div>

      {/* ── Dialog: Assign Outlet ──────────────────────────────────────── */}
      <Modal
        open={outletDialogUser !== null}
        onClose={() => setOutletDialogUser(null)}
        title={<><Store className="w-5 h-5 text-emerald-600" /> Outlet — {outletDialogUser?.name}</>}
        actions={
          <button onClick={() => setOutletDialogUser(null)} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg">
            Tutup
          </button>
        }
      >
        <div className="space-y-4">
          {outletDialogUser?.sales_type === "delivery" && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800">
              <strong>Catatan Akun Pengantaran:</strong> Di aplikasi Map Mobile, akun pengantaran ini otomatis menampilkan outlet yang memiliki <strong>Pemesanan (Order) Aktif</strong> dari akun Sales TO yang terhubung.
            </div>
          )}

          <div>
            <h4 className="text-sm font-bold text-gray-900 mb-2">Assign Outlet Baru</h4>
            
            <div className="flex flex-col gap-2 mb-3">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="text"
                  placeholder="Cari nama/kode outlet..."
                  value={outletSearch}
                  onChange={(e) => setOutletSearch(e.target.value)}
                  className="block w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 bg-white outline-none"
                />
              </div>
              <select
                value={outletDayFilter}
                onChange={(e) => setOutletDayFilter(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
              >
                <option value="Semua">Semua Hari</option>
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="flex flex-col gap-3">
              <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl p-2 bg-gray-50/50">
                {availableOutlets.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-2">Semua outlet sudah di-assign.</p>
                ) : (
                  availableOutlets.map((o) => (
                    <label key={o.id} className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={selectedOutletIds.has(o.id)}
                        onChange={(e) => {
                          setSelectedOutletIds(prev => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(o.id);
                            else next.delete(o.id);
                            return next;
                          });
                        }}
                        className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                      />
                      <span className="text-sm text-gray-700 font-medium">{o.code} — {o.name}</span>
                    </label>
                  ))
                )}
              </div>
              <button
                onClick={handleAssignOutlet}
                disabled={selectedOutletIds.size === 0}
                className="w-full px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50 transition-colors"
              >
                Assign {selectedOutletIds.size > 0 ? `${selectedOutletIds.size} Outlet` : ''}
              </button>
            </div>
          </div>

          <hr className="border-gray-100" />

          <div>
            <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
              Outlet yang Dimiliki
              <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">
                {userOutlets.length}
              </span>
            </h4>
            
            {outletLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
              </div>
            ) : userOutlets.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                Belum ada outlet yang di-assign ke user ini.
              </p>
            ) : (
              <ul className="border border-gray-200 rounded-xl divide-y divide-gray-100 bg-gray-50/30 max-h-48 overflow-y-auto">
                {userOutlets.map((outlet) => (
                  <li key={outlet.id} className="flex items-center justify-between p-3 hover:bg-gray-50 transition-colors">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{outlet.name}</p>
                      <p className="text-xs text-gray-500 font-mono mt-0.5">{outlet.code}</p>
                    </div>
                    <button
                      onClick={() => handleUnassignOutlet(outlet)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Hapus dari user ini"
                    >
                      <Link2Off className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>

      {/* ── Dialog: Transfer Outlet ─────────────────────────────────────── */}
      <Modal
        open={transferSourceUser !== null}
        onClose={() => setTransferSourceUser(null)}
        title={
          <>
            <ArrowRightLeft className="w-5 h-5 text-amber-600" /> Transfer Outlet
          </>
        }
        actions={
          <>
            <button
              onClick={() => setTransferSourceUser(null)}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              Batal
            </button>
            <button
              onClick={handleTransferSubmit}
              disabled={
                transferring ||
                loadingSourceOutlets ||
                sourceOutlets.length === 0 ||
                !transferTargetUserId ||
                (transferMode === "selected" && transferSelectedOutletIds.size === 0)
              }
              className="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-lg flex items-center gap-2 transition-colors"
            >
              {transferring ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : detachFromSource ? (
                transferMode === "all" ? (
                  `Pindahkan Semua (${sourceOutlets.length} Outlet)`
                ) : (
                  `Pindahkan ${transferSelectedOutletIds.size} Outlet`
                )
              ) : transferMode === "all" ? (
                `Salin Semua (${sourceOutlets.length} Outlet)`
              ) : (
                `Salin ${transferSelectedOutletIds.size} Outlet`
              )}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Info Akun Sumber */}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
              Akun Asal (Sumber)
            </span>
            <p className="text-sm font-bold text-gray-900">{transferSourceUser?.name}</p>
            <p className="text-xs text-gray-600">{transferSourceUser?.email}</p>
            <div className="pt-1 text-xs font-semibold text-amber-900">
              {loadingSourceOutlets ? (
                <span className="flex items-center gap-1.5 text-gray-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat daftar outlet...
                </span>
              ) : (
                <span>Total outlet dimiliki: <strong>{sourceOutlets.length} outlet</strong></span>
              )}
            </div>
          </div>

          {/* Pilih Akun Tujuan */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Akun Tujuan (Penerima Outlet) <span className="text-red-500">*</span>
            </label>
            <select
              value={transferTargetUserId ?? ""}
              onChange={(e) => handleTargetUserChange(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none bg-white text-sm"
            >
              <option value="">-- Pilih Akun Sales Tujuan --</option>
              {salesToUsers
                .filter((u) => u.id !== transferSourceUser?.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
            </select>
          </div>

          {/* Mode Transfer: Semua atau Sebagian */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Pilihan Outlet yang Ditransfer
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTransferMode("all")}
                className={`border rounded-xl px-3 py-2.5 text-left transition-colors ${
                  transferMode === "all"
                    ? "border-amber-600 bg-amber-50/80 text-amber-900 shadow-sm"
                    : "border-gray-200 hover:bg-gray-50 text-gray-700"
                }`}
              >
                <span className="block text-xs font-bold">Transfer Semua Outlet</span>
                <span className="text-[11px] text-gray-500 mt-0.5 block">
                  {sourceOutlets.length} outlet dipindahkan
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTransferMode("selected")}
                className={`border rounded-xl px-3 py-2.5 text-left transition-colors ${
                  transferMode === "selected"
                    ? "border-amber-600 bg-amber-50/80 text-amber-900 shadow-sm"
                    : "border-gray-200 hover:bg-gray-50 text-gray-700"
                }`}
              >
                <span className="block text-xs font-bold">Pilih Outlet Tertentu</span>
                <span className="text-[11px] text-gray-500 mt-0.5 block">
                  {transferSelectedOutletIds.size} outlet dipilih
                </span>
              </button>
            </div>
          </div>

          {/* Jika Mode === "selected" */}
          {transferMode === "selected" && (
            <div className="space-y-2 border border-gray-200 rounded-xl p-3 bg-gray-50/40">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                    <Search className="h-3.5 w-3.5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Cari nama/kode outlet..."
                    value={transferOutletSearch}
                    onChange={(e) => setTransferOutletSearch(e.target.value)}
                    className="block w-full pl-8 pr-2.5 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-amber-500 focus:border-amber-500 bg-white outline-none"
                  />
                </div>
                <select
                  value={transferDayFilter}
                  onChange={(e) => setTransferDayFilter(e.target.value)}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs bg-white outline-none"
                >
                  <option value="Semua">Semua Hari</option>
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-between items-center text-xs text-gray-600 px-1">
                <span>
                  Menampilkan: <strong>{filteredSourceOutlets.length}</strong> outlet
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTransferSelectedOutletIds((prev) => {
                        const next = new Set(prev);
                        filteredSourceOutlets.forEach((o) => next.add(o.id));
                        return next;
                      });
                    }}
                    className="text-amber-700 hover:underline font-semibold"
                  >
                    Pilih Semua
                  </button>
                  <span>|</span>
                  <button
                    type="button"
                    onClick={() => setTransferSelectedOutletIds(new Set())}
                    className="text-gray-500 hover:underline"
                  >
                    Hapus Pilihan
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100 bg-white">
                {filteredSourceOutlets.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">Tidak ada outlet yang sesuai.</p>
                ) : (
                  filteredSourceOutlets.map((o) => {
                    const isChecked = transferSelectedOutletIds.has(o.id);
                    const isAlreadyInTarget = targetUserOutletIds.has(o.id);
                    return (
                      <label
                        key={o.id}
                        className="flex items-center justify-between p-2 hover:bg-gray-50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              setTransferSelectedOutletIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(o.id);
                                else next.delete(o.id);
                                return next;
                              });
                            }}
                            className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                          />
                          <div>
                            <span className="text-xs font-semibold text-gray-900 block">{o.name}</span>
                            <span className="text-[10px] text-gray-500 font-mono">{o.code}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isAlreadyInTarget && (
                            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-medium">
                              Sudah ada di target
                            </span>
                          )}
                          {o.visit_day && (
                            <span className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-[10px] font-medium">
                              {o.visit_day}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Opsi Lepas dari Akun Asal */}
          <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={detachFromSource}
                onChange={(e) => setDetachFromSource(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-amber-600 cursor-pointer"
              />
              <div className="text-xs">
                <span className="font-bold text-gray-900 block">
                  Lepaskan outlet dari akun asal (Pindah Penuh)
                </span>
                <span className="text-gray-500 mt-0.5 block leading-relaxed">
                  {detachFromSource
                    ? "Outlet akan dihapus dari akun asal setelah dipindahkan ke akun tujuan."
                    : "Outlet akan tetap tersimpan di akun asal (salin / kepemilikan bersama)."}
                </span>
              </div>
            </label>
          </div>

          {/* Keterangan Keamanan */}
          <div className="flex items-start gap-2 p-2.5 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 text-xs">
            <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
            <p>
              <strong>Aman:</strong> Outlet yang sudah dimiliki oleh akun tujuan <strong>tidak akan terhapus</strong>, melainkan bertambah sesuai outlet yang ditransfer.
            </p>
          </div>
        </div>
      </Modal>

      {/* ── Dialog: Form User ──────────────────────────────────────────── */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isEdit ? "Edit Pengguna" : "Tambah Pengguna Baru"}
        actions={
          <>
            <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg">Batal</button>
            <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nama Lengkap <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-red-500">*</span></label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {isEdit ? "Password Baru (kosongkan jika tidak diubah)" : "Password *"}
            </label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role Aplikasi</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r === "admin" ? "Admin (Dashboard Web)" : "Sales / Pengantaran (Aplikasi Android)"}
                </option>
              ))}
            </select>
          </div>

          {formData.role === "sales" && (
            <>
              {/* Tipe Akun Lapangan */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Kategori Akun Lapangan</label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        sales_type: "to",
                        schedule_mode: "previous_workday",
                        connected_sales_id: null,
                      })
                    }
                    className={`border rounded-xl px-3 py-2.5 text-left transition-colors ${
                      formData.sales_type === "to"
                        ? "border-amber-600 bg-amber-50 text-amber-900"
                        : "border-gray-200 hover:bg-gray-50 text-gray-700"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <ClipboardList className="w-4 h-4 text-amber-600" />
                      Sales Sebelum Pengantaran (TO / H-1)
                    </span>
                    <span className="block text-xs text-gray-500 mt-0.5">
                      Melihat semua outlet, membuat pemesanan (order), dan mencetak struk pemesanan.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const firstSalesTo = salesToUsers[0];
                      setFormData({
                        ...formData,
                        sales_type: "delivery",
                        schedule_mode: "normal",
                        connected_sales_id: formData.connected_sales_id ?? firstSalesTo?.id ?? null,
                      });
                    }}
                    className={`border rounded-xl px-3 py-2.5 text-left transition-colors ${
                      formData.sales_type === "delivery"
                        ? "border-blue-600 bg-blue-50 text-blue-900"
                        : "border-gray-200 hover:bg-gray-50 text-gray-700"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <Truck className="w-4 h-4 text-blue-600" />
                      Akun Pengantaran (Hari Pengantaran / Hari H)
                    </span>
                    <span className="block text-xs text-gray-500 mt-0.5">
                      Terhubung ke akun Sales TO dan hanya menampilkan titik Map outlet yang sudah memesan barang.
                    </span>
                  </button>
                </div>
              </div>

              {/* Koneksi ke Akun Sales TO (Khusus Akun Pengantaran) */}
              {formData.sales_type === "delivery" && (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                  <label className="block text-sm font-bold text-blue-900 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-blue-600" />
                    Terhubung ke Akun Sales (TO)
                  </label>
                  <select
                    value={formData.connected_sales_id ?? ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        connected_sales_id: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-3 py-2 border border-blue-300 rounded-xl focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white text-sm"
                  >
                    <option value="">-- Pilih Akun Sales (TO) --</option>
                    {salesToUsers.map((salesUser) => (
                      <option key={salesUser.id} value={salesUser.id}>
                        {salesUser.name} ({salesUser.email})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-blue-800 leading-relaxed">
                    Outlet yang muncul di Map akun pengantaran ini hanya outlet yang dipesan (order) oleh akun Sales TO yang dipilih di atas.
                  </p>
                </div>
              )}

              {/* Pengaturan Jadwal Outlet */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Mode Jadwal Kunjungan</label>
                <select
                  value={formData.schedule_mode}
                  onChange={(e) => setFormData({ ...formData, schedule_mode: e.target.value as "normal" | "previous_workday" })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white text-sm"
                >
                  <option value="previous_workday">Mundur ke hari kerja sebelumnya (H-1 / Sales TO)</option>
                  <option value="normal">Jadwal hari normal (Hari H / Pengantaran)</option>
                </select>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* ── Delete confirm ─────────────────────────────────────────────── */}
      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Hapus Pengguna?"
        actions={
          <>
            <button onClick={() => setDeleteId(null)} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg">Batal</button>
            <button onClick={handleDelete} disabled={deleting} className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-2">
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Hapus"}
            </button>
          </>
        }
      >
        <p className="text-gray-600">
          Hapus pengguna <strong className="text-gray-900">{deleteTarget?.name}</strong> ({deleteTarget?.email})?
          Aksi ini tidak bisa dibatalkan.
        </p>
      </Modal>

      <Modal
        open={duplicateTarget !== null}
        onClose={() => setDuplicateTarget(null)}
        title="Duplikat Pengguna?"
        actions={
          <>
            <button onClick={() => setDuplicateTarget(null)} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg">Batal</button>
            <button onClick={handleDuplicate} disabled={duplicating} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-2">
              {duplicating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Duplikat"}
            </button>
          </>
        }
      >
        <p className="text-gray-600">
          Apakah Anda yakin ingin menduplikat pengguna <strong className="text-gray-900">{duplicateTarget?.name}</strong> beserta seluruh outlet yang tertaut dengannya?
        </p>
      </Modal>

      <Toast
        open={snack.open}
        msg={snack.msg}
        type={snack.severity}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
