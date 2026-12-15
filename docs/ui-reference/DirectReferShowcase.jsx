import React, { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Flame,
  Globe,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  Monitor,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Star,
  Terminal,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/**
 * DirectRefer (directrefer.in) — Institutional-Grade UI Showcase & Design System
 * Stack: React 19 + Vite + Tailwind CSS + Lucide Icons + Recharts
 * Aesthetic: Linear / Stripe / Ramp / Mercury
 */

const REFERRERS_DATA = [
  {
    id: "ref-01",
    name: "Ananya Sharma",
    handle: "@ananya.s",
    role: "Staff Infrastructure Engineer",
    company: "Stripe",
    companyBadge: "S",
    badgeBg: "bg-indigo-600",
    trustScore: 98,
    responseTime: "2.4h",
    referralsGranted: 47,
    interviewRate: "74%",
    escrowFee: 1499,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["Staff Backend Engineer", "Distributed Systems SWE", "Payments Infra Lead"],
    skills: ["Go", "Distributed Systems", "Kubernetes", "PostgreSQL", "Kafka"],
    department: "Engineering",
    tier: "Platinum",
  },
  {
    id: "ref-02",
    name: "Rohan Kulkarni",
    handle: "@rkulkarni",
    role: "Senior Product Manager",
    company: "Atlassian",
    companyBadge: "A",
    badgeBg: "bg-blue-600",
    trustScore: 96,
    responseTime: "4.1h",
    referralsGranted: 33,
    interviewRate: "68%",
    escrowFee: 1299,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["Senior PM - Jira Platform", "Product Manager II", "Group PM - AI Workflows"],
    skills: ["Product Strategy", "B2B SaaS", "SQL", "Roadmapping", "Growth"],
    department: "Product",
    tier: "Platinum",
  },
  {
    id: "ref-03",
    name: "Meera Nair",
    handle: "@meera.design",
    role: "Principal Design Systems Lead",
    company: "Linear",
    companyBadge: "L",
    badgeBg: "bg-zinc-900",
    trustScore: 99,
    responseTime: "1.8h",
    referralsGranted: 29,
    interviewRate: "81%",
    escrowFee: 1699,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["Senior Product Designer", "Design Engineer", "Brand Systems Designer"],
    skills: ["Design Systems", "React", "Figma", "Interaction Design", "TypeScript"],
    department: "Design",
    tier: "Founding",
  },
  {
    id: "ref-04",
    name: "Vikramaditya Rao",
    handle: "@vikram.quant",
    role: "VP, Quantitative Analytics",
    company: "Goldman Sachs",
    companyBadge: "GS",
    badgeBg: "bg-slate-800",
    trustScore: 95,
    responseTime: "6.0h",
    referralsGranted: 52,
    interviewRate: "65%",
    escrowFee: 1199,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["Quant Strategist Associate", "Risk Analytics VP", "Python Data Engineer"],
    skills: ["Python", "Risk Modeling", "SQL", "Derivatives", "C++"],
    department: "Finance",
    tier: "Platinum",
  },
  {
    id: "ref-05",
    name: "Siddharth Verma",
    handle: "@sid.ai",
    role: "Senior Applied AI Scientist",
    company: "Databricks",
    companyBadge: "DB",
    badgeBg: "bg-orange-600",
    trustScore: 97,
    responseTime: "3.2h",
    referralsGranted: 41,
    interviewRate: "72%",
    escrowFee: 1599,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["ML Platform Engineer", "LLM Evaluation Scientist", "Senior Data Engineer"],
    skills: ["PyTorch", "LLMs", "Spark", "MLOps", "RAG"],
    department: "Engineering",
    tier: "Platinum",
  },
  {
    id: "ref-06",
    name: "Priya Deshmukh",
    handle: "@priya.ops",
    role: "Director of Revenue Operations",
    company: "Ramp",
    companyBadge: "R",
    badgeBg: "bg-emerald-700",
    trustScore: 94,
    responseTime: "5.5h",
    referralsGranted: 24,
    interviewRate: "70%",
    escrowFee: 999,
    verifiedWorkEmail: true,
    linkedInVerified: true,
    activeOpenings: ["Strategic Finance Analyst", "RevOps Manager", "Enterprise AE"],
    skills: ["Financial Modeling", "GTM Strategy", "SQL", "Salesforce", "FP&A"],
    department: "Finance",
    tier: "Verified",
  },
];

const TELEMETRY_DATA = [
  { month: "Jul", referrals: 18, interviews: 11, payout: 14200 },
  { month: "Aug", referrals: 26, interviews: 18, payout: 21800 },
  { month: "Sep", referrals: 34, interviews: 24, payout: 29400 },
  { month: "Oct", referrals: 45, interviews: 32, payout: 38900 },
  { month: "Nov", referrals: 58, interviews: 43, payout: 49500 },
  { month: "Dec", referrals: 72, interviews: 54, payout: 62400 },
];

const AUDIT_LOGS = [
  {
    id: "AUD-9042",
    candidate: "Aarav Mehta",
    targetRole: "Staff Backend Engineer @ Stripe",
    referrer: "Ananya Sharma",
    atsId: "GH-8849201-STR",
    status: "ATS Verified",
    escrowAmount: "₹1,499",
    timestamp: "14 mins ago",
  },
  {
    id: "AUD-9041",
    candidate: "Sneha Iyer",
    targetRole: "Senior Product Designer @ Linear",
    referrer: "Meera Nair",
    atsId: "ASH-441092-LIN",
    status: "Interview Scheduled",
    escrowAmount: "₹1,699",
    timestamp: "2 hours ago",
  },
  {
    id: "AUD-9040",
    candidate: "Kabir Malhotra",
    targetRole: "ML Platform Engineer @ Databricks",
    referrer: "Siddharth Verma",
    atsId: "WD-772109-DBX",
    status: "Escrow Locked",
    escrowAmount: "₹1,599",
    timestamp: "5 hours ago",
  },
  {
    id: "AUD-9039",
    candidate: "Nandini Joshi",
    targetRole: "Quant Strategist @ Goldman Sachs",
    referrer: "Vikramaditya Rao",
    atsId: "GS-339104-NYC",
    status: "ATS Verified",
    escrowAmount: "₹1,199",
    timestamp: "1 day ago",
  },
];

const DESIGN_TOKENS = {
  colors: [
    { name: "Canvas Base", token: "--bg-canvas", hex: "#FAFAFA", tailwind: "bg-zinc-50", usage: "Primary page background" },
    { name: "Surface Elevated", token: "--bg-surface", hex: "#FFFFFF", tailwind: "bg-white", usage: "Cards, drawers, tables" },
    { name: "Ink Primary", token: "--text-primary", hex: "#09090B", tailwind: "text-zinc-950", usage: "Headings & primary metrics" },
    { name: "Ink Secondary", token: "--text-secondary", hex: "#52525B", tailwind: "text-zinc-600", usage: "Body copy & table labels" },
    { name: "Brand Indigo", token: "--accent-primary", hex: "#4F46E5", tailwind: "bg-indigo-600", usage: "Primary CTAs & active states" },
    { name: "Trust Emerald", token: "--status-verified", hex: "#059669", tailwind: "text-emerald-600", usage: "ATS receipts & escrow verified" },
    { name: "Hairline Border", token: "--border-subtle", hex: "#E4E4E7", tailwind: "border-zinc-200", usage: "1px structural dividers" },
  ],
  typography: [
    { role: "Display Hero", size: "48px / 3.0rem", weight: "700 (Bold)", tracking: "-0.035em", font: "Plus Jakarta Sans / Inter" },
    { role: "Section Heading", size: "24px / 1.5rem", weight: "600 (SemiBold)", tracking: "-0.025em", font: "Inter" },
    { role: "Card Title", size: "15px / 0.9375rem", weight: "600 (SemiBold)", tracking: "-0.01em", font: "Inter" },
    { role: "Body / Table Cell", size: "13px / 0.8125rem", weight: "400 (Regular)", tracking: "0em", font: "Inter" },
    { role: "Telemetry / ATS ID", size: "12px / 0.75rem", weight: "500 (Medium)", tracking: "0.02em", font: "JetBrains Mono" },
  ],
};

export default function DirectReferShowcase() {
  const [activeTab, setActiveTab] = useState("landing");
  const [viewportMode, setViewportMode] = useState("desktop"); // 'desktop' | 'mobile'
  const [selectedDept, setSelectedDept] = useState("All");
  const [minTrust, setMinTrust] = useState(90);
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerReferrer, setDrawerReferrer] = useState(null);
  const [drawerStep, setDrawerStep] = useState(1);
  const [selectedRoleForReq, setSelectedRoleForReq] = useState("");
  const [pitchNote, setPitchNote] = useState("");
  const [submittedRequest, setSubmittedRequest] = useState(false);

  // Landing Simulator State
  const [simCompanyTier, setSimCompanyTier] = useState("FAANG / Tier-1");
  const [simMatchScore, setSimMatchScore] = useState(92);

  // AI Screening Studio State
  const [jdInput, setJdInput] = useState(
    "Looking for a Senior Backend Engineer with 4+ years in Go or Rust, distributed consensus, high-throughput Kafka pipelines, and PostgreSQL performance tuning."
  );
  const [resumeInput, setResumeInput] = useState(
    "Backend Engineer (5 yrs) at Razorpay. Built idempotent payment ledger in Go & PostgreSQL handling 14k TPS. Migrated monolith to Kafka event-driven microservices on AWS EKS."
  );
  const [isScreening, setIsScreening] = useState(false);
  const [screenScore, setScreenScore] = useState(94);

  // Dashboard Role Toggle
  const [dashboardMode, setDashboardMode] = useState("referrer"); // 'referrer' | 'seeker'
  const [copiedToken, setCopiedToken] = useState(null);

  const navTabs = [
    { id: "landing", label: "01. Overview", icon: Globe },
    { id: "marketplace", label: "02. Marketplace", icon: Users },
    { id: "screening", label: "03. AI Screening", icon: Sparkles },
    { id: "dashboard", label: "04. Command Center", icon: LayoutDashboard },
    { id: "tokens", label: "05. Design System", icon: Palette },
  ];

  const filteredReferrers = useMemo(() => {
    return REFERRERS_DATA.filter((ref) => {
      const matchesDept = selectedDept === "All" || ref.department === selectedDept;
      const matchesTrust = ref.trustScore >= minTrust;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        ref.name.toLowerCase().includes(q) ||
        ref.company.toLowerCase().includes(q) ||
        ref.role.toLowerCase().includes(q) ||
        ref.skills.some((s) => s.toLowerCase().includes(q));
      return matchesDept && matchesTrust && matchesSearch;
    });
  }, [selectedDept, minTrust, searchQuery]);

  const openRequestDrawer = (ref) => {
    setDrawerReferrer(ref);
    setSelectedRoleForReq(ref.activeOpenings[0]);
    setPitchNote(
      `Hi ${ref.name.split(" ")[0]}, I have 5+ years shipping production systems matching your ${ref.company} team's stack. My resume scored 94% on DirectRefer's JD audit.`
    );
    setDrawerStep(1);
    setSubmittedRequest(false);
  };

  const runAiAudit = () => {
    setIsScreening(true);
    setTimeout(() => {
      const dynamicScore = Math.min(98, Math.max(76, 82 + Math.floor((resumeInput.length % 17))));
      setScreenScore(dynamicScore);
      setIsScreening(false);
    }, 550);
  };

  const copyHex = (hex) => {
    navigator.clipboard?.writeText(hex);
    setCopiedToken(hex);
    setTimeout(() => setCopiedToken(null), 1500);
  };

  const estimatedInterviewOdds = useMemo(() => {
    const base = simCompanyTier === "FAANG / Tier-1" ? 68 : simCompanyTier === "High-Growth Unicorn" ? 76 : 84;
    return Math.min(94, Math.round(base + (simMatchScore - 80) * 0.65));
  }, [simCompanyTier, simMatchScore]);

  const isMobile = viewportMode === "mobile";

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-950 font-sans antialiased selection:bg-indigo-600 selection:text-white">
      {/* FIGMA / STUDIO PREVIEW TOP BAR */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white shadow-xs">
              <ArrowUpRight className="h-4 w-4 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-zinc-950">DirectRefer</span>
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                  v2.4 UI SPEC
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">Verified Employee Referral Infrastructure</p>
            </div>
          </div>

          {/* Page Navigation Switcher */}
          <nav className="flex items-center gap-1 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100/80 p-1">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-white text-zinc-950 shadow-xs ring-1 ring-zinc-200/80"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-indigo-600" : "text-zinc-400"}`} />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Viewport Simulator Toggle */}
          <div className="hidden items-center gap-2 md:flex">
            <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
              <button
                onClick={() => setViewportMode("desktop")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  !isMobile ? "bg-zinc-900 text-white shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                1440px
              </button>
              <button
                onClick={() => setViewportMode("mobile")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isMobile ? "bg-zinc-900 text-white shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                390px
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* VIEWPORT CANVAS FRAME */}
      <main className="mx-auto py-6 px-3 sm:px-6">
        <div
          className={`mx-auto overflow-hidden rounded-2xl border border-zinc-200/90 bg-[#FAFAFA] shadow-xl transition-all duration-300 ${
            isMobile ? "max-w-[390px]" : "max-w-[1380px]"
          }`}
        >
          {/* In-App Top Navbar */}
          <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3.5">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                <span className="text-sm font-bold tracking-tight">directrefer.in</span>
              </div>
              {!isMobile && (
                <div className="flex items-center gap-5 text-xs font-medium text-zinc-600">
                  <button onClick={() => setActiveTab("marketplace")} className="hover:text-zinc-950">
                    Verified Referrers
                  </button>
                  <button onClick={() => setActiveTab("screening")} className="hover:text-zinc-950">
                    AI JD Match
                  </button>
                  <button onClick={() => setActiveTab("dashboard")} className="hover:text-zinc-950">
                    Escrow & Audit
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ATS Escrow Active
              </span>
              <button
                onClick={() => setActiveTab("marketplace")}
                className="rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
              >
                {isMobile ? "Explore" : "Browse 1,420+ Insiders"}
              </button>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* TAB 01: OVERVIEW / LANDING PAGE                                       */}
          {/* ===================================================================== */}
          {activeTab === "landing" && (
            <div className="divide-y divide-zinc-200">
              {/* Hero Section */}
              <section className="bg-white px-6 py-12 sm:px-12 sm:py-16">
                <div className={`grid gap-10 ${isMobile ? "grid-cols-1" : "lg:grid-cols-12 lg:items-center"}`}>
                  <div className={isMobile ? "" : "lg:col-span-7"}>
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                      Zero ghosting • Escrow-backed ATS referral receipts
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.08]">
                      Skip the black hole. Get referred by{" "}
                      <span className="text-indigo-600">verified insiders.</span>
                    </h1>
                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base">
                      DirectRefer pairs pre-screened candidates with cryptographically verified employees at top tech
                      and finance firms. Funds stay locked in escrow until official ATS submission proof is verified.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setActiveTab("marketplace")}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
                      >
                        Find a Referrer
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setActiveTab("screening")}
                        className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 sm:text-sm"
                      >
                        <Sparkles className="h-4 w-4 text-indigo-600" />
                        Test AI Resume Match
                      </button>
                    </div>

                    {/* Trust Metrics Strip */}
                    <div className="mt-9 grid grid-cols-3 gap-4 border-t border-zinc-100 pt-6">
                      <div>
                        <div className="font-mono text-lg font-bold text-zinc-950 sm:text-2xl">73.4%</div>
                        <div className="text-[11px] text-zinc-500">Avg. Interview Conversion</div>
                      </div>
                      <div>
                        <div className="font-mono text-lg font-bold text-zinc-950 sm:text-2xl">3.2 hrs</div>
                        <div className="text-[11px] text-zinc-500">Median Insider SLA</div>
                      </div>
                      <div>
                        <div className="font-mono text-lg font-bold text-emerald-600 sm:text-2xl">100%</div>
                        <div className="text-[11px] text-zinc-500">Escrow Refund Protection</div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Escrow & Odds Simulator Card */}
                  <div className={isMobile ? "" : "lg:col-span-5"}>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 shadow-xs">
                      <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5">
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                            Interactive Simulator
                          </span>
                          <h3 className="text-sm font-semibold text-zinc-950">Referral Odds & Escrow Estimator</h3>
                        </div>
                        <Lock className="h-4 w-4 text-zinc-400" />
                      </div>

                      <div className="mt-4 space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-zinc-700">Target Company Tier</label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {["FAANG / Tier-1", "High-Growth Unicorn", "Series B/C"].map((tier) => (
                              <button
                                key={tier}
                                onClick={() => setSimCompanyTier(tier)}
                                className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition ${
                                  simCompanyTier === tier
                                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                                }`}
                              >
                                {tier}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex justify-between text-xs">
                            <span className="font-medium text-zinc-700">AI Skill & JD Alignment</span>
                            <span className="font-mono font-semibold text-indigo-600">{simMatchScore}% Match</span>
                          </div>
                          <input
                            type="range"
                            min={70}
                            max={99}
                            value={simMatchScore}
                            onChange={(e) => setSimMatchScore(Number(e.target.value))}
                            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-indigo-600"
                          />
                        </div>

                        <div className="rounded-lg border border-zinc-200 bg-white p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-zinc-500">Estimated Recruiter Screen Odds</span>
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700">
                              {estimatedInterviewOdds}%
                            </span>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2.5">
                            <span className="text-xs text-zinc-500">Escrow Hold (Released on ATS Receipt)</span>
                            <span className="font-mono text-sm font-bold text-zinc-950">₹1,499</span>
                          </div>
                        </div>

                        <button
                          onClick={() => setActiveTab("marketplace")}
                          className="w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
                        >
                          View Matching Verified Insiders →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* How Escrow Protocol Works */}
              <section className="px-6 py-10 sm:px-12">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      Trust Protocol
                    </span>
                    <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-950">
                      Built for high-signal hiring, not cold spam
                    </h2>
                  </div>
                  <span className="text-xs text-zinc-500">DKIM Work-Email + LinkedIn + ATS Audit Trail</span>
                </div>

                <div className={`grid gap-4 ${isMobile ? "grid-cols-1" : "md:grid-cols-3"}`}>
                  {[
                    {
                      step: "01",
                      title: "AI Pre-Screening Gate",
                      desc: "Candidates must clear a 75%+ semantic JD match before requesting a referral—protecting referrers' internal reputation.",
                      icon: Sparkles,
                    },
                    {
                      step: "02",
                      title: "Escrow-Protected Request",
                      desc: "Referral fee is held securely in escrow. If an insider doesn't respond within 48 hours, 100% auto-refunds immediately.",
                      icon: Lock,
                    },
                    {
                      step: "03",
                      title: "Cryptographic ATS Proof",
                      desc: "Referrer uploads the official Greenhouse, Lever, or Workday confirmation receipt before escrow settles.",
                      icon: BadgeCheck,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.step} className="rounded-xl border border-zinc-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-indigo-600">STEP {item.step}</span>
                          <Icon className="h-4 w-4 text-zinc-400" />
                        </div>
                        <h3 className="mt-3 text-sm font-semibold text-zinc-950">{item.title}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 02: REFERRAL MARKETPLACE                                          */}
          {/* ===================================================================== */}
          {activeTab === "marketplace" && (
            <div className="p-6 sm:p-8">
              {/* Filter & Search Bar */}
              <div className="mb-6 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search company (Stripe, Linear, Databricks), role, or skill..."
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {["All", "Engineering", "Product", "Design", "Finance"].map((dept) => (
                    <button
                      key={dept}
                      onClick={() => setSelectedDept(dept)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        selectedDept === dept
                          ? "bg-zinc-950 text-white"
                          : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                      }`}
                    >
                      {dept}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs">
                    <Shield className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-zinc-500">Trust ≥</span>
                    <select
                      value={minTrust}
                      onChange={(e) => setMinTrust(Number(e.target.value))}
                      className="bg-transparent font-mono font-semibold text-zinc-900 focus:outline-none"
                    >
                      <option value={90}>90</option>
                      <option value={95}>95</option>
                      <option value={98}>98</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Referrer Cards Grid */}
              <div className={`grid gap-4 ${isMobile ? "grid-cols-1" : "md:grid-cols-2 lg:grid-cols-3"}`}>
                {filteredReferrers.map((ref) => (
                  <div
                    key={ref.id}
                    className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-md"
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white ${ref.badgeBg}`}
                          >
                            {ref.companyBadge}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-semibold text-zinc-950">{ref.name}</h3>
                              <BadgeCheck className="h-4 w-4 text-indigo-600" />
                            </div>
                            <p className="text-xs text-zinc-500">
                              {ref.role} • <span className="font-medium text-zinc-800">{ref.company}</span>
                            </p>
                          </div>
                        </div>

                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-right">
                          <div className="font-mono text-xs font-bold text-emerald-700">{ref.trustScore}</div>
                          <div className="text-[9px] font-medium uppercase text-emerald-600">Trust</div>
                        </div>
                      </div>

                      {/* Telemetry Row */}
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-zinc-100 bg-zinc-50/80 p-2.5 text-center">
                        <div>
                          <div className="font-mono text-xs font-semibold text-zinc-900">{ref.responseTime}</div>
                          <div className="text-[10px] text-zinc-500">Avg SLA</div>
                        </div>
                        <div className="border-x border-zinc-200/80">
                          <div className="font-mono text-xs font-semibold text-zinc-900">{ref.interviewRate}</div>
                          <div className="text-[10px] text-zinc-500">Screen Rate</div>
                        </div>
                        <div>
                          <div className="font-mono text-xs font-semibold text-zinc-900">{ref.referralsGranted}</div>
                          <div className="text-[10px] text-zinc-500">Verified</div>
                        </div>
                      </div>

                      {/* Active Requisitions */}
                      <div className="mt-4">
                        <div className="mb-1.5 text-[11px] font-medium text-zinc-500">Active Internal Openings:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {ref.activeOpenings.slice(0, 2).map((job) => (
                            <span
                              key={job}
                              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-700"
                            >
                              {job}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Skills */}
                      <div className="mt-3 flex flex-wrap gap-1">
                        {ref.skills.map((skill) => (
                          <span key={skill} className="font-mono text-[10px] text-zinc-500">
                            #{skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-3.5">
                      <div>
                        <span className="font-mono text-sm font-bold text-zinc-950">₹{ref.escrowFee}</span>
                        <span className="ml-1 text-[11px] text-zinc-500">escrow</span>
                      </div>
                      <button
                        onClick={() => openRequestDrawer(ref)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition group-hover:bg-indigo-600"
                      >
                        Request Referral
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 03: AI SKILL MATCH & SCREENING STUDIO                             */}
          {/* ===================================================================== */}
          {activeTab === "screening" && (
            <div className="p-6 sm:p-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                    Pre-Referral Gatekeeper
                  </span>
                  <h2 className="text-xl font-bold tracking-tight text-zinc-950">AI JD Alignment & Audit Studio</h2>
                </div>
                <button
                  onClick={runAiAudit}
                  disabled={isScreening}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isScreening ? "animate-spin" : ""}`} />
                  {isScreening ? "Running Semantic Audit..." : "Re-Run Alignment Audit"}
                </button>
              </div>

              <div className={`grid gap-6 ${isMobile ? "grid-cols-1" : "lg:grid-cols-12"}`}>
                {/* Inputs Column */}
                <div className={`space-y-4 ${isMobile ? "" : "lg:col-span-7"}`}>
                  <div className="rounded-xl border border-zinc-200 bg-white p-4">
                    <label className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-900">
                      <span>Target Job Description (JD)</span>
                      <span className="font-mono text-[11px] font-normal text-zinc-400">Stripe • Staff Backend</span>
                    </label>
                    <textarea
                      rows={4}
                      value={jdInput}
                      onChange={(e) => setJdInput(e.target.value)}
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 focus:border-indigo-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-white p-4">
                    <label className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-900">
                      <span>Candidate Resume Highlights</span>
                      <span className="font-mono text-[11px] font-normal text-emerald-600">Parsed PDF Ready</span>
                    </label>
                    <textarea
                      rows={4}
                      value={resumeInput}
                      onChange={(e) => setResumeInput(e.target.value)}
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 focus:border-indigo-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Output Audit Telemetry Column */}
                <div className={isMobile ? "" : "lg:col-span-5"}>
                  <div className="rounded-xl border border-zinc-200 bg-white p-5">
                    <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                      <div>
                        <span className="text-xs font-medium text-zinc-500">Composite Match Score</span>
                        <div className="mt-0.5 flex items-baseline gap-2">
                          <span className="font-mono text-3xl font-bold text-zinc-950">{screenScore}%</span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Referrer Ready
                          </span>
                        </div>
                      </div>
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                    </div>

                    {/* Skill Breakdown */}
                    <div className="mt-4 space-y-3">
                      {[
                        { skill: "Go / Distributed Systems", pct: 96, status: "Strong Evidence" },
                        { skill: "High-Throughput Kafka", pct: 92, status: "Verified" },
                        { skill: "PostgreSQL Tuning", pct: 89, status: "Verified" },
                        { skill: "Rust Production Exp.", pct: 64, status: "Optional Gap" },
                      ].map((row) => (
                        <div key={row.skill}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="font-medium text-zinc-800">{row.skill}</span>
                            <span className="font-mono text-[11px] text-zinc-500">
                              {row.pct}% ({row.status})
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className={`h-full rounded-full ${
                                row.pct >= 85 ? "bg-indigo-600" : "bg-amber-500"
                              }`}
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-950">
                      <span className="font-semibold">AI Pitch Recommendation:</span> Lead with your 14k TPS Razorpay
                      idempotent ledger migration—this directly maps to Stripe’s Core Payments infrastructure rubric.
                    </div>

                    <button
                      onClick={() => setActiveTab("marketplace")}
                      className="mt-4 w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
                    >
                      Attach Audit Certificate & Pick Referrer →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 04: DUAL-ROLE COMMAND CENTER                                      */}
          {/* ===================================================================== */}
          {activeTab === "dashboard" && (
            <div className="p-6 sm:p-8">
              {/* Top Bar */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-zinc-950">Escrow & Referral Telemetry</h2>
                  <p className="text-xs text-zinc-500">Real-time ATS verification receipts, SLA timers, and payouts</p>
                </div>

                <div className="flex items-center rounded-lg border border-zinc-200 bg-white p-1">
                  <button
                    onClick={() => setDashboardMode("referrer")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      dashboardMode === "referrer" ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
                    }`}
                  >
                    Referrer Console
                  </button>
                  <button
                    onClick={() => setDashboardMode("seeker")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      dashboardMode === "seeker" ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
                    }`}
                  >
                    Candidate Tracker
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className={`mb-6 grid gap-4 ${isMobile ? "grid-cols-2" : "grid-cols-4"}`}>
                {[
                  {
                    label: dashboardMode === "referrer" ? "Escrow Settled (MTD)" : "Active Escrow Locked",
                    val: dashboardMode === "referrer" ? "₹62,400" : "₹4,497",
                    delta: "+18.4%",
                  },
                  {
                    label: "ATS Verified Receipts",
                    val: dashboardMode === "referrer" ? "47" : "3",
                    delta: "100% Valid",
                  },
                  {
                    label: "Interview Conversion",
                    val: "74.2%",
                    delta: "+6.1% vs avg",
                  },
                  {
                    label: "Trust Reputation Score",
                    val: "98 / 100",
                    delta: "Platinum Tier",
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="text-[11px] font-medium text-zinc-500">{kpi.label}</div>
                    <div className="mt-1.5 font-mono text-xl font-bold text-zinc-950">{kpi.val}</div>
                    <div className="mt-1 font-mono text-[11px] font-medium text-emerald-600">{kpi.delta}</div>
                  </div>
                ))}
              </div>

              {/* Chart + Audit Table */}
              <div className={`grid gap-6 ${isMobile ? "grid-cols-1" : "lg:grid-cols-12"}`}>
                {/* Telemetry Chart */}
                <div className={`rounded-xl border border-zinc-200 bg-white p-5 ${isMobile ? "" : "lg:col-span-5"}`}>
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950">Referral Velocity & Interviews</h3>
                      <p className="text-[11px] text-zinc-500">6-month verified funnel progression</p>
                    </div>
                    <TrendingUp className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={TELEMETRY_DATA}>
                        <defs>
                          <linearGradient id="indigoFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#09090B",
                            border: "none",
                            borderRadius: "8px",
                            fontSize: "12px",
                            color: "#FAFAFA",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="referrals"
                          stroke="#4F46E5"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#indigoFill)"
                        />
                        <Area
                          type="monotone"
                          dataKey="interviews"
                          stroke="#059669"
                          strokeWidth={2}
                          fillOpacity={0}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Live ATS Audit Trail */}
                <div className={`rounded-xl border border-zinc-200 bg-white p-5 ${isMobile ? "" : "lg:col-span-7"}`}>
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950">Cryptographic ATS Audit Ledger</h3>
                      <p className="text-[11px] text-zinc-500">Immutable record of referral submissions & escrow states</p>
                    </div>
                    <span className="rounded-md bg-zinc-100 px-2 py-1 font-mono text-[10px] font-medium text-zinc-600">
                      LIVE LEDGER
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-[11px] font-medium text-zinc-500">
                          <th className="pb-2.5">Candidate / Role</th>
                          <th className="pb-2.5">ATS Receipt ID</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5 text-right">Escrow</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {AUDIT_LOGS.map((log) => (
                          <tr key={log.id} className="hover:bg-zinc-50/80">
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-zinc-900">{log.candidate}</div>
                              <div className="text-[11px] text-zinc-500">{log.targetRole}</div>
                            </td>
                            <td className="py-3 pr-3 font-mono text-[11px] text-zinc-600">{log.atsId}</td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  log.status === "Interview Scheduled"
                                    ? "bg-indigo-50 text-indigo-700"
                                    : log.status === "ATS Verified"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="py-3 text-right font-mono font-semibold text-zinc-900">
                              {log.escrowAmount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 05: DESIGN SYSTEM & FIGMA TOKEN SPECIFICATION                     */}
          {/* ===================================================================== */}
          {activeTab === "tokens" && (
            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  Figma & Tailwind v4 Handoff
                </span>
                <h2 className="text-xl font-bold tracking-tight text-zinc-950">DirectRefer Visual Token Architecture</h2>
                <p className="mt-1 text-xs text-zinc-600">
                  Click any color swatch to copy its HEX token directly for Figma variables or Tailwind config.
                </p>
              </div>

              {/* Color Swatches */}
              <div className={`mb-8 grid gap-3 ${isMobile ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
                {DESIGN_TOKENS.colors.map((c) => (
                  <button
                    key={c.token}
                    onClick={() => copyHex(c.hex)}
                    className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 text-left transition hover:border-indigo-400"
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className="h-9 w-9 rounded-lg border border-zinc-200 shadow-inner"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 font-mono text-[10px] font-medium text-zinc-700">
                        {copiedToken === c.hex ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedToken === c.hex ? "Copied" : c.hex}
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-semibold text-zinc-950">{c.name}</div>
                      <div className="font-mono text-[11px] text-indigo-600">{c.tailwind}</div>
                      <div className="mt-1 text-[11px] text-zinc-500">{c.usage}</div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Typography Scale */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <h3 className="mb-4 text-sm font-semibold text-zinc-950">Typography & Numeric Scale</h3>
                <div className="divide-y divide-zinc-100">
                  {DESIGN_TOKENS.typography.map((t) => (
                    <div key={t.role} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                      <div>
                        <span className="font-semibold text-zinc-900">{t.role}</span>
                        <span className="ml-2 text-zinc-500">({t.font})</span>
                      </div>
                      <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-600">
                        <span>{t.size}</span>
                        <span>{t.weight}</span>
                        <span>track: {t.tracking}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ===================================================================== */}
      {/* 3-STEP ESCROW SLIDE-OVER DRAWER                                       */}
      {/* ===================================================================== */}
      {drawerReferrer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col justify-between border-l border-zinc-200 bg-white p-6 shadow-2xl">
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold text-white ${drawerReferrer.badgeBg}`}
                  >
                    {drawerReferrer.companyBadge}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-950">Request Referral • {drawerReferrer.name}</h3>
                    <p className="text-xs text-zinc-500">
                      {drawerReferrer.company} • Trust Score {drawerReferrer.trustScore}/100
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDrawerReferrer(null)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Step Progress */}
              <div className="my-4 grid grid-cols-3 gap-2">
                {["1. Role & Match", "2. Insider Pitch", "3. Escrow Lock"].map((label, idx) => (
                  <div
                    key={label}
                    className={`rounded-md border px-2 py-1.5 text-center text-[11px] font-semibold ${
                      drawerStep === idx + 1
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : drawerStep > idx + 1
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-zinc-200 text-zinc-400"
                    }`}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {!submittedRequest ? (
                <div className="mt-5 space-y-4">
                  {drawerStep === 1 && (
                    <>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-zinc-800">
                          Select Open Requisition at {drawerReferrer.company}
                        </label>
                        <select
                          value={selectedRoleForReq}
                          onChange={(e) => setSelectedRoleForReq(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs font-medium text-zinc-900 focus:border-indigo-600 focus:outline-none"
                        >
                          {drawerReferrer.activeOpenings.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
                        <div className="flex items-center justify-between font-semibold text-emerald-900">
                          <span>AI Resume Pre-Check Passed</span>
                          <span className="font-mono">94% Match</span>
                        </div>
                        <p className="mt-1 text-[11px] text-emerald-700">
                          Your verified resume artifact will be attached automatically to this referral packet.
                        </p>
                      </div>
                    </>
                  )}

                  {drawerStep === 2 && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-zinc-800">
                        High-Signal Note to {drawerReferrer.name.split(" ")[0]}
                      </label>
                      <textarea
                        rows={5}
                        value={pitchNote}
                        onChange={(e) => setPitchNote(e.target.value)}
                        className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 focus:border-indigo-600 focus:outline-none"
                      />
                      <p className="mt-1.5 text-[11px] text-zinc-500">
                        Keep under 400 characters. Referrers review this alongside your ATS match card.
                      </p>
                    </div>
                  )}

                  {drawerStep === 3 && (
                    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Target Role</span>
                        <span className="font-semibold text-zinc-900">{selectedRoleForReq}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Insider Response SLA</span>
                        <span className="font-mono font-semibold text-zinc-900">48 Hours Max</span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-200 pt-2.5">
                        <span className="font-semibold text-zinc-900">Escrow Hold Amount</span>
                        <span className="font-mono text-sm font-bold text-indigo-600">
                          ₹{drawerReferrer.escrowFee}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-zinc-500">
                        Zero risk: Funds remain in DirectRefer Escrow until {drawerReferrer.name.split(" ")[0]} uploads
                        an official {drawerReferrer.company} ATS confirmation ID.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
                  <h4 className="mt-2.5 text-sm font-bold text-emerald-950">Escrow Locked & Packet Dispatched</h4>
                  <p className="mt-1 text-xs text-emerald-800">
                    {drawerReferrer.name} has been notified. Expected response within {drawerReferrer.responseTime}.
                  </p>
                  <div className="mt-3 rounded-md bg-white px-3 py-1.5 font-mono text-[11px] text-zinc-700">
                    ESCROW-TXN-#DR-88291
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="flex items-center justify-between border-t border-zinc-100 pt-4">
              {!submittedRequest ? (
                <>
                  <button
                    onClick={() => (drawerStep > 1 ? setDrawerStep(drawerStep - 1) : setDrawerReferrer(null))}
                    className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    {drawerStep > 1 ? "Back" : "Cancel"}
                  </button>
                  <button
                    onClick={() => (drawerStep < 3 ? setDrawerStep(drawerStep + 1) : setSubmittedRequest(true))}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {drawerStep < 3 ? "Continue →" : `Lock ₹${drawerReferrer.escrowFee} in Escrow`}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setDrawerReferrer(null)}
                  className="w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}