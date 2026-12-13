import { useState, useEffect, useCallback } from "react";
import {
  Wallet,
  Receipt,
  DollarSign,
  CheckCircle,
  AlertTriangle,
  Search,
  X,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Users,
  Ban,
  Eye,
  Calendar,
} from "lucide-react";
import { useSearchParams } from "react-router";
import apiBe from "../../lib/axiosBe";
import { Pagination } from "../../components/Pagination";

// ─── Types & Helpers ──────────────────────────────────────────────────────────

type RemittanceStatus =
  | "TIDAK_ADA_TAGIHAN"
  | "BELUM_SETOR"
  | "KURANG"
  | "SESUAI"
  | "LEBIH";

interface RemittanceSummaryTotals {
  total_expected: number;
  total_received: number;
  total_diff: number;
  count_sesuai: number;
  count_kurang: number;
  count_lebih: number;
  count_belum: number;
}

interface UserRemittanceRow {
  user_id: number;
  user_name: string;
  sales_type: string;
  invoiced_count: number;
  settled_outlets_count: number;
  remittance_count: number;
  expected_amount: number;
  total_received: number;
  difference: number;
  remittance_status: RemittanceStatus;
}

interface RemittanceRecord {
  id: number;
  user_id: number;
  sale_id: number | null;
  outlet_id: number | null;
  remittance_date: string;
  expected_amount: string | number;
  amount_received: string | number;
  received_by: number;
  note: string | null;
  voided_at: string | null;
  voided_by: number | null;
  void_reason: string | null;
  created_at: string;
  sale?: { id: number; nota_number: string } | null;
  outlet?: { id: number; code: string; name: string } | null;
  received_by_user?: { id: number; name: string } | null;
  receivedBy?: { id: number; name: string } | null;
  voidedBy?: { id: number; name: string } | null;
}

interface DetailSaleRow {
  id: number;
  nota_number: string;
  outlet_id: number;
  transaction_date: string;
  invoiced_at: string | null;
  grand_total: string | number;
  total_received: number;
  difference: number;
  remittance_status: RemittanceStatus;
  remittance_count: number;
  note: string | null;
  outlet?: { id: number; code: string; name: string; visit_day?: string | null } | null;
  user?: { id: number; name: string } | null;
}

interface UserDailyDetailResponse {
  date: string;
  cutoff_date: string | null;
  before_cutoff: boolean;
  user: { id: number; name: string; role: string; sales_type?: string | null };
  expected_amount: number;
  total_received: number;
  difference: number;
  remittance_status: RemittanceStatus;
  sales: DetailSaleRow[];
  remittances: RemittanceRecord[];
}

const fmtRp = (v: number | string) =>
  "Rp " + Math.round(Number(v || 0)).toLocaleString("id-ID");

const getTodayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const REMITTANCE_STATUS_CONFIG: Record<
  RemittanceStatus,
  { label: string; colorClass: string; icon: React.ReactNode }
> = {
  TIDAK_ADA_TAGIHAN: {
    label: "Belum Ada Nota",
    colorClass: "bg-gray-100 text-gray-600 border-gray-200",
    icon: <Receipt className="w-3.5 h-3.5" />,
  },
  BELUM_SETOR: {
    label: "Belum Setor",
    colorClass: "bg-red-100 text-red-800 border-red-200",
    icon: <AlertCircle className="w-3.5 h-3.5" />,
  },
  KURANG: {
    label: "Kurang",
    colorClass: "bg-amber-100 text-amber-800 border-amber-200",
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
  SESUAI: {
    label: "Sesuai",
    colorClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: <CheckCircle className="w-3.5 h-3.5" />,
  },
  LEBIH: {
    label: "Lebih",
    colorClass: "bg-blue-100 text-blue-800 border-blue-200",
    icon: <DollarSign className="w-3.5 h-3.5" />,
  },
};

function RemittanceChip({ status }: { status: RemittanceStatus }) {
  const cfg = REMITTANCE_STATUS_CONFIG[status] ?? REMITTANCE_STATUS_CONFIG.TIDAK_ADA_TAGIHAN;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border shadow-sm ${cfg.colorClass}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  sub,
  colorClass = "text-gray-900",
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  colorClass?: string;
}) {
  return (
    <div className="flex-1 min-w-[160px] bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-2 rounded-xl bg-gray-50 border border-gray-100">{icon}</div>
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div className={`text-2xl font-black ${colorClass} mb-1`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 font-medium">{sub}</div>}
    </div>
  );
}

function Modal({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[100]" onClick={onClose} />
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md pointer-events-auto flex flex-col max-h-full">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="font-bold text-gray-900 text-lg flex items-center gap-2">{title}</div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:bg-gray-100 hover:text-gray-600 rounded-full p-1.5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto">{children}</div>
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

function Toast({
  open,
  msg,
  type,
  onClose,
}: {
  open: boolean;
  msg: string;
  type: "success" | "error";
  onClose: () => void;
}) {
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => onClose(), 3200);
      return () => clearTimeout(timer);
    }
  }, [open, onClose]);

  if (!open) return null;
  const isError = type === "error";

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[200] animate-in fade-in slide-in-from-bottom-4">
      <div
        className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border ${
          isError
            ? "bg-red-50 border-red-200 text-red-800"
            : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}
      >
        {isError ? (
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
        ) : (
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
        )}
        <span className="text-sm font-medium">{msg}</span>
        <button
          onClick={onClose}
          className={`ml-2 p-1 rounded-full ${isError ? "hover:bg-red-100" : "hover:bg-emerald-100"}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Tagihan() {
  const [searchParams] = useSearchParams();

  const [selectedDate, setSelectedDate] = useState<string>(
    searchParams.get("date") || getTodayIso()
  );
  const [selectedUserId, setSelectedUserId] = useState<number | null>(() => {
    const raw = searchParams.get("user_id");
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  });

  // Level 1 states
  const [usersSummary, setUsersSummary] = useState<UserRemittanceRow[]>([]);
  const [summaryTotals, setSummaryTotals] = useState<RemittanceSummaryTotals>({
    total_expected: 0,
    total_received: 0,
    total_diff: 0,
    count_sesuai: 0,
    count_kurang: 0,
    count_lebih: 0,
    count_belum: 0,
  });
  const [beforeCutoff, setBeforeCutoff] = useState(false);
  const [cutoffDate, setCutoffDate] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Level 2 states
  const [userDetail, setUserDetail] = useState<UserDailyDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Filter & Pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Dialog Catat Setoran Per Outlet
  const [remitTargetSale, setRemitTargetSale] = useState<DetailSaleRow | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Dialog Void Setoran
  const [voidTarget, setVoidTarget] = useState<RemittanceRecord | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  // Error & Snackbar
  const [error, setError] = useState<string | null>(null);
  const [snack, setSnack] = useState<{ open: boolean; msg: string; severity: "success" | "error" }>({
    open: false,
    msg: "",
    severity: "success",
  });
  const showSnack = (msg: string, severity: "success" | "error" = "success") =>
    setSnack({ open: true, msg, severity });

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    setError(null);
    try {
      const res = await apiBe.get("/api/web/remittances/summary", {
        params: { date: selectedDate },
      });
      setUsersSummary(res.data.users ?? []);
      setSummaryTotals(
        res.data.summary ?? {
          total_expected: 0,
          total_received: 0,
          total_diff: 0,
          count_sesuai: 0,
          count_kurang: 0,
          count_lebih: 0,
          count_belum: 0,
        }
      );
      setBeforeCutoff(Boolean(res.data.before_cutoff));
      setCutoffDate(res.data.cutoff_date ?? null);
    } catch {
      setError("Gagal memuat ringkasan setoran harian sales.");
    } finally {
      setSummaryLoading(false);
    }
  }, [selectedDate]);

  const fetchDetail = useCallback(
    async (userId: number) => {
      setDetailLoading(true);
      setError(null);
      try {
        const res = await apiBe.get("/api/web/remittances/detail", {
          params: { user_id: userId, date: selectedDate },
        });
        setUserDetail(res.data);
        setBeforeCutoff(Boolean(res.data.before_cutoff));
        setCutoffDate(res.data.cutoff_date ?? null);
      } catch {
        setError("Gagal memuat detail setoran per outlet.");
      } finally {
        setDetailLoading(false);
      }
    },
    [selectedDate]
  );

  useEffect(() => {
    if (selectedUserId !== null) {
      fetchDetail(selectedUserId);
    } else {
      fetchSummary();
    }
  }, [selectedUserId, fetchSummary, fetchDetail]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, selectedDate, selectedUserId]);

  const openSaleRemitModal = (sale: DetailSaleRow) => {
    const remaining = Math.max(0, Number(sale.grand_total) - Number(sale.total_received));
    setRemitTargetSale(sale);
    setAmountInput(remaining > 0 ? String(Math.round(remaining)) : "");
    setNoteInput("");
  };

  const handleSaveRemittance = async () => {
    if (!remitTargetSale) return;
    const amount = Number(amountInput);
    if (isNaN(amount) || amount <= 0) {
      showSnack("Masukkan jumlah setoran lebih dari Rp 0.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiBe.post("/api/web/remittances", {
        sale_id: remitTargetSale.id,
        amount_received: amount,
        note: noteInput.trim() || null,
      });
      showSnack(
        `Setoran outlet ${remitTargetSale.outlet?.name ?? remitTargetSale.nota_number} berhasil dicatat.`
      );
      setRemitTargetSale(null);
      if (selectedUserId !== null) {
        await fetchDetail(selectedUserId);
      }
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal mencatat setoran outlet.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleVoidRemittance = async () => {
    if (!voidTarget) return;
    setVoiding(true);
    try {
      await apiBe.post(`/api/web/remittances/${voidTarget.id}/void`, {
        void_reason: voidReason.trim() || null,
      });
      showSnack("Setoran berhasil dibatalkan (void).");
      setVoidTarget(null);
      setVoidReason("");
      if (selectedUserId !== null) {
        await fetchDetail(selectedUserId);
      }
    } catch (err: any) {
      showSnack(err.response?.data?.message || "Gagal membatalkan setoran.", "error");
    } finally {
      setVoiding(false);
    }
  };

  // Filter Level 1
  const filteredUsers = usersSummary.filter((u) => {
    if (statusFilter !== "ALL" && u.remittance_status !== statusFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return u.user_name.toLowerCase().includes(q);
    }
    return true;
  });

  // Filter Level 2 outlets by search keyword if typed
  const filteredSales = (userDetail?.sales ?? []).filter((s) => {
    if (statusFilter !== "ALL" && s.remittance_status !== statusFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.nota_number.toLowerCase().includes(q) ||
        (s.outlet?.name ?? "").toLowerCase().includes(q) ||
        (s.outlet?.code ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {selectedUserId !== null ? (
            <button
              onClick={() => {
                setSelectedUserId(null);
                setUserDetail(null);
                setSearch("");
                setStatusFilter("ALL");
              }}
              className="p-3 bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900 rounded-2xl shadow-sm transition-colors"
              title="Kembali ke daftar sales"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
          ) : (
            <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-sm">
              <Wallet className="w-6 h-6" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              {selectedUserId !== null
                ? `Setoran Per Outlet — ${userDetail?.user.name ?? `Sales #${selectedUserId}`}`
                : "Setoran Harian Sales"}
            </h1>
            <p className="text-sm text-gray-500">
              {selectedUserId !== null
                ? "Catat uang setoran sales per outlet/nota secara terpisah"
                : "Pilih sales untuk mencatat dan mencocokkan setoran uang per outlet harian"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm">
            <Calendar className="w-4 h-4 text-gray-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || getTodayIso())}
              className="text-sm font-medium text-gray-800 outline-none bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* Banner Cut-Off */}
      {beforeCutoff && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-600" />
          <p className="text-sm">
            Tanggal yang dipilih berada sebelum tanggal mulai berlaku sistem setoran (
            <strong>{cutoffDate}</strong>). Nota lama tetap tersimpan sebagai arsip.
          </p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 text-red-800 border border-red-200 rounded-xl">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Summary Cards */}
      {selectedUserId === null ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard
            icon={<Receipt className="w-6 h-6 text-indigo-600" />}
            label="Kewajiban Setor (Omset)"
            value={fmtRp(summaryTotals.total_expected)}
            colorClass="text-indigo-600"
            sub={`Tanggal ${selectedDate}`}
          />
          <SummaryCard
            icon={<CheckCircle className="w-6 h-6 text-emerald-600" />}
            label="Total Sudah Disetor"
            value={fmtRp(summaryTotals.total_received)}
            colorClass="text-emerald-600"
          />
          <SummaryCard
            icon={<AlertTriangle className="w-6 h-6 text-red-600" />}
            label="Selisih Harian"
            value={fmtRp(summaryTotals.total_diff)}
            colorClass={
              summaryTotals.total_diff > 0
                ? "text-red-600"
                : summaryTotals.total_diff < 0
                ? "text-blue-600"
                : "text-emerald-600"
            }
            sub={
              summaryTotals.total_diff > 0
                ? "Belum / kurang setor"
                : summaryTotals.total_diff < 0
                ? "Lebih setor"
                : "Seimbang"
            }
          />
          <SummaryCard
            icon={<Users className="w-6 h-6 text-blue-600" />}
            label="Sales Sesuai / Kurang"
            value={`${summaryTotals.count_sesuai} / ${summaryTotals.count_kurang + summaryTotals.count_belum}`}
            colorClass="text-gray-900"
            sub="Sesuai vs Kurang/Belum setor"
          />
        </div>
      ) : (
        userDetail && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              icon={<Receipt className="w-6 h-6 text-indigo-600" />}
              label="Total Omset Sales"
              value={fmtRp(userDetail.expected_amount)}
              colorClass="text-indigo-600"
              sub={`${userDetail.sales.length} outlet/nota INVOICED`}
            />
            <SummaryCard
              icon={<CheckCircle className="w-6 h-6 text-emerald-600" />}
              label="Total Disetor (Aktif)"
              value={fmtRp(userDetail.total_received)}
              colorClass="text-emerald-600"
            />
            <SummaryCard
              icon={<AlertTriangle className="w-6 h-6 text-red-600" />}
              label="Total Selisih"
              value={fmtRp(userDetail.difference)}
              colorClass={
                userDetail.difference > 0
                  ? "text-red-600"
                  : userDetail.difference < 0
                  ? "text-blue-600"
                  : "text-emerald-600"
              }
            />
            <div className="flex-1 min-w-[160px] bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Status Total Hari Ini
              </span>
              <div className="mt-2">
                <RemittanceChip status={userDetail.remittance_status} />
              </div>
              <span className="text-xs text-gray-400 mt-2">
                Penyetoran dicatat per outlet di bawah
              </span>
            </div>
          </div>
        )
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-wrap gap-3 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={
              selectedUserId !== null
                ? "Cari nama outlet, kode, atau no. nota..."
                : "Cari nama sales / supervisor..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-500">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-gray-300 rounded-xl px-3 py-2 outline-none bg-white font-medium text-gray-700"
          >
            <option value="ALL">Semua</option>
            <option value="BELUM_SETOR">Belum Setor</option>
            <option value="KURANG">Kurang</option>
            <option value="SESUAI">Sesuai</option>
            <option value="LEBIH">Lebih</option>
            {selectedUserId === null && (
              <option value="TIDAK_ADA_TAGIHAN">Belum Ada Nota</option>
            )}
          </select>
        </div>
      </div>

      {/* VIEW LEVEL 1: Summary Per Sales */}
      {selectedUserId === null && (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase tracking-wider">
                  <th className="px-5 py-4">Nama Sales / Penyetor</th>
                  <th className="px-5 py-4 text-center">Outlet Selesai / Total</th>
                  <th className="px-5 py-4 text-right">Kewajiban (Omset)</th>
                  <th className="px-5 py-4 text-right">Sudah Disetor</th>
                  <th className="px-5 py-4 text-right">Selisih</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {summaryLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
                      <p className="text-gray-400 text-xs mt-2">Memuat rekap setoran...</p>
                    </td>
                  </tr>
                ) : paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      Tidak ada data sales untuk filter tersebut.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u) => (
                    <tr
                      key={u.user_id}
                      onClick={() => {
                        setSelectedUserId(u.user_id);
                        setSearch("");
                        setStatusFilter("ALL");
                      }}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                            {u.user_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-gray-900">{u.user_name}</div>
                            <div className="text-xs text-gray-400 uppercase">
                              {u.sales_type === "to"
                                ? "Sales TO"
                                : u.sales_type === "delivery"
                                ? "Pengantaran"
                                : u.sales_type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center font-semibold text-gray-700">
                        {u.settled_outlets_count} / {u.invoiced_count}
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-gray-900 whitespace-nowrap">
                        {fmtRp(u.expected_amount)}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {fmtRp(u.total_received)}
                      </td>
                      <td
                        className={`px-5 py-4 text-right font-black whitespace-nowrap ${
                          u.difference > 0
                            ? "text-red-600"
                            : u.difference < 0
                            ? "text-blue-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {fmtRp(u.difference)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <RemittanceChip status={u.remittance_status} />
                      </td>
                      <td className="px-5 py-4 text-center whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUserId(u.user_id);
                            setSearch("");
                            setStatusFilter("ALL");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> Setor per Outlet
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!summaryLoading && filteredUsers.length > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredUsers.length}
              itemsPerPage={itemsPerPage}
            />
          )}
        </div>
      )}

      {/* VIEW LEVEL 2: Setoran Per Outlet + Riwayat Setoran */}
      {selectedUserId !== null && (
        <div className="space-y-6">
          {/* Tabel Setoran Per Outlet / Nota */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">
                Daftar Outlet & Nota INVOICED ({filteredSales.length})
              </h2>
              <span className="text-xs text-gray-500">
                Klik tombol Setor pada masing-masing outlet
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase tracking-wider">
                    <th className="px-5 py-3">Outlet</th>
                    <th className="px-5 py-3">No. Nota & Tanggal</th>
                    <th className="px-5 py-3 text-right">Omset Outlet</th>
                    <th className="px-5 py-3 text-right">Sudah Disetor</th>
                    <th className="px-5 py-3 text-right">Selisih</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {detailLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                      </td>
                    </tr>
                  ) : filteredSales.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        Tidak ada nota INVOICED oleh sales ini pada tanggal {selectedDate}.
                      </td>
                    </tr>
                  ) : (
                    filteredSales.map((s) => (
                      <tr key={s.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-bold text-gray-900">
                            {s.outlet?.name ?? `Outlet #${s.outlet_id}`}
                          </div>
                          <div className="text-xs text-gray-400">
                            {s.outlet?.code ?? "-"}
                          </div>
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-xs text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                            {s.nota_number}
                          </span>
                          <div className="text-xs text-gray-500 mt-1">
                            Drop: {s.transaction_date} · Inv: {s.invoiced_at ?? "-"}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-gray-900 whitespace-nowrap">
                          {fmtRp(s.grand_total)}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {fmtRp(s.total_received)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-black whitespace-nowrap ${
                            s.difference > 0
                              ? "text-red-600"
                              : s.difference < 0
                              ? "text-blue-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {fmtRp(s.difference)}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <RemittanceChip status={s.remittance_status} />
                        </td>
                        <td className="px-5 py-3 text-center whitespace-nowrap">
                          {!beforeCutoff && (
                            <button
                              onClick={() => openSaleRemitModal(s)}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors"
                            >
                              Setor
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabel Riwayat Setoran Admin */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">
                Riwayat Penerimaan Setoran Per Outlet ({userDetail?.remittances.length ?? 0})
              </h2>
              <span className="text-xs text-gray-500">
                Setiap setoran dicatat terpisah per outlet; kesalahan dikoreksi lewat Void
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase tracking-wider">
                    <th className="px-5 py-3">Waktu Catat</th>
                    <th className="px-5 py-3">Outlet & No. Nota</th>
                    <th className="px-5 py-3 text-right">Jumlah Diterima</th>
                    <th className="px-5 py-3">Penerima</th>
                    <th className="px-5 py-3">Catatan</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {detailLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                      </td>
                    </tr>
                  ) : !userDetail || userDetail.remittances.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        Belum ada setoran outlet tercatat pada tanggal ini.
                      </td>
                    </tr>
                  ) : (
                    userDetail.remittances.map((r) => {
                      const isVoided = Boolean(r.voided_at);
                      const receiverName =
                        r.receivedBy?.name ?? r.received_by_user?.name ?? `Admin #${r.received_by}`;
                      return (
                        <tr
                          key={r.id}
                          className={isVoided ? "bg-gray-50 text-gray-400" : "hover:bg-gray-50"}
                        >
                          <td className="px-5 py-3 whitespace-nowrap">
                            {new Date(r.created_at).toLocaleString("id-ID")}
                          </td>
                          <td className="px-5 py-3">
                            <div className="font-semibold text-gray-900">
                              {r.outlet?.name ?? (r.outlet_id ? `Outlet #${r.outlet_id}` : "Semua / Umum")}
                            </div>
                            <div className="text-xs font-mono text-gray-500">
                              {r.sale?.nota_number ?? "-"}
                            </div>
                          </td>
                          <td
                            className={`px-5 py-3 text-right font-bold whitespace-nowrap ${
                              isVoided ? "line-through text-gray-400" : "text-emerald-700"
                            }`}
                          >
                            {fmtRp(r.amount_received)}
                          </td>
                          <td className="px-5 py-3">{receiverName}</td>
                          <td className="px-5 py-3 text-xs">{r.note || "—"}</td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            {isVoided ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-200 text-gray-700">
                                <Ban className="w-3 h-3" /> Void
                                {r.void_reason ? `: ${r.void_reason}` : ""}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                <CheckCircle className="w-3 h-3" /> Sah
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-center">
                            {!isVoided && (
                              <button
                                onClick={() => {
                                  setVoidTarget(r);
                                  setVoidReason("");
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Batalkan (Void)"
                              >
                                Void
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Setoran Per Outlet */}
      <Modal
        open={remitTargetSale !== null}
        onClose={() => !saving && setRemitTargetSale(null)}
        title={
          <>
            <Wallet className="w-5 h-5 text-blue-600" /> Catat Setoran Outlet
          </>
        }
        actions={
          <>
            <button
              onClick={() => setRemitTargetSale(null)}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              onClick={handleSaveRemittance}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Setoran
            </button>
          </>
        }
      >
        {remitTargetSale && (
          <div className="space-y-4">
            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-100 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Outlet:</span>
                <span className="font-bold text-gray-900 text-right">
                  {remitTargetSale.outlet?.name ?? `#${remitTargetSale.outlet_id}`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">No. Nota:</span>
                <span className="font-mono font-bold text-gray-900">
                  {remitTargetSale.nota_number}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Omset Outlet:</span>
                <span className="font-bold text-indigo-700">
                  {fmtRp(remitTargetSale.grand_total)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Sudah Disetor:</span>
                <span className="font-bold text-emerald-700">
                  {fmtRp(remitTargetSale.total_received)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Jumlah Uang Diterima *
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                  placeholder="Contoh: 80000"
                />
                <button
                  type="button"
                  onClick={() => {
                    const rem = Math.max(
                      0,
                      Number(remitTargetSale.grand_total) - Number(remitTargetSale.total_received)
                    );
                    setAmountInput(String(Math.round(rem)));
                  }}
                  className="px-3 py-2 text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl border border-emerald-200 transition-colors"
                >
                  Pas Sisa
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Catatan (Opsional)
              </label>
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Mis. kurang Rp 5.000 / uang pas..."
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Void Setoran */}
      <Modal
        open={voidTarget !== null}
        onClose={() => !voiding && setVoidTarget(null)}
        title={
          <>
            <Ban className="w-5 h-5 text-red-600" /> Batalkan (Void) Setoran
          </>
        }
        actions={
          <>
            <button
              onClick={() => setVoidTarget(null)}
              disabled={voiding}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Tutup
            </button>
            <button
              onClick={handleVoidRemittance}
              disabled={voiding}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {voiding && <Loader2 className="w-4 h-4 animate-spin" />}
              Konfirmasi Void
            </button>
          </>
        }
      >
        {voidTarget && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Setoran outlet{" "}
              <strong>{voidTarget.outlet?.name ?? voidTarget.sale?.nota_number ?? "-"}</strong>{" "}
              sebesar <strong>{fmtRp(voidTarget.amount_received)}</strong> akan ditandai{" "}
              <strong>Void</strong> tanpa menghapus jejak riwayat.
            </p>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Alasan Pembatalan (Opsional)
              </label>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 outline-none"
                placeholder="Mis. salah pilih outlet / salah nominal"
              />
            </div>
          </div>
        )}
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
